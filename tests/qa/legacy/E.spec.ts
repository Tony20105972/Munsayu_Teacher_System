import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { eq, and } from "drizzle-orm";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import ExcelJS from "exceljs";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { branches, classWeeks, classes } from "../../../src/server/db/schema";
import { qaEnv } from "../../../scripts/qa/env.mjs";
import { loginAsQa } from "../helpers/login";
import { config } from "../../../src/server/config";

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

// QA-E06 확인: 사진 올리기, 보기가 비공개 버킷과 서명 URL로 되고 서명 URL은 만료된다.
// 1) 저장소 버킷 자체가 public이 아닌지 서비스 키로 직접 확인
// 2) 미리보기 화면(/t/photos)에서 실제로 사진 한 장을 올려, 화면에 쓰이는 주소가
//    공개 URL(/object/public/)이 아니라 서명 URL(/object/sign/…?token=…)인지 확인
// 3) 그 사진 키로 아주 짧게(1초) 만료되는 서명 URL을 새로 만들어, 시간이 지나면
//    실제로 접근이 막히는지 확인 (설정값 1시간을 그대로 기다리지 않고 메커니즘만 검증)
test("사진을 올리면 비공개 버킷에 저장되고, 화면 주소는 서명 URL이며 시간이 지나면 막힌다", async ({
  page,
}) => {
  const admin = createClient(qaEnv.supabaseUrl!, qaEnv.serviceRoleKey!, {
    auth: { persistSession: false },
  });

  await loginAsQa(page, "qa-teacher2@cosmo.test");
  await page.goto(new URL("/t/photos", qaEnv.baseUrl).toString());

  const recentCard = page.locator(
    'xpath=//h2[contains(text(),"방금 올린 사진")]/..',
  );
  const beforeCount = await recentCard.locator("img").count();

  await page.getByRole("button", { name: "기타", exact: true }).click();

  const testImage = await sharp({
    create: {
      width: 600,
      height: 800,
      channels: 3,
      background: { r: 200, g: 210, b: 230 },
    },
  })
    .jpeg({ quality: 90 })
    .toBuffer();

  const fileInput = page.locator('input[type="file"]:not([capture])');
  await fileInput.setInputFiles({
    name: "qa-e06.jpg",
    mimeType: "image/jpeg",
    buffer: testImage,
  });

  await expect(page.getByText(/올렸습니다/)).toBeVisible({ timeout: 20000 });
  await expect(async () => {
    expect(await recentCard.locator("img").count()).toBeGreaterThan(
      beforeCount,
    );
  }).toPass({ timeout: 10000 });

  const thumbSrc = await recentCard.locator("img").first().getAttribute("src");
  if (!thumbSrc) throw new Error("방금 올린 사진의 주소를 못 찾았습니다");

  expect(thumbSrc).not.toContain("/object/public/");
  const signedMatch = thumbSrc.match(
    /\/storage\/v1\/object\/sign\/([^/]+)\/(.+)\?/,
  );
  if (!signedMatch) {
    throw new Error(`서명 URL 모양이 아닙니다: ${thumbSrc}`);
  }
  const [, bucketName, key] = signedMatch;
  expect(thumbSrc).toMatch(/[?&]token=/);

  const { data: bucket, error: bucketError } = await admin.storage.getBucket(
    bucketName!,
  );
  if (bucketError || !bucket) {
    throw new Error(
      `버킷 정보를 못 읽었습니다: ${bucketError?.message ?? "없음"}`,
    );
  }
  expect(bucket.public).toBe(false);

  const { data: shortLived, error: shortLivedError } = await admin.storage
    .from(bucketName!)
    .createSignedUrl(decodeURIComponent(key!), 1);
  if (shortLivedError || !shortLived) {
    throw new Error(
      `짧게 만료되는 서명 URL을 못 만들었습니다: ${shortLivedError?.message ?? "없음"}`,
    );
  }

  await page.waitForTimeout(2000);
  const expiredResponse = await page.request.get(shortLived.signedUrl, {
    failOnStatusCode: false,
  });
  expect(expiredResponse.status()).not.toBe(200);
});

// QA-E07 확인: 점검 DB(운영과 같은 프로젝트)에 적용된 마이그레이션 기록이
// 저장소 drizzle/ 폴더의 파일과 맞는지 확인한다 (BUG-003).
test("점검 DB에 적용된 마이그레이션 수가 drizzle/meta/_journal.json의 항목 수와 같다", async () => {
  const journalPath = path.resolve(process.cwd(), "drizzle/meta/_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8")) as {
    entries: { tag: string }[];
  };

  const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
  try {
    const rows = await sql`select id from drizzle.__drizzle_migrations`;
    expect(rows.length).toBe(journal.entries.length);
  } finally {
    await sql.end();
  }
});
