import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { eq, and } from "drizzle-orm";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import ExcelJS from "exceljs";
import { branches, classWeeks, classes } from "../../src/server/db/schema";
import { qaEnv } from "../../scripts/qa/env.mjs";
import { loginAsQa } from "./helpers/login";
import { config } from "../../src/server/config";

function columnNumber(letter: string): number {
  let n = 0;
  for (const ch of letter) {
    n = n * 26 + (ch.charCodeAt(0) - "A".charCodeAt(0) + 1);
  }
  return n;
}

// QA-E03 확인: 함수 실행 지역이 저장소 설정 파일에 도쿄(hnd1)로 고정돼 있는지는
// 배포 없이도 확인할 수 있다 (BUG-002: 고정하는 설정 파일 자체가 없었음)
test("vercel.json이 함수 실행 지역을 hnd1(도쿄)로 고정한다", () => {
  const raw = readFileSync(path.resolve(process.cwd(), "vercel.json"), "utf8");
  const config = JSON.parse(raw);
  expect(config.regions).toEqual(["hnd1"]);
});

// QA-E02 확인: 실행 중에 읽는 엑셀 양식 파일이 배포 묶음에 들어 있는지는, 실제로
// 미리보기에서 클래스데이 엑셀을 내려받아 본다. seed.ts가 만든 결석 기록 주차(점검반2)를 쓴다.
test("클래스데이 주간 엑셀을 미리보기에서 내려받으면 성공한다", async ({
  page,
}) => {
  const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
  const db = drizzle(sql);
  let weekId: string;
  try {
    const [row] = await db
      .select({ id: classWeeks.id })
      .from(classWeeks)
      .innerJoin(classes, eq(classes.id, classWeeks.classId))
      .innerJoin(branches, eq(branches.id, classes.branchId))
      .where(
        and(eq(branches.name, "점검 지점"), eq(classes.name, "점검반2 논리반")),
      )
      .limit(1);
    if (!row)
      throw new Error(
        "점검반2의 주차가 없습니다. pnpm qa:seed를 먼저 돌리세요.",
      );
    weekId = row.id;
  } finally {
    await sql.end();
  }

  await loginAsQa(page, "qa-teacher2@cosmo.test");

  const url = new URL(`/t/send/${weekId}/export`, qaEnv.baseUrl);
  const response = await page.request.get(url.toString());

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("spreadsheetml.sheet");
  const body = await response.body();
  expect(body.byteLength).toBeGreaterThan(1000);
});

// QA-E04 확인: 학부모 링크 주소가 REPORT_BASE_URL을 따르고 localhost나 임시값이 없다.
// 클래스데이 수신자 양식(SMS수신자)의 '링크' 변수 칸을 직접 읽어 확인한다.
test("클래스데이 엑셀의 링크 칸이 실제 주소이고 localhost나 임시값이 아니다", async ({
  page,
}) => {
  const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
  const db = drizzle(sql);
  let weekId: string;
  try {
    const [row] = await db
      .select({ id: classWeeks.id })
      .from(classWeeks)
      .innerJoin(classes, eq(classes.id, classWeeks.classId))
      .innerJoin(branches, eq(branches.id, classes.branchId))
      .where(
        and(eq(branches.name, "점검 지점"), eq(classes.name, "점검반2 논리반")),
      )
      .limit(1);
    if (!row)
      throw new Error(
        "점검반2의 주차가 없습니다. pnpm qa:seed를 먼저 돌리세요.",
      );
    weekId = row.id;
  } finally {
    await sql.end();
  }

  await loginAsQa(page, "qa-teacher2@cosmo.test");

  const url = new URL(`/t/send/${weekId}/export`, qaEnv.baseUrl);
  const response = await page.request.get(url.toString());
  expect(response.status()).toBe(200);
  const body = await response.body();

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    body as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );
  const sheet = workbook.getWorksheet(config.classdayExport.sheet);
  if (!sheet)
    throw new Error(
      `시트 '${config.classdayExport.sheet}'를 찾을 수 없습니다.`,
    );

  const linkIndex = config.classdayExport.weekly.variables.indexOf("링크");
  expect(linkIndex).toBeGreaterThanOrEqual(0);
  const linkCol =
    columnNumber(config.classdayExport.variableStartColumn) + linkIndex;

  const links: string[] = [];
  let r = config.classdayExport.startRow;
  while (true) {
    const name = sheet
      .getRow(r)
      .getCell(columnNumber(config.classdayExport.recipient.nameColumn)).value;
    if (!name) break;
    const link = sheet.getRow(r).getCell(linkCol).value;
    links.push(String(link ?? ""));
    r += 1;
  }

  expect(links.length).toBeGreaterThan(0);
  for (const link of links) {
    expect(link.startsWith("https://")).toBe(true);
    expect(link).not.toMatch(/localhost|127\.0\.0\.1|example\.com/);
  }
});

// QA-E05 확인: 로그인 메일 링크가 요청한 배포 주소로 돌아온다.
// 실제 로그인 화면에서 폼을 제출해 requestMagicLink 서버 액션이 signInWithOtp를
// emailRedirectTo(=env.APP_URL + /auth/callback, 이 미리보기 주소)로 부른다.
// Supabase가 그 주소를 허용 목록에서 못 찾으면 signInWithOtp가 던지고 서버 액션이
// /login?sent=1로 리다이렉트하지 못한 채 오류 화면이 뜬다 — 이 흐름으로 간접 확인한다.
test("로그인 화면에서 메일 보내기를 요청하면 오류 없이 보냄 화면으로 돌아온다", async ({
  page,
}) => {
  const url = new URL("/login", qaEnv.baseUrl);
  await page.goto(url.toString());
  await page.fill("#email", "qa-teacher2@cosmo.test");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/login\?sent=1/);
  await expect(
    page.getByText("등록된 이메일이면 로그인 링크를 보냈습니다."),
  ).toBeVisible();
});
