// 엑셀 없이 손으로 넣기: 강사가 자기 반을 만들고(자동으로 담당 지정), 그 반에 학생을 한 명씩 넣는다.
// 반은 강사가 고른 지점(안 고르면 자기 지점)에 만들고, 만든 사람이 담당 (ADR 0017).
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  notInArray,
} from "drizzle-orm";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { defaultEnrollmentStartDate, todayInSeoul } from "@/lib/date";
import { splitGivenName } from "@/lib/korean-name";
import { extractMobile } from "@/lib/phone";
import { audit } from "@/server/audit";
import {
  assertCanWriteClass,
  assertEnrolledInClass,
} from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  enrollments,
  guardians,
  mediaAssets,
  staffClassAssignments,
  students,
} from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

export const ownClassSchema = z.object({
  name: z.string().trim().min(1, "반 이름을 입력하세요."),
  grade: z.string().trim().default(""),
  weekday: z.coerce.number().int().min(0).max(6),
  track: z.enum(["독해반", "논리반"]),
  branchId: z.string().uuid("지점을 선택하세요.").optional(),
});

export const manualStudentSchema = z.object({
  name: z.string().trim().min(2, "학생 이름을 입력하세요."),
  grade: z.string().trim().optional(),
  school: z.string().trim().optional(),
  guardianPhone: z.string().trim().optional(),
  guardianRelation: z.enum(["모", "부", "기타"]).optional(),
});

// 자기 반 만들기: 고른 지점에 만들고 만든 사람을 담당으로 지정한다. 지점장은 자기 지점만
export async function createOwnClass(
  scope: Scope,
  input: z.input<typeof ownClassSchema>,
  db: Db = defaultDb,
) {
  if (scope.kind === "all") {
    throw new Error(
      "본사 계정은 관리자 화면의 반 메뉴에서 반을 만들어 주세요.",
    );
  }
  const { branchId = scope.branchId, ...data } = ownClassSchema.parse(input);
  if (scope.kind === "branch" && branchId !== scope.branchId) {
    notFound();
  }
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(classes)
      .values({ branchId, ...data })
      .returning({ id: classes.id, branchId: classes.branchId });
    await tx
      .insert(staffClassAssignments)
      .values({ staffId: scope.staffId, classId: row!.id })
      .onConflictDoNothing();
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "class.create",
      targetType: "class",
      targetId: row!.id,
      branchId: row!.branchId,
    });
    return row!.id;
  });
}

// 담당 반의 지점 바꾸기: 그 반 수강생과 사진의 지점도 함께 옮긴다 (ADR 0017).
// 학생은 지점이 하나라, 옮길 지점 밖의 반에도 다니는 학생이 있으면 바꾸지 않는다
export async function changeOwnClassBranch(
  scope: Scope,
  classId: string,
  branchId: string,
  db: Db = defaultDb,
) {
  if (scope.kind !== "teacher") {
    notFound();
  }
  await assertCanWriteClass(scope, classId, db);
  const target = z.string().uuid("지점을 선택하세요.").parse(branchId);

  await db.transaction(async (tx) => {
    const [cls] = await tx
      .select({ label: classes.classdayLabel })
      .from(classes)
      .where(eq(classes.id, classId))
      .for("update");
    if (cls!.label) {
      const [same] = await tx
        .select({ id: classes.id })
        .from(classes)
        .where(
          and(
            eq(classes.branchId, target),
            eq(classes.classdayLabel, cls!.label),
            ne(classes.id, classId),
          ),
        )
        .limit(1);
      if (same) {
        throw new Error(
          "옮길 지점에 같은 클래스데이 출석반을 쓰는 반이 있습니다.",
        );
      }
    }

    const enrolled = tx
      .select({ id: enrollments.studentId })
      .from(enrollments)
      .where(
        and(eq(enrollments.classId, classId), isNull(enrollments.endDate)),
      );
    const elsewhere = await tx
      .selectDistinct({ id: enrollments.studentId })
      .from(enrollments)
      .innerJoin(classes, eq(classes.id, enrollments.classId))
      .where(
        and(
          inArray(enrollments.studentId, enrolled),
          isNull(enrollments.endDate),
          ne(classes.id, classId),
          ne(classes.branchId, target),
        ),
      );
    if (elsewhere.length > 0) {
      throw new Error(
        `다른 반에도 다니는 학생이 ${elsewhere.length}명 있어 지점을 바꿀 수 없습니다.`,
      );
    }

    const now = new Date();
    await tx
      .update(students)
      .set({ branchId: target, updatedAt: now })
      .where(inArray(students.id, enrolled));
    await tx
      .update(mediaAssets)
      .set({ branchId: target })
      .where(eq(mediaAssets.classId, classId));
    await tx
      .update(classes)
      .set({ branchId: target, updatedAt: now })
      .where(eq(classes.id, classId));
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "class.update",
      targetType: "class",
      targetId: classId,
      branchId: target,
    });
  });
}

