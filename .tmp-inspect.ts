import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, and, isNull } from "drizzle-orm";
import {
  classes,
  classWeeks,
  staff,
  students,
  enrollments,
} from "./src/server/db/schema";

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const db = drizzle(sql);
  const teacher = await db
    .select({ id: staff.id, email: staff.email })
    .from(staff)
    .where(eq(staff.email, "seed-teacher@cosmo.test"));
  console.log("teacher", teacher);
  const cls = await db
    .select({ id: classes.id, name: classes.name })
    .from(classes);
  console.log("classes", cls);
  const weeks = await db.select().from(classWeeks);
  console.log("weeks", weeks);
  const studentRows = await db
    .select({
      id: students.id,
      name: students.name,
      classId: enrollments.classId,
    })
    .from(students)
    .leftJoin(
      enrollments,
      and(eq(enrollments.studentId, students.id), isNull(enrollments.endDate)),
    );
  console.log("students", studentRows);
  await sql.end();
}
main();
