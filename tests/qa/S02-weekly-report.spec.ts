import { readFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import postgres from "postgres";
import { expect, test, type Page } from "@playwright/test";
import { qaBypassHeaders, qaEnv } from "../../scripts/qa/env.mjs";
import { loginAs } from "./helpers/steps";
import { timed } from "./helpers/measure";
import { saveArtifact } from "./helpers/rehearsal";
import { scenarioState } from "./helpers/steps";

const fixture = (name: string) =>
  path.join(process.cwd(), "fixtures", "qa", name);
const TEACHER = "qa-teacher@cosmo.test";
const STUDENTS = [
  "김하준",
  "이서윤",
  "박지호",
  "최수아",
  "최수빈",
  "정유진",
  "강민서",
  "신아린",
];
const FOCUS = STUDENTS[0]!;

const MEMO = "수업에 적극적으로 참여했습니다.";
const STRENGTH = "책에서 근거를 찾아 설명했습니다.";
const IMPROVE = "답을 쓸 때 문장을 조금 더 길게 씁니다.";
const COMMENT =
  "이번 주 수업에서 집중해서 참여했습니다. 다음 주도 이어가면 좋겠습니다.";
const COMMON_ASSIGNMENT = "다음 주까지 1장 읽어오기";

// 서버 액션(디바운스 자동저장)이 끝날 때까지 고정 대기 없이 그 경로로 오는 POST 응답을 기다린다
async function autosave(page: Page, action: () => Promise<void>) {
  const pathname = new URL(page.url()).pathname;
  const waitResponse = page.waitForResponse(
    (res) =>
      res.request().method() === "POST" &&
      new URL(res.url()).pathname === pathname,
    { timeout: 10_000 },
  );
  await action();
  await waitResponse;
}

// QA-S02 한 주 리포트 만들어 보내기 + 결과물 묶음. 덮음: A04~A11, A13, D05, D06, D09, D10, C05, E02, E04, E06, F02, F05.
// qa-teacher@cosmo.test(class1, 점검반1 독해반, 학생 8명, 전원 보호자번호 있음)로
// 수업 기록(출결/메모) → 어휘 시험 설정 → 반 공통 과제 → 첨삭본/판서 사진 → 주간 피드백 작성과 승인
// (문자 미리보기는 피드백 화면 안에 이미 보여 별도 단계가 아니다) → 클래스데이 엑셀 내려받기 →
// 엑셀 링크로 학부모 리포트를 로그인 없이 연다 → 발송 완료로 표시 → 열람률 확인까지 돈다.
// 단계 테스트로 나눴다: 고친 뒤에는 pnpm qa:try "QA-S02 \[3/"처럼 실패한 단계만 다시 돌린다.
// weekId는 1단계에서 얻어(record/homework/photos/review/send 모두 같은 날짜로 같은 주를 가리킨다) 저장해 두고,
// 뒤 단계는 직접 DB로 저장 여부를 확인한다(화면 재방문 없이 고정 대기 없이).
test.describe.serial("QA-S02 한 주 리포트 만들어 보내기", () => {
  test("QA-S02 [1/8] 강사: 수업 기록 - 전체 학생 메모 저장 + 어휘 시험 만점 입력", async ({
    page,
  }, testInfo) => {
    const state = scenarioState("S02", testInfo);
    state.reset({});
    await loginAs(page, TEACHER, "/t");
    // /t/record는 /t/record/<weekId>로 곧바로 리다이렉트된다: 이동 시간 측정(timed)이
    // 그 리다이렉트보다 먼저 가로 스크롤을 재면(page.evaluate) context가 깨지므로 리다이렉트까지 기다린 뒤 잰다
    await timed(page, testInfo, "수업 기록", async () => {
      await page.goto("/t/record");
      await page.waitForURL(/\/t\/record\/[0-9a-f-]{36}$/);
    });
    const weekId = new URL(page.url()).pathname.split("/").pop()!;
    state.save({ weekId });

    await page.waitForFunction(
      () => {
        const el = document.querySelector("h1");
        return !!el && Object.keys(el).some((k) => k.startsWith("__react"));
      },
      undefined,
      { timeout: 15_000 },
    );

    // 어휘 시험 만점: 기본값(20)과 달라야 변경 이벤트가 나고 주(week) 단위 vocab 평가가 생긴다
    await autosave(page, () =>
      page
        .getByText("어휘 시험 만점")
        .locator("xpath=following::input[1]")
        .fill("25"),
    );

    for (const name of STUDENTS) {
      // 재시도 때 같은 주(weekId)를 다시 쓰면 메모가 이미 MEMO와 같을 수 있어(BUG-012와
      // 같은 종류) 값이 안 바뀌어 autosave가 전혀 안 나간다. 먼저 비워 실제로 값이
      // 바뀌게 한 뒤 채운다
      const textarea = page
        .getByText(name, { exact: true })
        .locator("xpath=following::textarea[1]");
      await textarea.fill("");
      await autosave(page, () => textarea.fill(MEMO));
    }

    const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
    const rows = await sql<{ name: string; memo: string }[]>`
      select s.name, lr.memo from app.lesson_records lr
      join app.students s on s.id = lr.student_id
      where lr.class_week_id = ${weekId}
    `;
    await sql.end();
    expect(rows.length).toBe(STUDENTS.length);
    for (const row of rows) expect(row.memo).toBe(MEMO);
  });

  test("QA-S02 [2/8] 강사: 과제 - 반 공통 과제를 추가한다", async ({
    page,
  }, testInfo) => {
    scenarioState("S02", testInfo).need("weekId");
    await loginAs(page, TEACHER, "/t");
    await timed(page, testInfo, "과제 관리", () => page.goto("/t/homework"));
    await page.waitForFunction(
      () => {
        const el = document.querySelector("h1");
        return !!el && Object.keys(el).some((k) => k.startsWith("__react"));
      },
      undefined,
      { timeout: 15_000 },
    );
    // 과제 문구는 재실행마다 같은 반에 쌓인다(중복 허용이 맞는 동작). getByText가
    // 여러 개에 걸려 strict mode 위반이 나므로 개수가 하나 늘었는지로 확인한다
    const before = await page.getByText(COMMON_ASSIGNMENT).count();
    const input = page.getByPlaceholder(/과제 추가/);
    await input.fill(COMMON_ASSIGNMENT);
    await input.press("Enter");
    await expect(page.getByText(COMMON_ASSIGNMENT)).toHaveCount(before + 1);
  });

  test("QA-S02 [3/8] 강사: 사진 - 첨삭본(학생 지정)과 판서(반 전체)를 올린다", async ({
    page,
  }, testInfo) => {
    scenarioState("S02", testInfo).need("weekId");
    await loginAs(page, TEACHER, "/t");
    await timed(page, testInfo, "원고와 사진", () => page.goto("/t/photos"));
    await page.waitForFunction(
      () => {
        const el = document.querySelector("h1");
        return !!el && Object.keys(el).some((k) => k.startsWith("__react"));
      },
      undefined,
      { timeout: 15_000 },
    );

    // 첨삭본: 기본 종류(첨삭본)/단계(2 첨삭)를 그대로 쓰고 학생만 지정한다
    // exact: true 필수 — 최근 올린 사진 목록의 각 항목도 <button>이고 그 안의
    // 종류 표시(span)가 "첨삭본"을 담고 있어(PhotosBoard.tsx:344), 느슨한 부분
    // 일치면 재시도로 사진이 하나라도 남아 있을 때 strict mode 위반이 난다.
    // 목록 항목은 학생 이름/단계가 늘 붙어 있어 정확히 "첨삭본"과 같지 않다.
    await page.getByRole("button", { name: "첨삭본", exact: true }).click();
    await page.getByRole("button", { name: "2 첨삭" }).click();
    await page
      .getByLabel("학생 (반 전체 자료는 비워 두기)")
      .selectOption({ label: FOCUS });
    await page
      .getByLabel("파일 선택 (여러 장)")
      .setInputFiles(fixture("photo-correction.sample.jpg"));
    // 업로드는 리사이즈 + 서버 액션 2번 + 저장소 쓰기 3번 + DB 기록을 거친다
    // (legacy/E.spec.ts도 같은 문구에 20000ms를 쓴다. 기본 5000ms는 이 과정에 짧다).
    await expect(page.getByText(/사진 1장을 올렸습니다/)).toBeVisible({
      timeout: 20_000,
    });

    // 판서: 반 전체 자료라 학생 칸이 비워진다 (같은 이유로 exact: true)
    await page.getByRole("button", { name: "판서", exact: true }).click();
    await page
      .getByLabel("파일 선택 (여러 장)")
      .setInputFiles(fixture("photo-board.sample.jpg"));
    await expect(page.getByText(/사진 1장을 올렸습니다/)).toBeVisible({
      timeout: 20_000,
    });
  });

  test("QA-S02 [4/8] 강사: 주간 피드백 - 문장을 쓰고 검사를 통과한 학생을 모두 승인한다", async ({
    page,
  }, testInfo) => {
    scenarioState("S02", testInfo).need("weekId");
    // 학생 8명 × (이동 + 3칸 저장 + 3번 리프레시)라 기본 30초로는 빠듯하다
    // (BUG-012 조사 중 QA-S03에서 확인한 것과 같은 비율). 60초로 늘림
    testInfo.setTimeout(60_000);
    await loginAs(page, TEACHER, "/t");
    await timed(page, testInfo, "주간 피드백", () => page.goto("/t/review"));
    await page.waitForURL(/\/t\/review\/[0-9a-f-]{36}/);
    await page.waitForFunction(
      () => {
        const el = document.querySelector("h1");
        return !!el && Object.keys(el).some((k) => k.startsWith("__react"));
      },
      undefined,
      { timeout: 15_000 },
    );

    for (const name of STUDENTS) {
      // BUG-012(QA-S03)와 같은 원인: 느슨한 정규식으로 기다리면 이전 학생의 URL에도
      // 이미 "student="가 있어 전환이 끝나기 전에 통과한다. 링크의 href에서 그 학생의
      // id를 미리 읽어 "그 학생으로 바뀔 때까지"를 기다린다
      const link = page.locator("a", { hasText: name });
      const href = await link.getAttribute("href");
      const studentId = href?.match(/student=([0-9a-f-]{36})/)?.[1];
      await link.click();
      await page.waitForURL(
        studentId ? new RegExp(`student=${studentId}`) : /[?&]student=/,
      );
      // 재시도 때 같은 주(weekId)를 다시 쓰면 이전 실행에서 이미 승인돼 있을 수 있다.
      // 승인 상태면 칸이 잠기므로(FeedbackReviewScreen.tsx disabled={approved}) 먼저
      // 승인을 취소한다 (QA-S03 [4/7]과 같은 원인, 커밋 e236eb7)
      const unapproveBtn = page.getByRole("button", { name: "승인 취소" });
      if (await unapproveBtn.isVisible().catch(() => false)) {
        await autosave(page, () => unapproveBtn.click());
        // autosave()는 저장 액션의 POST만 기다린다. 그 뒤 이어지는 router.refresh()가
        // 칸의 disabled를 지울 때까지(BUG-010과 같은 종류) 폴링으로 기다려야 한다
        await expect(page.locator("#feedback-strength")).toBeEnabled();
      }
      // 재시도 때 같은 주(weekId)를 다시 쓰면 칸이 이미 같은 문구일 수 있어(동일 문구를
      // 다시 채우는 case, BUG-012/QA-S03 [1/7]과 같은 종류) 값이 안 바뀌어 autosave가
      // 전혀 안 나간다(BUG-010 재투자). 먼저 비워 실제로 값이 바뀌게 한 뒤 채운다
      const strengthField = page.locator("#feedback-strength");
      const improveField = page.locator("#feedback-improve");
      const commentField = page.locator("#feedback-comment");
      await strengthField.fill("");
      await autosave(page, () => strengthField.fill(STRENGTH));
      await improveField.fill("");
      await autosave(page, () => improveField.fill(IMPROVE));
      await commentField.fill("");
      await autosave(page, () => commentField.fill(COMMENT));
      await expect(page.getByText("검사를 모두 통과했습니다")).toBeVisible();
      if (name === FOCUS) {
        // 문자 미리보기는 같은 화면 우측에 바로 보인다 (별도 화면 없음)
        // autosave()는 저장 액션의 POST만 기다리므로, 그 뒤 이어지는 router.refresh()가
        // 이 미리보기에 반영될 때까지는 폴링으로 기다려야 한다(고정 대기 금지)
        const smsPreview = page
          .getByText("학부모 휴대폰 미리보기 (클래스데이 LMS)")
          .locator("xpath=following::pre[1]");
        await expect(smsPreview).toContainText(STRENGTH);
        const smsText = await smsPreview.innerText();
        saveArtifact("S02", "sms-preview.txt", smsText);
      }
    }

    await page.getByRole("button", { name: "검사 통과 모두 승인" }).click();
    for (const name of STUDENTS) {
      await expect(page.locator("a", { hasText: name })).toContainText(
        "승인됨",
      );
    }
  });

  test("QA-S02 [5/8] 강사: 클래스데이용 엑셀을 내려받아 수신자와 링크를 확인한다", async ({
    page,
  }, testInfo) => {
    const state = scenarioState("S02", testInfo);
    state.need("weekId");
    await loginAs(page, TEACHER, "/t");
    await timed(page, testInfo, "내보내기와 발송", () => page.goto("/t/send"));
    await page.waitForURL(/\/t\/send\/[0-9a-f-]{36}$/);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: /엑셀 내려받기|다시 내려받기/ }).click(),
    ]);
    const savedPath = testInfo.outputPath("classday-weekly.xlsx");
    await download.saveAs(savedPath);
    saveArtifact("S02", "classday-weekly.xlsx", readFileSync(savedPath));

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(savedPath);
    const sheet = workbook.getWorksheet("SMS수신자");
    if (!sheet) throw new Error("SMS수신자 시트가 없습니다");

    let focusRow: ExcelJS.Row | undefined;
    for (let r = 5; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      if (row.getCell("D").text === FOCUS) {
        focusRow = row;
        break;
      }
    }
    if (!focusRow) throw new Error(`엑셀에서 ${FOCUS} 행을 못 찾음`);
    expect(focusRow.getCell("A").text).toBe(`${FOCUS} 보호자`);
    expect(String(focusRow.getCell("B").text)).toMatch(/010-?\d{4}-?\d{4}/);
    expect(focusRow.getCell("C").text).toContain(STRENGTH);

    const link = focusRow.getCell("L").text;
    const token = new URL(link).pathname.split("/").pop();
    if (!token) throw new Error(`링크에서 토큰을 못 찾음: ${link}`);
    state.save({ token });
  });

  test("QA-S02 [6/8] 학부모: 엑셀 링크로 리포트를 로그인 없이 연다", async ({
    browser,
  }, testInfo) => {
    const s = scenarioState("S02", testInfo).need("token");
    const anonContext = await browser.newContext({
      baseURL: qaEnv.baseUrl,
      extraHTTPHeaders: qaBypassHeaders(),
    });
    const page = await anonContext.newPage();
    await page.goto(`/r/${s.token}`);
    await expect(page.getByText("열람 기간이 지난 리포트입니다")).toHaveCount(
      0,
    );
    await expect(page.getByText(STRENGTH)).toBeVisible();
    const shot = await page.screenshot({ fullPage: true });
    saveArtifact("S02", "parent-report.png", shot);
    await anonContext.close();
  });

  test("QA-S02 [7/8] 강사: 체크리스트를 확인하고 발송 완료로 표시한다", async ({
    page,
  }, testInfo) => {
    const s = scenarioState("S02", testInfo).need("weekId", "token");
    await loginAs(page, TEACHER, "/t");
    await timed(page, testInfo, "내보내기와 발송(재방문)", () =>
      page.goto(`/t/send/${s.weekId}`),
    );

    for (const label of [
      "클래스데이 '개별 문자 일괄 발송'에 엑셀 올리기",
      "'주간 학습 리포트' 문안 선택, 변수 칸 맞는지 확인",
      "내 휴대폰으로 테스트 1건 보내고 링크 열어 보기",
      "전체 발송",
    ]) {
      await page.getByLabel(label).check();
    }
    await page.getByRole("button", { name: "발송 완료로 표시" }).click();
    await expect(
      page.getByText("발송 완료로 기록했습니다. 열람 현황이 홈에 표시됩니다."),
    ).toBeVisible();
  });

  test("QA-S02 [8/8] 강사: 새로고침해 열람 표시(열람률)를 확인한다", async ({
    page,
  }, testInfo) => {
    const { weekId } = scenarioState("S02", testInfo).need("weekId");
    await loginAs(page, TEACHER, "/t");
    await page.goto(`/t/send/${weekId}`);
    const row = page.locator("tr", { hasText: "발송 완료" });
    await expect(row).toContainText(`${STUDENTS.length}명`);
    await expect(row).toContainText(/\d+%/);
    const text = await row.innerText();
    const match = text.match(/(\d+)%/);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBeGreaterThan(0);
  });
});
