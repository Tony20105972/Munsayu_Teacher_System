import { randomUUID } from "node:crypto";
import path from "node:path";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { qaEnv } from "../../scripts/qa/env.mjs";
import { loginAsQa } from "./helpers/login";
import { timed } from "./helpers/measure";
import { uniq } from "./helpers/rehearsal";
import { hydrated, loginAs, saveLogin, scenarioState } from "./helpers/steps";

const fixture = (name: string) =>
  path.join(process.cwd(), "fixtures", "qa", name);
const HQ = "qa-hq@cosmo.test";

// QA-S01 새 학기 시작. 덮음: A01~A03, D01~D03, B07, E05.
// 본사가 지점을 만들고 지점장과 강사를 초대 → 강사가 메일 링크로 로그인 →
// 모양이 다른 가짜 명단 파일 3개(번호가 숫자 칸, 82-10 형식, 가려진 번호+머리글
// 2행)를 올려 반을 만들고 이름을 고침 → 같은 파일을 다시 올리면 모두 '그대로'다.
//
// 단계 테스트로 나눴다 (tests/qa/helpers/steps.ts): 고친 뒤에는 pnpm qa:try "QA-S01 \[5/"처럼
// 실패한 단계만 다시 돌린다. 앞 단계가 만든 이름과 ID는 test-results/qa-state/에 남는다.
// 시나리오 통과(qa.mjs sync)는 미리보기에서 1~8단계를 모두 돈 실행만 센다.
// 이름은 매번 달라(uniq) 다시 시드하지 않는다. 남은 데이터는 Phase 끝 DB 비우기에서 정리한다.
// 만든 것은 목록을 훑지 않고 주소(ID)로 찾아간다 (목록은 쌓인 데이터로 길어진다).
// @mobile: 390px에서도 한 번 돈다 (S05 측정).
test.describe.serial("QA-S01 새 학기 시작 @mobile", () => {
  test("QA-S01 [1/8] 본사: 지점을 만든다", async ({ page }, testInfo) => {
    const id = randomUUID().slice(0, 8);
    const s = scenarioState("S01", testInfo).reset({
      branchName: uniq(`QA새학기지점-${id}`),
      managerEmail: `qa-auto-s01-manager-${id}@cosmo.test`,
      teacherEmail: `qa-auto-s01-teacher-${id}@cosmo.test`,
      typoClassName: uniq(`QA새학기반-오타-${id}`),
      finalClassName: uniq(`QA새학기반-${id}`),
    });
    await loginAs(page, HQ, "/admin");
    await timed(page, testInfo, "지점 추가 화면", () =>
      page.goto("/admin/branches"),
    );
    await hydrated(page);
    await page.fill('input[name="name"]', s.branchName);
    await page.getByRole("button", { name: "추가" }).click();
    await page.waitForURL(/\/admin\/branches$/);
    await expect(
      page.getByRole("cell", { name: s.branchName, exact: true }),
    ).toBeVisible();
  });

  test("QA-S01 [2/8] 본사: 지점장과 강사를 초대한다", async ({
    page,
  }, testInfo) => {
    const s = scenarioState("S01", testInfo).need(
      "branchName",
      "managerEmail",
      "teacherEmail",
    );
    await loginAs(page, HQ, "/admin");
    await timed(page, testInfo, "직원 초대 화면", () =>
      page.goto("/admin/staff"),
    );
    for (const { name, email, role } of [
      { name: "QA자동 지점장", email: s.managerEmail, role: "branch_manager" },
      { name: "QA자동 강사", email: s.teacherEmail, role: "teacher" },
    ]) {
      await hydrated(page);
      await page.fill('input[name="name"]', name);
      await page.fill('input[name="email"]', email);
      await page.selectOption('select[name="role"]', role);
      await page.selectOption('select[name="branchId"]', {
        label: s.branchName,
      });
      await page.getByRole("button", { name: "초대" }).click();
      await page.waitForURL(/\/admin\/staff$/);
      await expect(
        page.getByRole("cell", { name: email, exact: true }),
      ).toBeVisible();
    }
  });

  test("QA-S01 [3/8] 강사: 메일 링크로 처음 로그인한다", async ({
    page,
  }, testInfo) => {
    const s = scenarioState("S01", testInfo).need("teacherEmail");
    // 첫 로그인 자체를 확인하므로 저장한 로그인 상태를 쓰지 않는다 (QA-B07의 반대: 등록된 메일)
    await loginAsQa(page, s.teacherEmail);
    await expect(page).toHaveURL(/\/t$/);
    await saveLogin(page, s.teacherEmail);
  });

  test("QA-S01 [4/8] 강사: 첫 파일(번호가 숫자 칸)로 새 반을 만든다", async ({
    page,
  }, testInfo) => {
    const st = scenarioState("S01", testInfo);
    const s = st.need("teacherEmail", "typoClassName");
    await loginAs(page, s.teacherEmail, "/t");
    await timed(page, testInfo, "명단 올리기", () =>
      page.goto("/t/students/import"),
    );
    await hydrated(page);
    await page.setInputFiles(
      'input[name="file"]',
      fixture("roster-numeric-phone.sample.xlsx"),
    );
    await page.getByRole("button", { name: "올리기" }).click();
    await page.waitForURL(/importId=/);
    // 일부러 오타 이름으로 만들어 5단계에서 고친다
    await page.getByLabel("새 반 이름").fill(s.typoClassName);
    await page.getByRole("button", { name: "새 반 만들어 진행" }).click();
    await page.waitForURL(/importId=/);
    for (const student of ["점검학생04", "점검학생05"])
      await expect(
        page
          .getByRole("row", { name: student })
          .getByRole("cell", { name: "추가" }),
      ).toBeVisible();
    await timed(page, testInfo, "명단 반영", () =>
      page.getByRole("button", { name: "반영" }).click(),
    );
    await expect(page.getByText("반영했습니다.")).toBeVisible();

    const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
    const [created] = await sql<{ id: string }[]>`
      select id from app.classes where name = ${s.typoClassName}
    `;
    await sql.end();
    if (!created) throw new Error(`반이 만들어지지 않음: ${s.typoClassName}`);
    st.save({ classId: created.id });
  });

  test("QA-S01 [5/8] 본사: 반 이름의 오타를 고친다", async ({
    page,
  }, testInfo) => {
    const s = scenarioState("S01", testInfo).need("classId", "finalClassName");
    await loginAs(page, HQ, "/admin");
    await timed(page, testInfo, "반 이름 고치기", () =>
      page.goto(`/admin/classes/${s.classId}`),
    );
    await hydrated(page);
    await page.fill('input[name="name"]', s.finalClassName);
    // 명단 올리기로 막 만든 반은 학년이 비어 있다(NEW_CLASS_DEFAULTS). 저장에 필요하다
    await page.fill('input[name="grade"]', "중1");
    // 저장은 같은 주소로 돌아가(updateClassAction) URL이 안 바뀌어 waitForURL로는
    // 완료를 못 잡는다. 저장 요청(POST) 응답을 직접 기다린 뒤 다시 열어 본다
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          res.url().includes(`/admin/classes/${s.classId}`),
      ),
      timed(page, testInfo, "반 이름 저장", () =>
        page.getByRole("button", { name: "저장", exact: true }).click(),
      ),
    ]);
    await page.reload();
    await expect(page.locator('input[name="name"]')).toHaveValue(
      s.finalClassName,
    );
    // 목록에도 보이는지는 참고로만 본다 (soft): 다음 단계를 막지 않는다
    await timed(page, testInfo, "반 목록 화면", () =>
      page.goto("/admin/classes"),
    );
    await expect
      .soft(page.getByRole("cell", { name: s.finalClassName, exact: true }))
      .toBeVisible();
  });

  test("QA-S01 [6/8] 강사: 두 번째 파일(82-10 모양)을 고친 반에 올린다", async ({
    page,
  }, testInfo) => {
    const s = scenarioState("S01", testInfo).need(
      "teacherEmail",
      "finalClassName",
    );
    await loginAs(page, s.teacherEmail, "/t");
    await page.goto("/t/students/import");
    await hydrated(page);
    await page.setInputFiles(
      'input[name="file"]',
      fixture("roster-intl-phone.sample.xlsx"),
    );
    await page.getByRole("button", { name: "올리기" }).click();
    await page.waitForURL(/importId=/);
    await page.selectOption('select[name="classId"]', {
      label: s.finalClassName,
    });
    await page.getByRole("button", { name: "이 반으로 진행" }).click();
    await page.waitForURL(/importId=/);
    for (const [student, phone] of [
      ["점검학생06", "010-0000-0063"],
      ["점검학생07", "010-0000-0074"],
    ] as const)
      await expect(
        page
          .getByRole("row", { name: student })
          .getByRole("cell", { name: phone }),
      ).toBeVisible();
    await page.getByRole("button", { name: "반영" }).click();
    await expect(page.getByText("반영했습니다.")).toBeVisible();
  });

  test("QA-S01 [7/8] 강사: 세 번째 파일(가려진 번호, 머리글 2행)은 번호 열을 직접 짚는다", async ({
    page,
  }, testInfo) => {
    const s = scenarioState("S01", testInfo).need(
      "teacherEmail",
      "finalClassName",
    );
    await loginAs(page, s.teacherEmail, "/t");
    await page.goto("/t/students/import");
    await hydrated(page);
    await page.setInputFiles(
      'input[name="file"]',
      fixture("roster-masked-2row-header.sample.xlsx"),
    );
    await page.getByRole("button", { name: "올리기" }).click();
    await page.waitForURL(/importId=/);
    // 자동으로 못 찾아 '가려져 있습니다' 안내가 뜬다. 이름 열은 맞게 골라져 있고 번호 열은 사람이 짚는다
    // role="alert"인 <p>는 aria-label이 없어 접근성 이름이 비어 getByRole(name)으로는 못 찾는다
    await expect(page.getByText(/가려져/)).toBeVisible();
    await page.selectOption('select[name="phoneColumn-0"]', "1");
    await page.getByRole("button", { name: "확인" }).click();
    await page.waitForURL(/importId=/);
    await page.selectOption('select[name="classId"]', {
      label: s.finalClassName,
    });
    await page.getByRole("button", { name: "이 반으로 진행" }).click();
    await page.waitForURL(/importId=/);
    await expect(
      page
        .getByRole("row", { name: "점검학생08" })
        .getByRole("cell", { name: "확인 필요" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "반영" }).click();
    await expect(page.getByText("반영했습니다.")).toBeVisible();
  });

  test("QA-S01 [8/8] 강사: 첫 파일을 다시 올리면 모두 '그대로'다", async ({
    page,
  }, testInfo) => {
    const s = scenarioState("S01", testInfo).need(
      "teacherEmail",
      "finalClassName",
    );
    await loginAs(page, s.teacherEmail, "/t");
    await timed(page, testInfo, "같은 명단 다시 올리기", () =>
      page.goto("/t/students/import"),
    );
    await hydrated(page);
    await page.setInputFiles(
      'input[name="file"]',
      fixture("roster-numeric-phone.sample.xlsx"),
    );
    await page.getByRole("button", { name: "올리기" }).click();
    await page.waitForURL(/importId=/);
    await page.selectOption('select[name="classId"]', {
      label: s.finalClassName,
    });
    await page.getByRole("button", { name: "이 반으로 진행" }).click();
    await page.waitForURL(/importId=/);
    // QA-D03: 중복 추가 없음
    for (const student of ["점검학생04", "점검학생05"])
      await expect(
        page
          .getByRole("row", { name: student })
          .getByRole("cell", { name: "그대로" }),
      ).toBeVisible();
    await page.getByRole("button", { name: "반영" }).click();
    await expect(page.getByText("반영했습니다.")).toBeVisible();
  });
});
