import { readFile } from "node:fs/promises";
import { config } from "dotenv";

config({ path: ".env.local" });

import postgres from "postgres";
import * as XLSX from "xlsx";
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/login";
import { BRANCH_NAME, E2E_EMAILS } from "./helpers/seed";

const EXCEL_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function xlsxBuffer(rows: (string | number)[][]): Buffer {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}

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
    delete from app.assignment_status
    where assignment_id in (
      select id from app.assignments
      where class_id in (
        select id from app.classes
        where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
      )
    )
  `;
  await sql`
    delete from app.assignments
    where class_id in (
      select id from app.classes
      where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
    )
  `;
  await sql`
    delete from app.assessment_results
    where assessment_id in (
      select id from app.assessments
      where class_week_id in (
        select id from app.class_weeks
        where class_id in (
          select id from app.classes
          where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
        )
      )
    )
  `;
  await sql`
    delete from app.assessments
    where class_week_id in (
      select id from app.class_weeks
      where class_id in (
        select id from app.classes
        where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
      )
    )
  `;
  await sql`
    delete from app.lesson_records
    where class_week_id in (
      select id from app.class_weeks
      where class_id in (
        select id from app.classes
        where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
      )
    )
  `;
  await sql`
    delete from app.class_weeks
    where class_id in (
      select id from app.classes
      where branch_id = (select id from app.branches where name = ${BRANCH_NAME})
    )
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

test("명단 파일을 올리면 새 반을 만들며 학생이 추가되고, 같은 파일을 다시 올리면 그대로다", async ({
  page,
}) => {
  await loginAs(page, E2E_EMAILS.branchManager);
  const buffer = await readFile("fixtures/roster/title-row.sample.xlsx");

  await page.goto("/admin/roster-import");
  await page.setInputFiles('input[name="file"]', {
    name: "명단.xlsx",
    mimeType: EXCEL_MIME,
    buffer,
  });
  await page.getByRole("button", { name: "올리기" }).click();
  await page.getByLabel("새 반 이름").fill("예비6 논리반");
  await page.getByRole("button", { name: "새 반 만들어 진행" }).click();
  await expect(page.getByRole("link", { name: "추가 3" })).toBeVisible();
  await page.getByRole("button", { name: "반영" }).click();
  await expect(page.getByText("반영했습니다.")).toBeVisible();

  await page.goto("/admin/roster-import");
  await page.setInputFiles('input[name="file"]', {
    name: "명단.xlsx",
    mimeType: EXCEL_MIME,
    buffer,
  });
  await page.getByRole("button", { name: "올리기" }).click();
  await page.getByLabel("기존 반").selectOption({ label: "예비6 논리반" });
  await page.getByRole("button", { name: "이 반으로 진행" }).click();
  await expect(page.getByRole("link", { name: "그대로 3" })).toBeVisible();
  await expect(page.getByRole("link", { name: "추가 0" })).toBeVisible();
  await page.getByRole("button", { name: "취소" }).click();
});

test("이름 열이 모호하면 사람이 고른 뒤 반 선택으로 이어진다", async ({
  page,
}) => {
  await loginAs(page, E2E_EMAILS.branchManager);
  const buffer = xlsxBuffer([
    ["학생", "성명", "전화번호"],
    ["최모호", "최모호", "010-0000-0091"],
  ]);

  await page.goto("/admin/roster-import");
  await page.setInputFiles('input[name="file"]', {
    name: "모호.xlsx",
    mimeType: EXCEL_MIME,
    buffer,
  });
  await page.getByRole("button", { name: "올리기" }).click();
  await expect(
    page.getByText("이름/전화번호 열을 자동으로 정하지 못했습니다."),
  ).toBeVisible();
  await page.getByRole("button", { name: "확인" }).click();
  await expect(page.getByText("어느 반에 넣을지")).toBeVisible();
  // 반영하지 않고 취소해 다음 테스트의 반/학생 수에 영향을 주지 않는다
  await page.getByRole("button", { name: "취소" }).click();
});

test("강사가 자기 명단을 올려 새 반을 만들면 그 학생만 담당 화면에 보인다", async ({
  page,
}) => {
  await loginAs(page, E2E_EMAILS.teacher);
  const buffer = await readFile("fixtures/roster/header-row3.sample.xlsx");

  await page.goto("/t/students/import");
  await page.setInputFiles('input[name="file"]', {
    name: "명단.xlsx",
    mimeType: EXCEL_MIME,
    buffer,
  });
  await page.getByRole("button", { name: "올리기" }).click();
  await page.getByLabel("새 반 이름").fill("강사 자율반");
  await page.getByRole("button", { name: "새 반 만들어 진행" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByRole("button", { name: "반영" }).click();
  await expect(page.getByText("반영했습니다.")).toBeVisible();

  await page.goto("/t/students");
  await expect(page.locator("tbody tr")).toHaveCount(2);

  // 역할상(admin 전용 라우트) 들어갈 수 없는 것이지, 반 범위(scope) 자체를
  // 증명하는 건 아니다 — 반 범위는 src/server/auth/scope.test.ts와
  // src/server/roster/import/apply.test.ts·preview.test.ts의 "blocked" 단위 테스트가 본다
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const [otherStudent] = await sql<{ id: string }[]>`
    select s.id from app.students s
    join app.enrollments e on e.student_id = s.id and e.end_date is null
    join app.classes c on c.id = e.class_id
    where s.branch_id = (select id from app.branches where name = ${BRANCH_NAME})
      and c.name = '예비6 논리반'
    limit 1
  `;
  await sql.end();
  expect(otherStudent).toBeDefined();

  await page.goto(`/admin/students/${otherStudent!.id}`);
  await expect(page.getByText("페이지를 찾을 수 없습니다")).toBeVisible();
});
