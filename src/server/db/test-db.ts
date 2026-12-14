import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";

interface JournalEntry {
  idx: number;
  tag: string;
}

interface CreateTestDbOptions {
  migrationsDir?: string;
}

export async function createTestDb(options: CreateTestDbOptions = {}) {
  const migrationsDir =
    options.migrationsDir ?? path.resolve(process.cwd(), "drizzle");
  const client = new PGlite();
  const db = drizzle({ client });

  const journalPath = path.join(migrationsDir, "meta", "_journal.json");
  if (existsSync(journalPath)) {
    const journal = JSON.parse(readFileSync(journalPath, "utf8")) as {
      entries: JournalEntry[];
    };
    const entries = [...journal.entries].sort((a, b) => a.idx - b.idx);
    for (const entry of entries) {
      const sql = readFileSync(
        path.join(migrationsDir, `${entry.tag}.sql`),
        "utf8",
      );
      const statements = sql
        .split("--> statement-breakpoint")
        .map((statement) => statement.trim())
        .filter(Boolean);
      for (const statement of statements) {
        await client.exec(statement);
      }
    }
  }

  return {
    db,
    client,
    close: () => client.close(),
  };
}
