#!/usr/bin/env node
// pnpm db:rollback — 마지막으로 적용한 마이그레이션을 drizzle/down/<태그>.down.sql로 되돌린다.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });

const migrationsDir = path.resolve("drizzle");
const journalPath = path.join(migrationsDir, "meta", "_journal.json");

async function main() {
  if (!existsSync(journalPath)) {
    console.error(
      "drizzle/meta/_journal.json이 없습니다. 적용된 마이그레이션이 없습니다.",
    );
    process.exitCode = 1;
    return;
  }
  const journal = JSON.parse(readFileSync(journalPath, "utf8"));

  const sql = postgres(process.env.DATABASE_URL, { prepare: false });
  try {
    const [lastRow] = await sql`
      select id, created_at from drizzle.__drizzle_migrations
      order by created_at desc
      limit 1
    `;
    if (!lastRow) {
      console.error("되돌릴 마이그레이션이 없습니다.");
      process.exitCode = 1;
      return;
    }

    const entry = journal.entries.find(
      (e) => e.when === Number(lastRow.created_at),
    );
    if (!entry) {
      console.error(
        "journal.json에서 마지막 적용 마이그레이션을 찾을 수 없습니다.",
      );
      process.exitCode = 1;
      return;
    }

    const downPath = path.join(migrationsDir, "down", `${entry.tag}.down.sql`);
    if (!existsSync(downPath)) {
      console.error(`${downPath}가 없습니다. down 파일을 먼저 만드세요.`);
      process.exitCode = 1;
      return;
    }

    const downSql = readFileSync(downPath, "utf8");
    await sql.unsafe(downSql);
    await sql`delete from drizzle.__drizzle_migrations where id = ${lastRow.id}`;

    console.log(`되돌림: ${entry.tag}`);
  } finally {
    await sql.end();
  }
}

await main();
