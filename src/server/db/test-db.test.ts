import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createTestDb } from "./test-db";

describe("createTestDb", () => {
  it("마이그레이션이 없으면 빈 PGlite DB를 만들고 select 1이 성공한다", async () => {
    const tempDir = mkdtempSync(path.join(tmpdir(), "cosmo-test-db-empty-"));
    const { db, close } = await createTestDb({ migrationsDir: tempDir });
    try {
      const result = await db.execute("select 1 as value");
      expect(result.rows[0]).toEqual({ value: 1 });
    } finally {
      await close();
    }
  });

  it("가짜 journal과 SQL을 순서대로 적용하면 app 스키마에 테이블이 생긴다", async () => {
    const migrationsDir = mkdtempSync(
      path.join(tmpdir(), "cosmo-test-db-fake-"),
    );
    const metaDir = path.join(migrationsDir, "meta");
    mkdirSync(metaDir, { recursive: true });

    writeFileSync(
      path.join(metaDir, "_journal.json"),
      JSON.stringify({
        entries: [
          { idx: 1, tag: "0001_second" },
          { idx: 0, tag: "0000_first" },
        ],
      }),
    );
    writeFileSync(
      path.join(migrationsDir, "0000_first.sql"),
      [
        'CREATE SCHEMA "app";',
        "--> statement-breakpoint",
        'CREATE TABLE "app"."branches" (\n\t"id" uuid PRIMARY KEY\n);',
      ].join("\n"),
    );
    writeFileSync(
      path.join(migrationsDir, "0001_second.sql"),
      'CREATE TABLE "app"."staff" (\n\t"id" uuid PRIMARY KEY\n);',
    );

    const { db, close } = await createTestDb({ migrationsDir });
    try {
      const result = await db.execute(
        "select table_name from information_schema.tables where table_schema = 'app' order by table_name",
      );
      expect(result.rows).toEqual([
        { table_name: "branches" },
        { table_name: "staff" },
      ]);
    } finally {
      await close();
    }
  });
});