// 반에 학생 한 명 넣기: 학생, 보호자(번호가 있으면), 가장 최근 수업일부터 수강. 그 반 담당만
// (오늘로 두면 수업 요일이 지난 반은 그 주 수업 기록에 학생이 안 보인다)
export async function addStudentToClass(
  scope: Scope,
  classId: string,
  input: z.input<typeof manualStudentSchema>,
  db: Db = defaultDb,
) {
  await assertCanWriteClass(scope, classId, db);
  const data = manualStudentSchema.parse(input);
  const phone = data.guardianPhone ? extractMobile(data.guardianPhone) : null;
  if (data.guardianPhone && !phone) {
    throw new Error(
      "보호자 휴대폰 번호 형식이 올바르지 않습니다. 예) 010-0000-0000",
    );
  }

  return db.transaction(async (tx) => {
    const [cls] = await tx
      .select({
        branchId: classes.branchId,
        grade: classes.grade,
        weekday: classes.weekday,
      })
      .from(classes)
      .where(eq(classes.id, classId));
    const sameName = await tx
      .select({ id: students.id })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.classId, classId),
          isNull(enrollments.endDate),
          eq(students.name, data.name),
        ),
      )
      .limit(1);
    if (sameName.length > 0) {
      throw new Error("이 반에 같은 이름의 학생이 이미 있습니다.");
    }

    const [student] = await tx
      .insert(students)
      .values({
        branchId: cls!.branchId,
        name: data.name,
        givenName: splitGivenName(data.name),
        grade: data.grade || cls!.grade,
        school: data.school || null,
        status: "enrolled",
      })
      .returning({ id: students.id });
    if (phone) {
      await tx.insert(guardians).values({
        studentId: student!.id,
        name: null,
        relation: data.guardianRelation ?? null,
        phone,
        isPrimary: true,
      });
    }
    await tx.insert(enrollments).values({
      studentId: student!.id,
      classId,
      startDate: defaultEnrollmentStartDate(cls!.weekday, todayInSeoul()),
    });
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "student.create",
      targetType: "student",
      targetId: student!.id,
      branchId: cls!.branchId,
    });
    return student!.id;
  });
}

export const ownStudentSchema = z.object({
  name: z.string().trim().min(2, "학생 이름을 입력하세요."),
  givenName: z.string().trim().optional(),
  grade: z.string().trim().min(1, "학년을 입력하세요."),
  school: z.string().trim().optional(),
  guardianPhone: z.string().trim().optional(),
});

// 담당 반 학생 고치기. 삭제와 같은 기준으로, 다른 강사 반에도 다니는 학생은 지점장이 한다.
// 번호를 비우면 보호자는 그대로 둔다 (화면에는 가린 번호만 보인다)
export async function updateOwnStudent(
  scope: Scope,
  classId: string,
  studentId: string,
  input: z.input<typeof ownStudentSchema>,
  db: Db = defaultDb,
) {
  await assertCanWriteClass(scope, classId, db);
  await assertEnrolledInClass(studentId, classId, db);
  const data = ownStudentSchema.parse(input);
  const phone = data.guardianPhone ? extractMobile(data.guardianPhone) : null;
  if (data.guardianPhone && !phone) {
    throw new Error(
      "보호자 휴대폰 번호 형식이 올바르지 않습니다. 예) 010-0000-0000",
    );
  }

  await db.transaction(async (tx) => {
    const mine = tx
      .select({ id: staffClassAssignments.classId })
      .from(staffClassAssignments)
      .where(eq(staffClassAssignments.staffId, scope.staffId));
    const elsewhere = await tx
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.studentId, studentId),
          isNull(enrollments.endDate),
          notInArray(enrollments.classId, mine),
        ),
      )
      .limit(1);
    if (elsewhere.length > 0) {
      throw new Error(
        "다른 강사의 반에도 다니는 학생입니다. 지점장이나 본사에 요청하세요.",
      );
    }

    const [before] = await tx
      .select({
        name: students.name,
        givenName: students.givenName,
        branchId: students.branchId,
      })
      .from(students)
      .where(eq(students.id, studentId));
    // 이름을 바꾸면서 호칭을 손대지 않았으면 새 이름에서 다시 만든다
    const keptGiven = !data.givenName || data.givenName === before!.givenName;
    const givenName = !keptGiven
      ? data.givenName!
      : data.name === before!.name
        ? before!.givenName
        : splitGivenName(data.name);

    await tx
      .update(students)
      .set({
        name: data.name,
        givenName,
        grade: data.grade,
        school: data.school || null,
        updatedAt: new Date(),
      })
      .where(eq(students.id, studentId));

    if (phone) {
      const [guardian] = await tx
        .select({ id: guardians.id })
        .from(guardians)
        .where(
          and(eq(guardians.studentId, studentId), eq(guardians.active, true)),
        )
        .orderBy(desc(guardians.isPrimary), asc(guardians.createdAt))
        .limit(1);
      if (guardian) {
        await tx
          .update(guardians)
          .set({ phone, updatedAt: new Date() })
          .where(eq(guardians.id, guardian.id));
      } else {
        await tx
          .insert(guardians)
          .values({ studentId, phone, isPrimary: true });
      }
    }

    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "student.update",
      targetType: "student",
      targetId: studentId,
      branchId: before!.branchId,
    });
  });
}
