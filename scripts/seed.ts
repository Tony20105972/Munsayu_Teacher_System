// pnpm db:seed — fixtures/의 가짜 데이터를 로컬 DB에 넣는다.
// 가짜 지점 1개 + 직원 3명(본사/지점장/강사)을 만들고, 클래스데이 샘플 엑셀을
// admin/roster-import와 같은 파싱/분류 규칙으로 반 4개 + 학생 8명을 넣는다.
// (admin/roster-import의 previewCourses/applyCourses는 @/server/db/client를 거쳐
//  "server-only"를 불러오므로 일반 node 스크립트에서는 직접 쓸 수 없다. 같은 분류
//  함수를 쓰고 적용만 이 스크립트에서 직접 한다.)
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });

import { readFile } from "node:fs/promises";
import { and, eq, isNull } from "drizzle-orm";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { splitGivenName } from "../src/lib/korean-name";
import { config } from "../src/server/config";
import {
  branches,
  classes,
  enrollments,
  guardians,
  staff,
  staffClassAssignments,
  students,
} from "../src/server/db/schema";
import {
  classifyCourses,
  readCourses,
  type CourseExisting,
} from "../src/server/roster/import/courses";
import { parseSheet } from "../src/server/roster/import/parse";
import {
  classifyRoster,
  readRoster,
  type StudentExisting,
} from "../src/server/roster/import/roster";

const BRANCH_NAME = "가짜 지점";

function requireLocalDatabase(url: string) {
  const { hostname } = new URL(url);
  if (hostname !== "localhost" && hostname !== "127.0.0.1") {
    throw new Error(
      `DATABASE_URL이 localhost가 아닙니다 (${hostname}). 로컬 DB에서만 실행하세요.`,
    );
  }
}

