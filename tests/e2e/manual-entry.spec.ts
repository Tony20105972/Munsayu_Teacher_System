import { config } from "dotenv";

config({ path: ".env.local" });

import postgres from "postgres";
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/login";
import { E2E_EMAILS } from "./helpers/seed";

// 반이 없는 새 강사: 반이 필요한 화면은 404 대신 안내를 보고, 엑셀 없이 반과 학생을 직접 넣는다
test.describe.configure({ mode: "serial" });

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "OTP 토큰을 공유하는 테스트라 한 프로젝트에서만 실행",
  );
});

// 다시 돌려도 "반 없음"에서 시작하도록 이 강사가 맡은 반을 지운다 (딸린 학생 수강은 cascade)
test.beforeAll(async () => {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  await sql`
    delete from app.classes where id in (
      select a.class_id from app.staff_class_assignments a
      join app.staff s on s.id = a.staff_id
      where s.email = ${E2E_EMAILS.newTeacher}
    )`;
  await sql.end();
});

test("반이 없는 강사는 404 대신 안내를 보고, 반과 학생을 직접 넣는다", async ({
  page,
}) => {
  await loginAs(page, E2E_EMAILS.newTeacher);

  for (const path of [
    "/t/record",
    "/t/photos",
    "/t/review",
    "/t/send",
    "/t/homework",
  ]) {
    await page.goto(path);
    await expect(page.getByText("담당 반이 아직 없습니다")).toBeVisible();
  }

  await page.getByRole("link", { name: "반 만들고 학생 넣기" }).click();
  await page.getByLabel("반 이름").fill("e2e 직접 만든 반");
  await page.getByLabel("학년").fill("중2");
  await page.getByLabel("수업 요일").selectOption("3");
  await page.getByRole("button", { name: "반 만들기", exact: true }).click();
  await expect(page.getByText("반을 만들었습니다")).toBeVisible();

  await page.getByText("직접 넣기 (엑셀 없이)").click();
  await page.getByLabel("학생 이름").fill("이가나");
  await page.getByLabel("보호자 휴대폰 (선택)").fill("010-0000-0091");
  await page.getByRole("button", { name: "e2e 직접 만든 반에 넣기" }).click();
  await expect(page.getByText("학생을 넣었습니다")).toBeVisible();
  await expect(
    page.getByRole("cell", { name: /이가나/ }).first(),
  ).toBeVisible();

  await page.goto("/t/record");
  await expect(page.getByText("담당 반이 아직 없습니다")).toHaveCount(0);
});
