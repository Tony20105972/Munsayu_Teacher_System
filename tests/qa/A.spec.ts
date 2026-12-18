import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { qaEnv } from "../../scripts/qa/env.mjs";
import { loginAsQa } from "./helpers/login";

// QA-A01 확인: 본사가 지점을 만들고 지점장과 강사를 초대한다. 같은 이름 지점은
// 오류 문구로 막힌다. 매번 다른 이름을 써서 반복 실행에도 안전하고, 끝나면
// 만든 지점/직원을 직접 지운다 (qa:seed는 "점검 지점"만 되돌리기 때문).
//
// BUG-004: 지점 만들기가 오류도 없이 조용히 아무 일도 안 한다 (docs/qa/bugs.md).
// 아래는 재현 테스트라 지금은 실패가 정상이다. 고치면 이 주석과 함께 다시 확인한다.
test("QA-A01 본사가 지점을 만들고 지점장과 강사를 초대한다. 같은 이름 지점은 오류 문구로 막힌다", async ({
  page,
}) => {
  const suffix = randomUUID().slice(0, 8);
  const branchName = `QA자동점검지점-${suffix}`;
  const managerEmail = `qa-auto-manager-${suffix}@cosmo.test`;
  const teacherEmail = `qa-auto-teacher-${suffix}@cosmo.test`;

  const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
  try {
    await loginAsQa(page, "qa-hq@cosmo.test");

    // 지점 만들기
    await page.goto(new URL("/admin/branches", qaEnv.baseUrl).toString());
    await page.waitForTimeout(1000); // 서버 액션이 붙는 수화(hydration)를 기다린다
    await page.fill('input[name="name"]', branchName);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin\/branches$/);
    await expect(
      page.getByRole("cell", { name: branchName, exact: true }),
    ).toBeVisible();

    // 같은 이름으로 다시 만들면 오류 문구로 막힌다
    await page.fill('input[name="name"]', branchName);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin\/branches\?error=/);
    const alertText = await page.getByRole("alert").textContent();
    expect(alertText).toBeTruthy();
    expect(alertText).not.toMatch(
      /constraint|duplicate key|syntax error|SQLSTATE/i,
    );

    // 지점장 초대
    await page.goto(new URL("/admin/staff", qaEnv.baseUrl).toString());
    await page.waitForTimeout(1000);
    await page.fill(
      'form[action*="staff"] input[name="name"]',
      "QA자동 지점장",
    );
    await page.fill('input[name="email"]', managerEmail);
    await page.selectOption('select[name="role"]', "branch_manager");
    await page.selectOption('select[name="branchId"]', { label: branchName });
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin\/staff$/);
    await expect(
      page.getByRole("cell", { name: managerEmail, exact: true }),
    ).toBeVisible();

    // 강사 초대 (같은 지점)
    await page.fill('input[name="name"]', "QA자동 강사");
    await page.fill('input[name="email"]', teacherEmail);
    await page.selectOption('select[name="role"]', "teacher");
    await page.selectOption('select[name="branchId"]', { label: branchName });
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin\/staff$/);
    await expect(
      page.getByRole("cell", { name: teacherEmail, exact: true }),
    ).toBeVisible();
  } finally {
    await sql`delete from app.staff where email in (${managerEmail}, ${teacherEmail})`;
    await sql`delete from app.branches where name = ${branchName}`;
    await sql.end();
  }
});
