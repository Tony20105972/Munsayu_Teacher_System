// 직접 넣은 학생의 수강 시작일 바로잡기 (한 번 쓰고 지운다)
//   pnpm tsx --conditions=react-server scripts/fix-manual-start-dates.ts          대상 수만 본다
//   pnpm tsx --conditions=react-server scripts/fix-manual-start-dates.ts --apply  바꾼다
// 로그에는 이름, 번호를 남기지 않는다.
import { config } from "dotenv";

config({ path: ".env.local" });

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import {
  applyStartDateFixes,
  findStartDateFixes,
} from "../src/server/roster/fix-start-date";

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const db = drizzle(sql);
  try {
    const fixes = await findStartDateFixes(db);
    const byChange = new Map<string, number>();
    for (const fix of fixes) {
      const key = `${fix.from} -> ${fix.to}`;
      byChange.set(key, (byChange.get(key) ?? 0) + 1);
    }
    console.log(`대상 ${fixes.length}명`);
    for (const [change, n] of byChange) console.log(`  ${change}: ${n}명`);
    if (!process.argv.includes("--apply")) {
      console.log("아무것도 바꾸지 않았습니다. 바꾸려면 --apply를 붙이세요.");
      return;
    }
    await applyStartDateFixes(db, fixes);
    console.log(`${fixes.length}명의 시작일을 바꿨습니다.`);
  } finally {
    await sql.end();
  }
}

void main();
