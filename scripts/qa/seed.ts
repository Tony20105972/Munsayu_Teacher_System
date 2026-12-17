// pnpm qa:seed — 점검 지점 아래 점검 데이터를 지우고 다시 넣는다 (여러 번 돌려도 같은 결과).
// 운영과 같은 Supabase 프로젝트를 쓰므로 반드시 scripts/qa/env.mjs의 안전장치를 거친다.
import { assertQaSafe, qaEnv } from "./env.mjs";

import { eq, inArray } from "drizzle-orm";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { createClient } from "@supabase/supabase-js";
import { splitGivenName } from "../../src/lib/korean-name";
import { QA_ACCOUNTS } from "./accounts";
import {
  branches,
  classWeeks,
  classes,
  enrollments,
  guardians,
  lessonRecords,
  staff,
  staffClassAssignments,
  students,
} from "../../src/server/db/schema";

const BRANCH_NAME = "점검 지점";
const CLASS1_NAME = "점검반1 독해반";
const CLASS2_NAME = "점검반2 논리반";

// classKey: 어느 반에 넣을지. phone: 없으면 보호자 번호 없음(번호 없음 사례).
// status: 기본 enrolled. absent: true면 결석 lesson_record를 만든다.
type QaStudentSpec = {
  name: string;
  classKey: "class1" | "class2";
  phone: string | null;
  status?: "enrolled" | "paused" | "left";
  absent?: boolean;
};

