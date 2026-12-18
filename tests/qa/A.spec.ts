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

// QA-A13 확인: 주간 피드백(/t/review)과 내보내기(/t/send) 화면에서 주차를 바꾸면
// 같은 화면 안에서 주차만 옮겨야 한다 (BUG-005: ClassWeekBar가 /t/record만 읽어
// 항상 /t/record로 튕겼음). 점검 강사1(qa-teacher@cosmo.test)의 반에 주차 두 개를
// 직접 만들어 전환을 확인하고, 끝나면 만든 주차를 지운다.
test("QA-A13 주간 피드백, 내보내기 화면에서 주차를 바꿔도 같은 화면에 머문다", async ({
  page,
}) => {
  const WEEK1_DATE = "1999-02-03";
  const WEEK2_DATE = "1999-02-10";

  // /t/review 방문이 그 주차에 없던 단어 평가(assessments)를 자동으로 만들어 둔다
  // (src/server/lessons/queries.ts ensureVocabAssessment). class_weeks를 지우려면
  // 거기 딸린 행부터 지워야 한다 (scripts/qa/seed.ts 되돌리기와 같은 순서).
  async function deleteWeeksCascade(sql: postgres.Sql, weekIds: string[]) {
    if (!weekIds.length) return;
    await sql`delete from app.assessment_results where assessment_id in (select id from app.assessments where class_week_id = any(${weekIds}))`;
    await sql`delete from app.assessments where class_week_id = any(${weekIds})`;
    await sql`delete from app.feedback_drafts where lesson_record_id in (select id from app.lesson_records where class_week_id = any(${weekIds}))`;
    await sql`delete from app.lesson_records where class_week_id = any(${weekIds})`;
    await sql`delete from app.class_weeks where id = any(${weekIds})`;
  }

  const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
  let week1Id: string | undefined;
  let week2Id: string | undefined;
  try {
    const [cls] = await sql`
      select c.id from app.classes c
      join app.branches b on b.id = c.branch_id
      where b.name = '점검 지점' and c.name = '점검반1 독해반'
    `;
    if (!cls)
      throw new Error("점검반1을 못 찾았습니다. pnpm qa:seed를 먼저 돌리세요.");

    const stale = await sql`
      select id from app.class_weeks where class_id = ${cls.id} and date in (${WEEK1_DATE}, ${WEEK2_DATE})
    `;
    await deleteWeeksCascade(
      sql,
      stale.map((r) => r.id),
    );
    const [week1] = await sql`
      insert into app.class_weeks (class_id, date) values (${cls.id}, ${WEEK1_DATE}) returning id
    `;
    const [week2] = await sql`
      insert into app.class_weeks (class_id, date) values (${cls.id}, ${WEEK2_DATE}) returning id
    `;
    week1Id = week1!.id;
    week2Id = week2!.id;

    await loginAsQa(page, "qa-teacher@cosmo.test");

    // 주간 피드백 화면: 주차를 바꾸면 /t/review에 머문다 (전에는 /t/record로 튕겼다)
    await page.goto(new URL(`/t/review/${week1Id}`, qaEnv.baseUrl).toString());
    await page.selectOption('select[aria-label="주차 선택"]', WEEK2_DATE);
    await page.waitForURL(`**/t/review/${week2Id}`);
    expect(page.url()).not.toContain("/t/record");

    // 내보내기 화면도 같다
    await page.goto(new URL(`/t/send/${week1Id}`, qaEnv.baseUrl).toString());
    await page.selectOption('select[aria-label="주차 선택"]', WEEK2_DATE);
    await page.waitForURL(`**/t/send/${week2Id}`);
    expect(page.url()).not.toContain("/t/record");
  } finally {
    await deleteWeeksCascade(
      sql,
      [week1Id, week2Id].filter((id): id is string => !!id),
    );
    await sql.end();
  }
});
