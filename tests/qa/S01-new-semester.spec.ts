import { randomUUID } from "node:crypto";
import path from "node:path";
import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { qaEnv } from "../../scripts/qa/env.mjs";
import { loginAsQa } from "./helpers/login";
import { timed } from "./helpers/measure";
import { uniq } from "./helpers/rehearsal";

const FIXTURES_DIR = path.join(process.cwd(), "fixtures", "qa");

function fixture(name: string) {
  return path.join(FIXTURES_DIR, name);
}

// QA-S01 새 학기 시작. 덮음: A01~A03, D01~D03, B07, E05.
// 본사가 지점을 만들고 지점장과 강사를 초대 → 강사가 메일 링크로 로그인 →
// 모양이 다른 가짜 명단 파일 3개(번호가 숫자 칸, 82-10 형식, 가려진 번호+머리글
// 2행)를 올려 반을 만들고 이름을 고침 → 같은 파일을 다시 올리면 모두 '그대로'다.
//
// 지점/계정/반 이름은 매번 달라(uniq) 다시 시드하지 않고 몇 번이든 돌릴 수 있다.
// 남은 데이터는 지우지 않는다 (Phase 끝 DB 비우기에서 한 번에 정리, 설계 문서 3절).
// @mobile 태그로 390px에서도 한 번 돈다 (S05 측정).
test("QA-S01 새 학기 시작: 지점을 만들고 명단을 올려 반을 만들고 이름을 고친다 @mobile", async ({
  page,
}, testInfo) => {
  const id = randomUUID().slice(0, 8);
  const branchName = uniq(`QA새학기지점-${id}`);
  const managerEmail = `qa-auto-s01-manager-${id}@cosmo.test`;
  const teacherEmail = `qa-auto-s01-teacher-${id}@cosmo.test`;
  const typoClassName = uniq(`QA새학기반-오타-${id}`);
  const finalClassName = uniq(`QA새학기반-${id}`);

  // 1. 본사: 지점을 만들고 지점장, 강사를 초대한다 (QA-A01)
  await loginAsQa(page, "qa-hq@cosmo.test");
  await timed(page, testInfo, "지점 추가 화면", () =>
    page.goto(new URL("/admin/branches", qaEnv.baseUrl).toString()),
  );
  await page.waitForTimeout(1000); // 서버 액션 수화를 기다린다 (BUG-004였던 현상)
  await page.fill('input[name="name"]', branchName);
  await page.getByRole("button", { name: "추가" }).click();
  await page.waitForURL(/\/admin\/branches$/);
  await expect(
    page.getByRole("cell", { name: branchName, exact: true }),
  ).toBeVisible();

  await timed(page, testInfo, "직원 초대 화면", () =>
    page.goto(new URL("/admin/staff", qaEnv.baseUrl).toString()),
  );
  await page.waitForTimeout(1000);
  await page.fill('input[name="name"]', "QA자동 지점장");
  await page.fill('input[name="email"]', managerEmail);
  await page.selectOption('select[name="role"]', "branch_manager");
  await page.selectOption('select[name="branchId"]', { label: branchName });
  await page.getByRole("button", { name: "초대" }).click();
  await page.waitForURL(/\/admin\/staff$/);
  await expect(
    page.getByRole("cell", { name: managerEmail, exact: true }),
  ).toBeVisible();

  await page.fill('input[name="name"]', "QA자동 강사");
  await page.fill('input[name="email"]', teacherEmail);
  await page.selectOption('select[name="role"]', "teacher");
  await page.selectOption('select[name="branchId"]', { label: branchName });
  await page.getByRole("button", { name: "초대" }).click();
  await page.waitForURL(/\/admin\/staff$/);
  await expect(
    page.getByRole("cell", { name: teacherEmail, exact: true }),
  ).toBeVisible();

  // 2. 강사: 메일함 없이 메일 링크로 로그인한다 (QA-B07의 반대: 등록된 메일)
  await loginAsQa(page, teacherEmail);
  await expect(page).toHaveURL(/\/t$/);

  // 3. 첫 파일(번호가 숫자 칸): 새 반을 만든다. 일부러 오타 이름으로 만들어 뒤에서 고친다
  await timed(page, testInfo, "명단 올리기", () =>
    page.goto(new URL("/t/students/import", qaEnv.baseUrl).toString()),
  );
  await page.waitForTimeout(1000);
  await page.setInputFiles(
    'input[name="file"]',
    fixture("roster-numeric-phone.sample.xlsx"),
  );
  await page.getByRole("button", { name: "올리기" }).click();
  await page.waitForURL(/importId=/);
  await page.getByLabel("새 반 이름").fill(typoClassName);
  await page.getByRole("button", { name: "새 반 만들어 진행" }).click();
  await page.waitForURL(/importId=/);
  await expect(
    page.getByRole("row", { name: "점검학생04" }).getByRole("cell", {
      name: "추가",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: "점검학생05" }).getByRole("cell", {
      name: "추가",
    }),
  ).toBeVisible();
  await timed(page, testInfo, "명단 반영", () =>
    page.getByRole("button", { name: "반영" }).click(),
  );
  await expect(page.getByText("반영했습니다.")).toBeVisible();

  // 4. 본사: 방금 만든 반 이름의 오타를 고친다
  const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
  const [created] = await sql<{ id: string }[]>`
    select id from app.classes where name = ${typoClassName}
  `;
  await sql.end();
  if (!created) throw new Error(`반을 못 찾았습니다: ${typoClassName}`);
  const classId = created.id;

  await loginAsQa(page, "qa-hq@cosmo.test");
  await timed(page, testInfo, "반 이름 고치기", () =>
    page.goto(new URL(`/admin/classes/${classId}`, qaEnv.baseUrl).toString()),
  );
  await page.waitForTimeout(1000);
  await page.fill('input[name="name"]', finalClassName);
  // 명단 올리기로 막 만든 반은 학년이 비어 있다(NEW_CLASS_DEFAULTS). 저장에 필요하다
  await page.fill('input[name="grade"]', "중1");
  await timed(page, testInfo, "반 이름 저장", () =>
    page.getByRole("button", { name: "저장", exact: true }).click(),
  );
  // 저장은 목록이 아니라 같은 수정 화면으로 돌아간다 (updateClassAction)
  await page.waitForURL(new RegExp(`/admin/classes/${classId}$`));
  await timed(page, testInfo, "반 목록 화면", () =>
    page.goto(new URL("/admin/classes", qaEnv.baseUrl).toString()),
  );
  await expect(
    page.getByRole("cell", { name: finalClassName, exact: true }),
  ).toBeVisible();

  // 5. 강사: 두 번째 파일(82-10 국가 코드 모양)을 고친 반에 올린다
  await loginAsQa(page, teacherEmail);
  await page.goto(new URL("/t/students/import", qaEnv.baseUrl).toString());
  await page.waitForTimeout(1000);
  await page.setInputFiles(
    'input[name="file"]',
    fixture("roster-intl-phone.sample.xlsx"),
  );
  await page.getByRole("button", { name: "올리기" }).click();
  await page.waitForURL(/importId=/);
  await page.selectOption('select[name="classId"]', { label: finalClassName });
  await page.getByRole("button", { name: "이 반으로 진행" }).click();
  await page.waitForURL(/importId=/);
  await expect(
    page.getByRole("row", { name: "점검학생06" }).getByRole("cell", {
      name: "010-0000-0063",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: "점검학생07" }).getByRole("cell", {
      name: "010-0000-0074",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "반영" }).click();
  await expect(page.getByText("반영했습니다.")).toBeVisible();

  // 6. 강사: 세 번째 파일(보호자 번호가 가려지고 머리글이 2행)을 올린다. 자동으로
  // 못 찾아 '가려져 있습니다' 안내가 뜬다. 이름 열은 자동으로 맞게 골라져 있고,
  // 전화번호 열은 가려진 열을 사람이 직접 짚어 줘야 한다
  await page.goto(new URL("/t/students/import", qaEnv.baseUrl).toString());
  await page.waitForTimeout(1000);
  await page.setInputFiles(
    'input[name="file"]',
    fixture("roster-masked-2row-header.sample.xlsx"),
  );
  await page.getByRole("button", { name: "올리기" }).click();
  await page.waitForURL(/importId=/);
  await expect(page.getByRole("alert", { name: /가려져/ })).toBeVisible();
  await page.selectOption('select[name="phoneColumn-0"]', "1");
  await page.getByRole("button", { name: "확인" }).click();
  await page.waitForURL(/importId=/);
  await page.selectOption('select[name="classId"]', { label: finalClassName });
  await page.getByRole("button", { name: "이 반으로 진행" }).click();
  await page.waitForURL(/importId=/);
  await expect(
    page.getByRole("row", { name: "점검학생08" }).getByRole("cell", {
      name: "확인 필요",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "반영" }).click();
  await expect(page.getByText("반영했습니다.")).toBeVisible();

  // 7. 강사: 첫 파일을 그대로 다시 올리면(QA-D03) 두 행 모두 '그대로'다 (중복 추가 없음)
  await timed(page, testInfo, "같은 명단 다시 올리기", () =>
    page.goto(new URL("/t/students/import", qaEnv.baseUrl).toString()),
  );
  await page.waitForTimeout(1000);
  await page.setInputFiles(
    'input[name="file"]',
    fixture("roster-numeric-phone.sample.xlsx"),
  );
  await page.getByRole("button", { name: "올리기" }).click();
  await page.waitForURL(/importId=/);
  await page.selectOption('select[name="classId"]', { label: finalClassName });
  await page.getByRole("button", { name: "이 반으로 진행" }).click();
  await page.waitForURL(/importId=/);
  await expect(
    page.getByRole("row", { name: "점검학생04" }).getByRole("cell", {
      name: "그대로",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: "점검학생05" }).getByRole("cell", {
      name: "그대로",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "반영" }).click();
  await expect(page.getByText("반영했습니다.")).toBeVisible();
});
