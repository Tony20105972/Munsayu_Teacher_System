import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { eq, and } from "drizzle-orm";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { branches, classWeeks, classes } from "../../src/server/db/schema";
import { qaEnv } from "../../scripts/qa/env.mjs";
import { loginAsQa } from "./helpers/login";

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
