import { config } from "dotenv";

config({ path: ".env.local" });

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { expect, test } from "@playwright/test";
import {
  branches,
  classWeeks,
  classes,
  enrollments,
  lessonRecords,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import { loginAs } from "./helpers/login";

const BRANCH_NAME = "e2e 피드백 지점";
const TEACHER_EMAIL = "e2e-feedback-teacher@cosmo.test";
const WEEK_DATE = "2026-01-10";

const STRENGTH_PHRASE = "자기 생각을 책 속 장면과 연결해 근거로 들었습니다.";
const IMPROVE_PHRASE = "말하기 전에 책 속 근거를 한 가지 먼저 찾아 봅시다.";
const COMMENT_TEXT =
  "오늘 발표 전에 먼저 숨을 고르고 차분하게 말하는 모습을 보였습니다. 다음 주에도 같은 방식으로 연습해 보면 좋겠습니다.";

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name !== "mobile",
    "390px 화면 확인이라 mobile 프로젝트에서만 실행",
  );
});

test("주간 피드백: 문장 모음으로 채우고 고쳐서 승인하면 상태가 승인됨으로 바뀐다", async ({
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
      name: "e2e 피드백 강사",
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
      name: "e2e 피드백반",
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
    .values([
      {
        branchId,
        name: "e2e피드백학생",
        givenName: "학생",
        grade: "초5",
      },
      {
        branchId,
        name: "e2e피드백결석학생",
        givenName: "결석",
        grade: "초5",
      },
    ])
    .returning({ id: students.id });
  const [presentStudent, absentStudent] = insertedStudents;

  await db.insert(enrollments).values(
    insertedStudents.map((s) => ({
      studentId: s.id,
      classId: cls!.id,
      startDate: "2020-01-01",
    })),
  );

  const [week] = await db
    .insert(classWeeks)
    .values({ classId: cls!.id, date: WEEK_DATE })
    .returning({ id: classWeeks.id });
  const weekId = week!.id;

  await db.insert(lessonRecords).values([
    {
      classWeekId: weekId,
      studentId: presentStudent!.id,
      attendance: "present",
      memo: "토의 시간에 근거를 들어 자기 생각을 말함",
    },
    {
      classWeekId: weekId,
      studentId: absentStudent!.id,
      attendance: "absent",
    },
  ]);

  await loginAs(page, TEACHER_EMAIL);
  // student를 쿼리로 고정: 승인 뒤 router.refresh()에도 다음 학생으로 자동 전환되지 않게
  await page.goto(`/t/review/${weekId}?student=${presentStudent!.id}`);

  await expect(page.getByText("결석 (제외)")).toBeVisible();

  const phraseSelects = page
    .getByRole("combobox")
    .filter({ hasText: "문장 모음에서 고르기" });
  const textInputs = page.locator('input[type="text"]');

  await phraseSelects.nth(0).selectOption(STRENGTH_PHRASE);
  await expect(textInputs.nth(0)).toHaveValue(STRENGTH_PHRASE);

  await phraseSelects.nth(1).selectOption(IMPROVE_PHRASE);
  await expect(textInputs.nth(1)).toHaveValue(IMPROVE_PHRASE);

  // 고치기: 문장 모음에서 고른 뒤 선생님 코멘트를 직접 써서 다듬는다
  await page.getByRole("textbox").last().fill(COMMENT_TEXT);

  await expect(page.getByText("모든 내용 저장됨")).toBeVisible();
  await expect(page.getByText("검사를 모두 통과했습니다")).toBeVisible();

  await page.getByRole("button", { name: "승인", exact: true }).click();

  await expect(page.getByRole("button", { name: "승인 취소" })).toBeVisible();
  await expect(page.getByText("승인됨").first()).toBeVisible();

  // 결석 학생을 고르면 작성 화면 대신 안내 카드가 보이고, 승인 버튼은 없다
  await page.getByText("e2e피드백결석학생").click();
  await expect(
    page.getByText("결석한 주입니다. 이번 주 리포트를 보내지 않습니다."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "승인", exact: true }),
  ).toHaveCount(0);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);

  await sql.end();
});
