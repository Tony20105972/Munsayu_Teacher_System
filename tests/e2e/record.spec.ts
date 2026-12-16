import { config } from "dotenv";

config({ path: ".env.local" });

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { expect, test } from "@playwright/test";
import {
  branches,
  classes,
  enrollments,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import { loginAs } from "./helpers/login";

const BRANCH_NAME = "e2e 수업기록 지점";
const TEACHER_EMAIL = "e2e-record-teacher@cosmo.test";
const STUDENT_COUNT = 6;

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name !== "mobile",
    "390px 화면 기록 테스트라 mobile 프로젝트에서만 실행",
  );
});

test("수업 기록: 390px에서 6명 출결을 입력하면 새로고침 후에도 남고 가로 스크롤이 없다", async ({
  page,
}) => {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const db = drizzle(sql);

  const [branch] = await db
    .insert(branches)
    .values({ name: BRANCH_NAME })
    .onConflictDoUpdate({ target: branches.name, set: { name: BRANCH_NAME } })
    .returning({ id: branches.id });
  const branchId = branch!.id;

  const [teacher] = await db
    .insert(staff)
    .values({
      email: TEACHER_EMAIL,
      name: "e2e 기록 강사",
      role: "teacher",
      branchId,
    })
    .onConflictDoUpdate({
      target: staff.email,
      set: { branchId, active: true },
    })
    .returning({ id: staff.id });

  const [cls] = await db
    .insert(classes)
    .values({
      branchId,
      name: "e2e 기록반",
      grade: "초5",
      weekday: 6,
      track: "논리반",
    })
    .returning({ id: classes.id });

  await db
    .insert(staffClassAssignments)
    .values({ staffId: teacher!.id, classId: cls!.id })
    .onConflictDoNothing();

  const insertedStudents = await db
    .insert(students)
    .values(
      Array.from({ length: STUDENT_COUNT }, (_, i) => ({
        branchId,
        name: `e2e학생${i}`,
        givenName: `학생${i}`,
        grade: "초5",
      })),
    )
    .returning({ id: students.id });

  await db.insert(enrollments).values(
    insertedStudents.map((s) => ({
      studentId: s.id,
      classId: cls!.id,
      startDate: "2020-01-01",
    })),
  );

  await loginAs(page, TEACHER_EMAIL);
  await page.goto("/t/record");
  await expect(page).toHaveURL(/\/t\/record\/.+/);

  const absentButtons = page.getByRole("button", { name: "결석" });
  await expect(absentButtons).toHaveCount(STUDENT_COUNT);
  for (let i = 0; i < STUDENT_COUNT; i++) {
    await absentButtons.nth(i).click();
  }
  await expect(page.getByText("모든 내용 저장됨")).toBeVisible();
  await expect(page.getByText("입력됨")).toHaveCount(STUDENT_COUNT);

  await page.reload();
  await expect(page.getByText("입력됨")).toHaveCount(STUDENT_COUNT);
  await expect(
    page.getByText(
      "결석한 주는 리포트를 보내지 않고, 월간 집계에서 기록 없는 주로 처리됩니다.",
    ),
  ).toHaveCount(STUDENT_COUNT);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);

  await sql.end();
});
