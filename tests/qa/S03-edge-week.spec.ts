import { readFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import postgres from "postgres";
import { expect, test, type Page } from "@playwright/test";
import { qaBypassHeaders, qaEnv } from "../../scripts/qa/env.mjs";
import { loginAs } from "./helpers/steps";
import { timed } from "./helpers/measure";
import { saveArtifact, uniq } from "./helpers/rehearsal";
import { scenarioState } from "./helpers/steps";

const fixture = (name: string) =>
  path.join(process.cwd(), "fixtures", "qa", name);
const TEACHER2 = "qa-teacher2@cosmo.test";

// 점검반2(qa-teacher2)의 까다로운 학생 구성(scripts/qa/seed.ts): 강민서(동명이인 B, class1에도 같은 이름 있음),
// 윤도현, 임채원(exportSample), 한지우(보호자 번호 없음), 오서준(휴원/paused), 조은우(이번 시나리오에서 결석 처리), 홍시우
const DUPLICATE_NAME_STUDENT = "강민서";
const NO_CONTACT_STUDENT = "한지우";
const PAUSED_STUDENT = "오서준";
const ABSENT_STUDENT = "조은우";
const FEEDBACK_STUDENTS = [
  "강민서",
  "윤도현",
  "임채원",
  "한지우",
  "오서준",
  "홍시우",
]; // 조은우는 결석 처리해 피드백 작성 대상에서 뺀다

// 달이 바뀌는 주: weekLabel(src/lib/date.ts)은 Math.ceil(day/7)이라 30일은 5주차가 된다.
// 점검반2 요일은 수요일(weekday 3)이고 2026-12-30은 수요일이라 그 반의 실제 수업일과 맞는다
const TARGET_DATE = "2026-12-30";
const EXPECTED_LABEL = "12월 5주차";

const MEMO = "수업에 적극적으로 참여했습니다.";
const STRENGTH = "책에서 근거를 찾아 설명했습니다.";
const IMPROVE = "답을 쓸 때 문장을 조금 더 길게 씁니다.";
const COMMENT =
  "이번 주 수업에서 집중해서 참여했습니다. 다음 주도 이어가면 좋겠습니다.";

// 서버 액션(디바운스 자동저장)이 끝날 때까지 고정 대기 없이 그 경로로 오는 POST 응답을 기다린다.
// 미리보기에서 그 세션의 첫 서버 액션은 콜드스타트로 10초를 넘기는 경우가 있어(화면은 이미
// "저장됨"으로 바뀌어 있었음) 사진 업로드 성공 문구와 같은 이유로 20초로 늘림
async function autosave(page: Page, action: () => Promise<void>) {
  const pathname = new URL(page.url()).pathname;
  const waitResponse = page.waitForResponse(
    (res) =>
      res.request().method() === "POST" &&
      new URL(res.url()).pathname === pathname,
    { timeout: 20_000 },
  );
  await action();
  await waitResponse;
}

// /t/photos는 "방금 올린 사진" 그리드의 썸네일도 종류/단계 이름으로 된 버튼을 만들어(예: "첨삭본"),
// 반복 업로드 뒤에는 올리기 폼의 종류 선택 버튼과 strict mode에서 겹친다(BUG-010과 같은 종류의 테스트 데이터 문제).
// "방금 올린 사진" 제목보다 앞에 있는 버튼만 고른다(올리기 폼은 항상 그 제목보다 위에 있다)
function uploadFormButton(page: Page, name: string) {
  return page.locator(
    `xpath=//button[normalize-space()="${name}" and following::h2[contains(., "방금 올린 사진")]]`,
  );
}

async function waitHydrated(page: Page) {
  await page.waitForFunction(
    () => {
      const el = document.querySelector("h1");
      return !!el && Object.keys(el).some((k) => k.startsWith("__react"));
    },
    undefined,
    { timeout: 15_000 },
  );
}

// 화면마다 "주차 선택" combobox가 같은 주(TARGET_DATE)를 가리키고 라벨이 같은지 확인한다
async function expectWeekLabel(page: Page) {
  const combo = page.getByRole("combobox", { name: "주차 선택" });
  await expect(combo).toHaveValue(TARGET_DATE);
  await expect(combo.locator(`option[value="${TARGET_DATE}"]`)).toHaveText(
    EXPECTED_LABEL,
  );
}

// QA-S03 까다로운 한 주. 덮음: A12, D04, D06~D08.
// qa-teacher2@cosmo.test(class2, 점검반2 논리반)로 결석생/번호없는학생/동명이인/휴원생이 섞인 반을 S02와 같은 흐름으로 돌리되,
// 달이 바뀌는 주(2026-12-30 → 12월 5주차)로 들어가 주차 이름이 화면/미리보기/엑셀 어디서나 같은지, 제외 사유가 맞는지 본다.
// BUG-011(링크 취소 UI 없음)은 이 Phase에서 만들지 않기로 했으므로 마지막 단계는 revokedAt을 DB에 직접 세팅해 만료 화면만 확인한다.
test.describe.serial("QA-S03 까다로운 한 주", () => {
  test("QA-S03 [1/7] 강사: 수업 기록 - 달이 바뀌는 주로 이동, 메모 저장, 결석 처리", async ({
    page,
  }, testInfo) => {
    const state = scenarioState("S03", testInfo);
    state.reset({});
    // 학생 7명(기록 6 + 결석 처리 1)이 autosave()를 거치는데, 세션의 첫 서버 액션이
    // 콜드스타트로 느릴 수 있어(위 autosave 주석 참고) 기본 30초로는 빠듯하다
    testInfo.setTimeout(60_000);
    await loginAs(page, TEACHER2, "/t");
    await timed(page, testInfo, "수업 기록(달 경계 주)", async () => {
      await page.goto(`/t/record?date=${TARGET_DATE}`);
      await page.waitForURL(/\/t\/record\/[0-9a-f-]{36}$/);
    });
    const weekId = new URL(page.url()).pathname.split("/").pop()!;
    state.save({ weekId });
    await waitHydrated(page);
    await expectWeekLabel(page);

    for (const name of FEEDBACK_STUDENTS) {
      // 재시도 때 같은 주(weekId)를 다시 쓰면 메모가 이미 MEMO와 같을 수 있어(동일 문구를
      // 다시 채우는 case, BUG-012와 같은 종류) 값이 안 바뀌어 autosave가 전혀 안 나간다.
      // 먼저 비워 실제로 값이 바뀌게 한 뒤 채운다
      const textarea = page
        .getByText(name, { exact: true })
        .locator("xpath=following::textarea[1]");
      await textarea.fill("");
      await autosave(page, () => textarea.fill(MEMO));
    }
    // 조은우: 결석 처리 (메모 칸은 결석이면 사라진다, StudentCard.tsx)
    await autosave(page, () =>
      page
        .getByText(ABSENT_STUDENT, { exact: true })
        .locator("xpath=following::button[normalize-space()='결석'][1]")
        .click(),
    );
    await expect(
      page
        .getByText(ABSENT_STUDENT, { exact: true })
        .locator("xpath=following::p[1]"),
    ).toContainText("리포트를 보내지 않고");

    const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
    const rows = await sql<
      { name: string; memo: string; attendance: string }[]
    >`
      select s.name, lr.memo, lr.attendance from app.lesson_records lr
      join app.students s on s.id = lr.student_id
      where lr.class_week_id = ${weekId}
    `;
    await sql.end();
    expect(rows.length).toBe(FEEDBACK_STUDENTS.length + 1);
    for (const row of rows) {
      if (row.name === ABSENT_STUDENT) {
        expect(row.attendance).toBe("absent");
      } else {
        expect(row.memo).toBe(MEMO);
      }
    }
  });

  test("QA-S03 [2/7] 강사: 과제 - 반 공통 과제를 추가한다", async ({
    page,
  }, testInfo) => {
    scenarioState("S03", testInfo).need("weekId");
    const title = uniq("점검 과제(S03)");
    await loginAs(page, TEACHER2, "/t");
    await timed(page, testInfo, "과제 관리", () => page.goto("/t/homework"));
    await waitHydrated(page);
    const input = page.getByPlaceholder(/과제 추가/);
    await input.fill(title);
    await input.press("Enter");
    await expect(page.getByText(title)).toBeVisible();
  });

  test("QA-S03 [3/7] 강사: 사진 - 동명이인 학생(강민서)을 지정해 첨삭본을 올린다", async ({
    page,
  }, testInfo) => {
    // /t/photos는 항상 "이번 주"만 보여준다(날짜/주차 파라미터가 없음, page.tsx 확인함) —
    // 달 경계 주(weekId)와는 무관하게 지금 실제 주에 올린다. 동명이인 지정 확인이 목적이라 주차는 상관없다
    const { weekId } = scenarioState("S03", testInfo).need("weekId");
    await loginAs(page, TEACHER2, "/t");
    await timed(page, testInfo, "원고와 사진", () => page.goto("/t/photos"));
    await waitHydrated(page);

    await uploadFormButton(page, "첨삭본").click();
    await uploadFormButton(page, "2 첨삭").click();
    await page
      .getByLabel("학생 (반 전체 자료는 비워 두기)")
      .selectOption({ label: DUPLICATE_NAME_STUDENT });
    await page
      .getByLabel("파일 선택 (여러 장)")
      .setInputFiles(fixture("photo-correction.sample.jpg"));
    // 업로드는 리사이즈 + 서버 액션 2번 + 저장소 쓰기 3번 + DB 기록을 거친다
    // (legacy/E.spec.ts도 같은 문구에 20000ms를 쓴다. 기본 5000ms는 이 과정에 짧다).
    await expect(page.getByText(/사진 1장을 올렸습니다/)).toBeVisible({
      timeout: 20_000,
    });

    // 방금 올린 사진이 class1의 동명이인이 아니라 이 주차가 속한 class2의 강민서에 붙었는지
    // class_id로 확인한다(media_assets는 올릴 때 class_id를 함께 기록한다)
    const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
    const rows = await sql<{ classId: string }[]>`
      select ma.class_id as "classId" from app.media_assets ma
      join app.students s on s.id = ma.student_id
      where s.name = ${DUPLICATE_NAME_STUDENT}
      order by ma.created_at desc
      limit 1
    `;
    const [week] = await sql<{ classId: string }[]>`
      select class_id as "classId" from app.class_weeks where id = ${weekId}
    `;
    await sql.end();
    expect(rows.length).toBe(1);
    expect(rows[0]!.classId).toBe(week!.classId);
  });

  test("QA-S03 [4/7] 강사: 주간 피드백 - 결석/휴원이 섞인 학생을 모두 쓰고 승인한다", async ({
    page,
  }, testInfo) => {
    const s = scenarioState("S03", testInfo).need("weekId");
    // 학생 6명 × (이동 + 3칸 저장 + 3번 리프레시) = 요청 40개 안팎이라 기본 30초로는
    // 빠듯하다(맥 개발 서버 기준 요청당 0.7~1.5초). 60초로 늘림(BUG-012 조사 중 확인)
    testInfo.setTimeout(60_000);
    await loginAs(page, TEACHER2, "/t");
    await timed(page, testInfo, "주간 피드백", () =>
      page.goto(`/t/review/${s.weekId}`),
    );
    await page.waitForURL(/\/t\/review\/[0-9a-f-]{36}/);
    await waitHydrated(page);
    await expectWeekLabel(page);

    // 결석 처리된 학생은 "결석 (제외)"로 표시되고 작성 대상에서 빠진다
    await expect(
      page.getByRole("link", { name: new RegExp(`^${ABSENT_STUDENT} `) }),
    ).toContainText("결석");

    for (const name of FEEDBACK_STUDENTS) {
      // 이전 학생의 URL도 이미 "student="를 담고 있어 느슨한 정규식으로 기다리면
      // 전환이 끝나기 전에(동일 문구를 다시 채우는 case라 값이 안 바뀌어 autosave가
      // 전혀 안 나가는 BUG-012로 보였음) 다음 줄로 넘어간다. 눌러둔 링크의 href에서
      // 그 학생의 id를 미리 읽어 "그 학생으로 바뀔 때까지"를 기다린다
      const link = page.locator("a", { hasText: name });
      const href = await link.getAttribute("href");
      const studentId = href?.match(/student=([0-9a-f-]{36})/)?.[1];
      await link.click();
      await page.waitForURL(
        studentId ? new RegExp(`student=${studentId}`) : /[?&]student=/,
      );
      // 재시도 때 같은 주(weekId)를 다시 쓰면 이전 실행에서 이미 승인돼 있을 수 있다.
      // 승인 상태면 칸이 잠기므로(FeedbackReviewScreen.tsx disabled={approved}) 먼저 승인을 취소한다
      const unapproveBtn = page.getByRole("button", { name: "승인 취소" });
      if (await unapproveBtn.isVisible().catch(() => false)) {
        await autosave(page, () => unapproveBtn.click());
        // autosave()는 저장 액션의 POST만 기다린다. 그 뒤 이어지는 router.refresh()가
        // 칸의 disabled를 지울 때까지(BUG-010과 같은 종류) 폴링으로 기다려야 한다
        await expect(page.locator("#feedback-strength")).toBeEnabled();
      }
      // 재시도 때 같은 주(weekId)면 값이 이미 같을 수 있어(BUG-012와 같은 종류)
      // 먼저 비워 실제로 값이 바뀌게 한 뒤 채운다
      const strength = page.locator("#feedback-strength");
      await strength.fill("");
      await autosave(page, () => strength.fill(STRENGTH));
      const improve = page.locator("#feedback-improve");
      await improve.fill("");
      await autosave(page, () => improve.fill(IMPROVE));
      const comment = page.locator("#feedback-comment");
      await comment.fill("");
      await autosave(page, () => comment.fill(COMMENT));
      await expect(page.getByText("검사를 모두 통과했습니다")).toBeVisible();
      if (name === DUPLICATE_NAME_STUDENT) {
        const smsPreview = page
          .getByText("학부모 휴대폰 미리보기 (클래스데이 LMS)")
          .locator("xpath=following::pre[1]");
        await expect(smsPreview).toContainText(STRENGTH);
        await expect(smsPreview).toContainText(EXPECTED_LABEL);
        saveArtifact("S03", "sms-preview.txt", await smsPreview.innerText());
      }
    }

    await page.getByRole("button", { name: "검사 통과 모두 승인" }).click();
    for (const name of FEEDBACK_STUDENTS) {
      await expect(page.locator("a", { hasText: name })).toContainText(
        "승인됨",
      );
    }
  });

  test("QA-S03 [5/7] 강사: 엑셀 - 번호 없는 학생 제외 사유, 동명이인 행, 주차 라벨을 확인한다", async ({
    page,
  }, testInfo) => {
    const state = scenarioState("S03", testInfo);
    const s = state.need("weekId");
    await loginAs(page, TEACHER2, "/t");
    await timed(page, testInfo, "내보내기와 발송", () =>
      page.goto(`/t/send/${s.weekId}`),
    );
    await expectWeekLabel(page);

    // 보호자 번호가 없는 학생은 "이름(연락처 없음)"으로 제외 목록에 뜬다
    await expect(
      page.getByText(`${NO_CONTACT_STUDENT}(연락처 없음)`),
    ).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: /엑셀 내려받기|다시 내려받기/ }).click(),
    ]);
    const savedPath = testInfo.outputPath("classday-weekly.xlsx");
    await download.saveAs(savedPath);
    saveArtifact("S03", "classday-weekly.xlsx", readFileSync(savedPath));

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(savedPath);
    const sheet = workbook.getWorksheet("SMS수신자");
    if (!sheet) throw new Error("SMS수신자 시트가 없습니다");

    let focusRow: ExcelJS.Row | undefined;
    let noContactRow: ExcelJS.Row | undefined;
    let pausedRow: ExcelJS.Row | undefined;
    for (let r = 5; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      const name = row.getCell("D").text;
      if (name === DUPLICATE_NAME_STUDENT) focusRow = row;
      if (name === NO_CONTACT_STUDENT) noContactRow = row;
      if (name === PAUSED_STUDENT) pausedRow = row;
    }
    if (!focusRow)
      throw new Error(`엑셀에서 ${DUPLICATE_NAME_STUDENT} 행을 못 찾음`);
    expect(focusRow.getCell("A").text).toBe(`${DUPLICATE_NAME_STUDENT} 보호자`);

    // class1의 동명이인이 아니라 이 주차가 속한 class2의 강민서 번호가 나왔는지 DB로 확인
    const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
    const [expected] = await sql<{ phone: string | null }[]>`
      select g.phone from app.class_weeks cw
      join app.enrollments e on e.class_id = cw.class_id
      join app.students st on st.id = e.student_id
      left join app.guardians g on g.student_id = st.id
      where cw.id = ${s.weekId} and st.name = ${DUPLICATE_NAME_STUDENT}
      limit 1
    `;
    await sql.end();
    if (!expected?.phone)
      throw new Error("기대하는 보호자 번호를 DB에서 못 찾음");
    expect(String(focusRow.getCell("B").text).replace(/-/g, "")).toBe(
      expected.phone,
    );
    expect(focusRow.getCell("F").text).toBe(EXPECTED_LABEL);

    // 보호자 번호가 없는 학생은 엑셀에 아예 행이 없어야 한다(제외 사유: 연락처 없음)
    expect(noContactRow).toBeUndefined();

    // 휴원(paused) 학생이 엑셀에 포함되는지는 아직 정해진 바가 없다 — classifyStudents가
    // students.status를 보지 않아(BUG-011 조사 중 발견) 포함될 가능성이 높다. 결과를 그대로 기록해 둔다
    saveArtifact(
      "S03",
      "paused-student-export-note.txt",
      pausedRow
        ? `휴원 학생 ${PAUSED_STUDENT}이 엑셀에 포함됨(row ${pausedRow.number}) — 상태 필터링 여부 확인 필요`
        : `휴원 학생 ${PAUSED_STUDENT}이 엑셀에서 제외됨`,
    );

    const link = focusRow.getCell("L").text;
    const token = new URL(link).pathname.split("/").pop();
    if (!token) throw new Error(`링크에서 토큰을 못 찾음: ${link}`);
    state.save({ token, studentName: DUPLICATE_NAME_STUDENT });
  });

  test("QA-S03 [6/7] 학부모: 엑셀 링크로 리포트를 열고, 강사는 보낸 리포트 목록에서 같은 라벨을 본다", async ({
    page,
    browser,
  }, testInfo) => {
    const s = scenarioState("S03", testInfo).need("token", "studentName");
    const anonContext = await browser.newContext({
      baseURL: qaEnv.baseUrl,
      extraHTTPHeaders: qaBypassHeaders(),
    });
    const parentPage = await anonContext.newPage();
    await parentPage.goto(`/r/${s.token}`);
    await expect(
      parentPage.getByText("열람 기간이 지난 리포트입니다"),
    ).toHaveCount(0);
    await expect(parentPage.getByText(STRENGTH)).toBeVisible();
    const shot = await parentPage.screenshot({ fullPage: true });
    saveArtifact("S03", "parent-report.png", shot);
    await anonContext.close();

    await loginAs(page, TEACHER2, "/t");
    await page.goto("/t/students");
    await waitHydrated(page);
    await page.getByRole("row", { name: new RegExp(s.studentName) }).click();
    // 주차 선택 콤보박스의 <option>도 같은 라벨 문구를 담고 있어, getByText만 쓰면
    // 두 곳에 걸려 strict mode 위반이 난다. 학생 상세 패널로 좁혀서 찾는다
    const detailPanel = page
      .getByRole("complementary")
      .filter({ hasText: "보낸 리포트" });
    await expect(detailPanel.getByText("보낸 리포트")).toBeVisible();
    await expect(detailPanel.getByText(EXPECTED_LABEL)).toBeVisible();
  });

  test("QA-S03 [7/7] 강사: 링크를 DB로 취소(revokedAt)하고 만료 화면을 확인한다", async ({
    browser,
  }, testInfo) => {
    const s = scenarioState("S03", testInfo).need(
      "weekId",
      "token",
      "studentName",
    );

    // BUG-011: 링크 취소 UI/서버 액션이 production에 없어, 범위 밖으로 두고 DB에 직접 revokedAt을 세팅한다
    const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
    // 이름만으로 찾으면 class1의 동명이인 강민서 id가 걸릴 수 있다(둘 다 이름이 같음).
    // weekId가 속한 반의 수강생 중에서 찾아 이 시나리오의 진짜 강민서로 좁힌다
    const result = await sql`
      update app.share_links set revoked_at = now()
      where target_type = 'weekly'
        and student_id = (
          select e.student_id from app.class_weeks cw
          join app.enrollments e on e.class_id = cw.class_id
          join app.students st on st.id = e.student_id
          where cw.id = ${s.weekId} and st.name = ${s.studentName}
          limit 1
        )
      returning id
    `;
    await sql.end();
    expect(result.length).toBeGreaterThan(0);

    const anonContext = await browser.newContext({
      baseURL: qaEnv.baseUrl,
      extraHTTPHeaders: qaBypassHeaders(),
    });
    const page = await anonContext.newPage();
    await page.goto(`/r/${s.token}`);
    await expect(page.getByText("열람 기간이 지난 리포트입니다")).toBeVisible();
    const shot = await page.screenshot({ fullPage: true });
    saveArtifact("S03", "parent-report-expired.png", shot);
    await anonContext.close();
  });
});