async function main() {
  requireLocalDatabase(process.env.DATABASE_URL!);
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const db = drizzle(sql);

  try {
    const [branch] = await db
      .insert(branches)
      .values({ name: BRANCH_NAME })
      .onConflictDoUpdate({
        target: branches.name,
        set: { name: BRANCH_NAME },
      })
      .returning({ id: branches.id });
    const branchId = branch!.id;

    const insertedStaff = await db
      .insert(staff)
      .values([
        {
          email: "seed-hq@cosmo.test",
          name: "가짜 본사",
          role: "hq_admin",
          branchId: null,
        },
        {
          email: "seed-branch@cosmo.test",
          name: "가짜 지점장",
          role: "branch_manager",
          branchId,
        },
        {
          email: "seed-teacher@cosmo.test",
          name: "가짜 강사",
          role: "teacher",
          branchId,
        },
      ])
      .onConflictDoUpdate({ target: staff.email, set: { branchId } })
      .returning({ id: staff.id, email: staff.email });
    const teacherStaffId = insertedStaff.find(
      (row) => row.email === "seed-teacher@cosmo.test",
    )!.id;

    // 반: 과정 현황 샘플 엑셀을 과정 분류와 같은 규칙으로 읽어 새 반만 추가한다
    const existingClassRows = await db
      .select({
        classdayLabel: classes.classdayLabel,
        name: classes.name,
        weekday: classes.weekday,
        startTime: classes.startTime,
        endTime: classes.endTime,
        grade: classes.grade,
        track: classes.track,
      })
      .from(classes)
      .where(eq(classes.branchId, branchId));
    const existingCourses: CourseExisting[] = existingClassRows
      .filter((row) => row.classdayLabel !== null)
      .map((row) => ({
        ...row,
        classdayLabel: row.classdayLabel!,
        startTime: row.startTime?.slice(0, 5) ?? null,
        endTime: row.endTime?.slice(0, 5) ?? null,
      }));

    const coursesBuffer = await readFile(
      "fixtures/classday/classday-courses.sample.xlsx",
    );
    const coursesParsed = await parseSheet(
      coursesBuffer,
      config.classdayImport.courses,
    );
    const courseItems = readCourses(coursesParsed);
    const courseClassification = classifyCourses(existingCourses, courseItems);

    let classesAdded = 0;
    for (const entry of courseClassification) {
      if (entry.kind !== "add" || !entry.item.track) continue;
      await db.insert(classes).values({
        branchId,
        name: entry.item.name,
        grade: entry.item.grade,
        weekday: entry.item.weekday,
        startTime: entry.item.startTime,
        endTime: entry.item.endTime,
        track: entry.item.track,
        classdayLabel: entry.item.classdayLabel,
      });
      classesAdded++;
    }

    // 학생: 학생명부 샘플 엑셀을 학생 분류와 같은 규칙으로 읽어 새 학생만 추가한다
    const classRows = await db
      .select({
        id: classes.id,
        classdayLabel: classes.classdayLabel,
        grade: classes.grade,
      })
      .from(classes)
      .where(eq(classes.branchId, branchId));
    const classesByLabel: Record<string, string> = {};
    const gradeByClassId = new Map<string, string>();
    for (const row of classRows) {
      if (row.classdayLabel) classesByLabel[row.classdayLabel] = row.id;
      gradeByClassId.set(row.id, row.grade);
    }

    // 강사: '예비6 논리반 토 10:00' 담당
    const teacherClassId = classesByLabel["예비6 논리반 토 10:00"];
    if (teacherClassId) {
      await db
        .insert(staffClassAssignments)
        .values({ staffId: teacherStaffId, classId: teacherClassId })
        .onConflictDoNothing();
    }

    const studentRows = await db
      .select({
        id: students.id,
        name: students.name,
        school: students.school,
        status: students.status,
        guardianPhone: guardians.phone,
        classId: enrollments.classId,
      })
      .from(students)
      .leftJoin(
        guardians,
        and(
          eq(guardians.studentId, students.id),
          eq(guardians.isPrimary, true),
        ),
      )
      .leftJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          isNull(enrollments.endDate),
        ),
      )
      .where(eq(students.branchId, branchId));
    const existingStudents: StudentExisting[] = studentRows.map((row) => ({
      id: row.id,
      name: row.name,
      guardianPhone: row.guardianPhone,
      school: row.school,
      status: row.status,
      classId: row.classId,
    }));

    const rosterBuffer = await readFile(
      "fixtures/classday/classday-roster-sat-10_00-13_00.sample.xlsx",
    );
    const rosterParsed = await parseSheet(
      rosterBuffer,
      config.classdayImport.roster,
    );
    const rosterRows = readRoster(rosterParsed, {
      day: "토",
      start: "10:00",
      end: "13:00",
    });
    const rosterClassification = classifyRoster(
      existingStudents,
      rosterRows,
      classesByLabel,
    );

    let studentsAdded = 0;
    const today = new Date().toISOString().slice(0, 10);
    for (const entry of rosterClassification) {
      if (entry.kind !== "add") continue;
      const [student] = await db
        .insert(students)
        .values({
          branchId,
          name: entry.row.name,
          givenName: splitGivenName(entry.row.name),
          grade: gradeByClassId.get(entry.classId) ?? "",
          school: entry.row.school,
          status: entry.row.status!,
        })
        .returning();
      await db.insert(guardians).values({
        studentId: student!.id,
        name: null,
        relation: null,
        phone: entry.row.guardianPhone!,
        isPrimary: true,
      });
      if (entry.row.status !== "left") {
        await db.insert(enrollments).values({
          studentId: student!.id,
          classId: entry.classId,
          startDate: today,
        });
      }
      studentsAdded++;
    }

    console.log(`지점: ${BRANCH_NAME}, 직원 3명`);
    console.log(
      `반: 추가 ${classesAdded} (이미 있던 반 ${existingCourses.length}개 제외)`,
    );
    console.log(
      `학생: 추가 ${studentsAdded} (이미 있던 학생 ${existingStudents.length}명 제외)`,
    );
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