const QA_STUDENTS: QaStudentSpec[] = [
  { name: "김하준", classKey: "class1" as const, phone: "01000000101" },
  { name: "이서윤", classKey: "class1" as const, phone: "01000000102" },
  { name: "박지호", classKey: "class1" as const, phone: "01000000103" },
  { name: "최수아", classKey: "class1" as const, phone: "01000000104" }, // 형제 A
  { name: "최수빈", classKey: "class1" as const, phone: "01000000104" }, // 형제 B (같은 보호자 번호)
  { name: "정유진", classKey: "class1" as const, phone: "01000000106" },
  { name: "강민서", classKey: "class1" as const, phone: "01000000107" }, // 동명이인 A
  { name: "강민서", classKey: "class2" as const, phone: "01000000108" }, // 동명이인 B
  { name: "윤도현", classKey: "class2" as const, phone: "01000000109" },
  { name: "임채원", classKey: "class2" as const, phone: "01000000110" },
  { name: "한지우", classKey: "class2" as const, phone: null }, // 보호자 번호 없음
  {
    name: "오서준",
    classKey: "class2" as const,
    phone: "01000000112",
    status: "paused" as const,
  }, // 휴원
  {
    name: "조은우",
    classKey: "class2" as const,
    phone: "01000000113",
    absent: true,
  }, // 결석
  { name: "신아린", classKey: "class1" as const, phone: "01000000114" },
  { name: "홍시우", classKey: "class2" as const, phone: "01000000115" },
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

async function ensureAuthUser(
  admin: ReturnType<typeof createClient>["auth"]["admin"],
  email: string,
) {
  const { data: existing } = await admin.listUsers();
  const found = existing?.users.find((u) => u.email === email);
  if (found) return found.id;

  const { data, error } = await admin.createUser({
    email,
    email_confirm: true,
  });
  if (error)
    throw new Error(`auth 사용자 생성 실패 (${email}): ${error.message}`);
  return data.user.id;
}

async function main() {
  assertQaSafe();

  const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
  const db = drizzle(sql);
  const admin = createClient(qaEnv.supabaseUrl!, qaEnv.serviceRoleKey!, {
    auth: { persistSession: false },
  }).auth.admin;

  try {
    // 지우기: 점검 지점 아래 업무 데이터 + @cosmo.test 계정 (설계 문서 2절)
    const [existingBranch] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(eq(branches.name, BRANCH_NAME))
      .limit(1);

    if (existingBranch) {
      const branchId = existingBranch.id;
      const classRows = await db
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.branchId, branchId));
      const classIds = classRows.map((c) => c.id);

      if (classIds.length) {
        const weekRows = await db
          .select({ id: classWeeks.id })
          .from(classWeeks)
          .where(inArray(classWeeks.classId, classIds));
        const weekIds = weekRows.map((w) => w.id);
        if (weekIds.length) {
          await db
            .delete(lessonRecords)
            .where(inArray(lessonRecords.classWeekId, weekIds));
          await db.delete(classWeeks).where(inArray(classWeeks.id, weekIds));
        }
      }

      const studentRows = await db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.branchId, branchId));
      const studentIds = studentRows.map((s) => s.id);
      if (studentIds.length) {
        await db
          .delete(enrollments)
          .where(inArray(enrollments.studentId, studentIds));
        await db
          .delete(guardians)
          .where(inArray(guardians.studentId, studentIds));
        await db.delete(students).where(inArray(students.id, studentIds));
      }

      const staffRows = await db
        .select({ id: staff.id })
        .from(staff)
        .where(eq(staff.branchId, branchId));
      const staffIds = staffRows.map((s) => s.id);
      if (staffIds.length) {
        await db
          .delete(staffClassAssignments)
          .where(inArray(staffClassAssignments.staffId, staffIds));
      }
    }

    // hq 계정은 branchId가 없어 위 조건으로 못 지운다. 이메일로 따로 지운다.
    const cosmoStaffRows = await db
      .select({ id: staff.id })
      .from(staff)
      .where(eq(staff.email, "qa-hq@cosmo.test"));
    if (cosmoStaffRows.length) {
      await db.delete(staffClassAssignments).where(
        inArray(
          staffClassAssignments.staffId,
          cosmoStaffRows.map((r) => r.id),
        ),
      );
    }
    await db.delete(staff).where(
      inArray(
        staff.email,
        QA_ACCOUNTS.map((a) => a.email),
      ),
    );
    if (existingBranch) {
      await db.delete(classes).where(eq(classes.branchId, existingBranch.id));
      await db.delete(branches).where(eq(branches.id, existingBranch.id));
    }

    // 다시 넣기
    const [branch] = await db
      .insert(branches)
      .values({ name: BRANCH_NAME })
      .returning({ id: branches.id });
    const branchId = branch!.id;

    const [class1, class2] = await db
      .insert(classes)
      .values([
        {
          branchId,
          name: CLASS1_NAME,
          grade: "중1",
          weekday: 1,
          track: "독해반",
        },
        {
          branchId,
          name: CLASS2_NAME,
          grade: "중2",
          weekday: 3,
          track: "논리반",
        },
      ])
      .returning({ id: classes.id });
    const classIdByKey = { class1: class1!.id, class2: class2!.id };

    const staffIdByEmail = new Map<string, string>();
    for (const account of QA_ACCOUNTS) {
      await ensureAuthUser(admin, account.email);
      const [row] = await db
        .insert(staff)
        .values({
          email: account.email,
          name: account.name,
          role: account.role,
          branchId: account.role === "hq_admin" ? null : branchId,
        })
        .returning({ id: staff.id });
      staffIdByEmail.set(account.email, row!.id);
    }
    for (const account of QA_ACCOUNTS) {
      if (!account.classKey) continue;
      await db.insert(staffClassAssignments).values({
        staffId: staffIdByEmail.get(account.email)!,
        classId: classIdByKey[account.classKey],
      });
    }

    let absentStudentId: string | null = null;
    let absentClassId: string | null = null;
    for (const spec of QA_STUDENTS) {
      const [row] = await db
        .insert(students)
        .values({
          branchId,
          name: spec.name,
          givenName: splitGivenName(spec.name),
          grade: spec.classKey === "class1" ? "중1" : "중2",
          status: spec.status ?? "enrolled",
        })
        .returning({ id: students.id });
      const studentId = row!.id;
      const classId = classIdByKey[spec.classKey];

      await db
        .insert(enrollments)
        .values({ studentId, classId, startDate: todayIso() });

      if (spec.phone) {
        await db.insert(guardians).values({
          studentId,
          relation: "모",
          phone: spec.phone,
          isPrimary: true,
        });
      }

      if (spec.absent) {
        absentStudentId = studentId;
        absentClassId = classId;
      }
    }

    if (absentStudentId && absentClassId) {
      const [week] = await db
        .insert(classWeeks)
        .values({ classId: absentClassId, date: todayIso() })
        .returning({ id: classWeeks.id });
      await db.insert(lessonRecords).values({
        classWeekId: week!.id,
        studentId: absentStudentId,
        attendance: "absent",
        updatedBy: staffIdByEmail.get("qa-teacher2@cosmo.test"),
      });
    }

    console.log(
      `ok: 점검 지점 1, 반 2, 학생 ${QA_STUDENTS.length}, 계정 ${QA_ACCOUNTS.length}개를 다시 넣었습니다.`,
    );
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
