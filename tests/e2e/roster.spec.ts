import { readFile } from "node:fs/promises";
import { config } from "dotenv";

config({ path: ".env.local" });

import postgres from "postgres";
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/login";
import { BRANCH_NAME, E2E_EMAILS } from "./helpers/seed";

const EXCEL_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// 명단 올리기는 e2e 지점의 반/학생 상태를 바꾸므로 이 파일의 테스트는 순서대로만 실행한다
test.describe.configure({ mode: "serial" });

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "OTP 토큰을 공유하는 테스트라 한 프로젝트에서만 실행",
  );
});

// 공용 계정은 global-setup이 만든다. 여기서는 이 파일이 만드는 반/학생 데이터만
// 지워서 "처음 올리면 추가"를 매번 성립시킨다. desktop에서만 실행하므로
// mobile 쪽 beforeAll은 아무것도 하지 않는다 (동시 실행 중인 desktop 데이터를 건드리지 않기 위해).
test.beforeAll(async ({}, testInfo) => {
  if (testInfo.project.name !== "desktop") return;

  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  await sql`
    delete from app.roster_imports
    where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
  `;
  await sql`
    delete from app.enrollments
    where class_id in (
      select id from app.classes
      where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
    )
  `;
  await sql`
    delete from app.guardians
    where student_id in (
      select id from app.students
      where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
    )
  `;
  await sql`
    delete from app.students
    where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
  `;
  await sql`
    delete from app.staff_class_assignments
    where class_id in (
      select id from app.classes
      where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
    )
  `;
  await sql`
    delete from app.classes
    where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
  `;
  await sql.end();
});

test("과정 현황을 올리면 반이 추가되고, 같은 파일을 다시 올리면 그대로다", async ({
  page,
}) => {
  await loginAs(page, E2E_EMAILS.branchManager);
  const buffer = await readFile(
    "fixtures/classday/classday-courses.sample.xlsx",
  );

  await page.goto("/admin/roster-import?tab=courses");
  await page.setInputFiles('input[name="file"]', {
    name: "과정현황.xlsx",
    mimeType: EXCEL_MIME,
    buffer,
  });
  await page.getByRole("button", { name: "올리기" }).click();
  await expect(page.getByRole("link", { name: "추가 4" })).toBeVisible();
  await page.getByRole("button", { name: "반영" }).click();
  await expect(page.getByText("반영했습니다.")).toBeVisible();

  await page.goto("/admin/roster-import?tab=courses");
  await page.setInputFiles('input[name="file"]', {
    name: "과정현황.xlsx",
    mimeType: EXCEL_MIME,
    buffer,
  });
  await page.getByRole("button", { name: "올리기" }).click();
  await expect(page.getByRole("link", { name: "그대로 4" })).toBeVisible();
  await expect(page.getByRole("link", { name: "추가 0" })).toBeVisible();
  await page.getByRole("button", { name: "취소" }).click();
});

test("학생명부를 올리면 학생이 추가되고, 같은 파일을 다시 올려도 중복되지 않는다", async ({
  page,
}) => {
  await loginAs(page, E2E_EMAILS.branchManager);
  const buffer = await readFile(
    "fixtures/classday/classday-roster-sat-10_00-13_00.sample.xlsx",
  );

  await page.goto("/admin/roster-import?tab=roster");
  await page.setInputFiles('input[name="file"]', {
    name: "토요일10_0013_00_학생명부.xlsx",
    mimeType: EXCEL_MIME,
    buffer,
  });
  await page.getByRole("button", { name: "올리기" }).click();
  await expect(page.getByRole("link", { name: "추가 8" })).toBeVisible();
  await page.getByRole("button", { name: "반영" }).click();
  await expect(page.getByText("반영했습니다.")).toBeVisible();

  await page.goto("/admin/roster-import?tab=roster");
  await page.setInputFiles('input[name="file"]', {
    name: "토요일10_0013_00_학생명부.xlsx",
    mimeType: EXCEL_MIME,
    buffer,
  });
  await page.getByRole("button", { name: "올리기" }).click();
  await expect(page.getByRole("link", { name: "추가 0" })).toBeVisible();
  await page.getByRole("button", { name: "취소" }).click();
});

test("강사가 학생 주소로 들어가면 404를 본다", async ({ page }) => {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const [student] = await sql<{ id: string }[]>`
    select id from app.students
    where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
    limit 1
  `;
  await sql.end();
  expect(student).toBeDefined();

  await loginAs(page, E2E_EMAILS.teacher);
  await page.goto(`/admin/students/${student!.id}`);
  await expect(page.getByText("페이지를 찾을 수 없습니다")).toBeVisible();
});
