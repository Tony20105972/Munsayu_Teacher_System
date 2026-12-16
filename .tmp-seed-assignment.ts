import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { assignments } from "./src/server/db/schema";

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const db = drizzle(sql);
  const classId = "cd32b049-72de-47c3-9d0c-f4dba0197ab8";
  const assignedWeekId = "df149f7f-dd42-44ff-b787-416ec787926c";
  const createdBy = "95a81e69-cd1d-480b-9436-6553afae73a1";
  const [row] = await db
    .insert(assignments)
    .values({
      classId,
      assignedWeekId,
      dueDate: "2026-12-19",
      kind: "reading",
      title: "독서록 1장 써 오기",
      createdBy,
    })
    .returning({ id: assignments.id });
  console.log("inserted", row);
  await sql.end();
}
main();
