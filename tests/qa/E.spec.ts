import { expect, test } from "@playwright/test";
import { eq, and } from "drizzle-orm";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { branches, classWeeks, classes } from "../../src/server/db/schema";
import { qaEnv } from "../../scripts/qa/env.mjs";
import { loginAsQa } from "./helpers/login";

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
