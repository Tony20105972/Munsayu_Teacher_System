import { beforeEach, describe, expect, it } from "vitest";
import { classDatesAround, todayInSeoul, toDateOnly } from "@/lib/date";
import { ensureWeek, getWeekBoard } from "@/server/lessons/queries";
import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classes,
  enrollments,
  guardians,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import {
  listBranchTeachers,
  listClasses,
  listClassTeacherIds,
  listStudents,
} from "@/server/roster/queries";
import { assignTeachers } from "@/server/roster/actions";
import type { Scope } from "@/server/auth/types";
import {
  addStudentToClass,
  changeOwnClassBranch,
  createOwnClass,
  updateOwnStudent,
} from "./manual";

async function setup() {
  const { db } = await createTestDb();
  const [branch] = await db
    .insert(branches)
    .values({ name: "대치본원" })
    .returning();
  const [t1, t2] = await db
    .insert(staff)
    .values([
      {
        email: "new@test.com",
        name: "새강사",
        role: "teacher",
        branchId: branch!.id,
      },
      {
        email: "other@test.com",
        name: "다른강사",
        role: "teacher",
        branchId: branch!.id,
      },
    ])
    .returning();
  const teacher = (id: string): Scope => ({
    kind: "teacher",
    staffId: id,
    branchId: branch!.id,
    classIds: [],
  });
  return { db, branch: branch!, me: teacher(t1!.id), other: teacher(t2!.id) };
}

describe("손으로 반과 학생 넣기", () => {
  let f: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    f = await setup();
  });

  it("반이 없는 새 강사가 자기 반을 만들면 담당으로 지정된다", async () => {
    const classId = await createOwnClass(
      f.me,
      { name: "중1 수요반", grade: "중1", weekday: 3, track: "독해반" },
      f.db,
    );
    const [assigned] = await f.db.select().from(staffClassAssignments);
    expect(assigned).toMatchObject({ staffId: f.me.staffId, classId });
    const scope = { ...f.me, classIds: [classId] } as Scope;
    expect((await listClasses(scope, f.db)).map((c) => c.id)).toEqual([
      classId,
    ]);
  });

  it("강사가 지점을 골라 만들면 그 지점에 반과 학생이 생긴다", async () => {
    const [other] = await f.db
      .insert(branches)
      .values({ name: "분당" })
      .returning();
    const classId = await createOwnClass(
      f.me,
      {
        name: "중1 토요반",
        weekday: 6,
        track: "독해반",
        branchId: other!.id,
      },
      f.db,
    );
    const scope = { ...f.me, classIds: [classId] } as Scope;
    expect((await listClasses(scope, f.db))[0]).toMatchObject({
      id: classId,
      branchId: other!.id,
    });
    await addStudentToClass(scope, classId, { name: "김가나" }, f.db);
    const [student] = await f.db.select().from(students);
    expect(student!.branchId).toBe(other!.id);

    // 관리자가 담당 강사를 다시 저장해도 다른 지점 강사가 빠지지 않는다
    const manager: Scope = {
      kind: "branch",
      staffId: f.other.staffId,
      branchId: other!.id,
    };
    const teachers = await listBranchTeachers(
      manager,
      other!.id,
      f.db,
      classId,
    );
    expect(teachers.map((t) => t.id)).toEqual([f.me.staffId]);
    await assignTeachers(manager, classId, [f.me.staffId], f.db);
    expect(await listClassTeacherIds(manager, classId, f.db)).toEqual([
      f.me.staffId,
    ]);
  });

  it("지점장은 다른 지점에 반을 만들지 못한다", async () => {
    const [other] = await f.db
      .insert(branches)
      .values({ name: "분당" })
      .returning();
    const manager: Scope = {
      kind: "branch",
      staffId: f.me.staffId,
      branchId: f.branch.id,
    };
    await expect(
      createOwnClass(
        manager,
        { name: "반", weekday: 1, track: "독해반", branchId: other!.id },
        f.db,
      ),
    ).rejects.toThrow();
  });

  it("담당 강사가 반의 지점을 바꾸면 그 반 학생도 함께 옮겨진다", async () => {
    const [other] = await f.db
      .insert(branches)
      .values({ name: "분당" })
      .returning();
    const input = { weekday: 1, track: "독해반" as const };
    const a = await createOwnClass(f.me, { name: "가", ...input }, f.db);
    await addStudentToClass(f.me, a, { name: "김가나" }, f.db);

    // 담당이 아닌 강사는 못 바꾼다
    await expect(
      changeOwnClassBranch(f.other, a, other!.id, f.db),
    ).rejects.toThrow();

    await changeOwnClassBranch(f.me, a, other!.id, f.db);
    const [cls] = await f.db.select().from(classes);
    const [student] = await f.db.select().from(students);
    expect(cls!.branchId).toBe(other!.id);
    expect(student!.branchId).toBe(other!.id);
  });

  it("학생이 옮길 지점 밖의 다른 반에도 다니면 지점을 바꾸지 않는다", async () => {
    const [other] = await f.db
      .insert(branches)
      .values({ name: "분당" })
      .returning();
    const input = { weekday: 1, track: "독해반" as const };
    const a = await createOwnClass(f.me, { name: "가", ...input }, f.db);
    const b = await createOwnClass(f.me, { name: "나", ...input }, f.db);
    await addStudentToClass(f.me, a, { name: "김가나" }, f.db);
    const [student] = await f.db.select().from(students);
    await f.db
      .insert(enrollments)
      .values({ studentId: student!.id, classId: b, startDate: "2026-12-01" });

    await expect(
      changeOwnClassBranch(f.me, a, other!.id, f.db),
    ).rejects.toThrow("다른 반에도 다니는 학생이 1명");
    const rows = await f.db.select().from(classes);
    expect(rows.every((c) => c.branchId === f.branch.id)).toBe(true);
  });

  it("자기 반에 학생을 넣으면 보호자 번호와 수강이 함께 생긴다", async () => {
    const classId = await createOwnClass(
      f.me,
      { name: "중1 수요반", grade: "중1", weekday: 3, track: "독해반" },
      f.db,
    );
    await addStudentToClass(
      f.me,
      classId,
      {
        name: "김가나",
        guardianPhone: "010-0000-0001",
        guardianRelation: "모",
      },
      f.db,
    );
    const [student] = await f.db.select().from(students);
    expect(student).toMatchObject({
      name: "김가나",
      givenName: "가나",
      grade: "중1",
    });
    const [guardian] = await f.db.select().from(guardians);
    expect(guardian).toMatchObject({ relation: "모", isPrimary: true });
    expect(guardian!.phone.replace(/\D/g, "")).toBe("01000000001");
    expect(await f.db.select().from(enrollments)).toHaveLength(1);
    const scope = { ...f.me, classIds: [classId] } as Scope;
    expect(await listStudents(scope, { classId }, f.db)).toHaveLength(1);
  });

  it("같은 반에 같은 이름은 막고, 번호 형식이 틀리면 알려 준다", async () => {
    const classId = await createOwnClass(
      f.me,
      { name: "중1 수요반", weekday: 3, track: "독해반" },
      f.db,
    );
    await addStudentToClass(f.me, classId, { name: "김가나" }, f.db);
    await expect(
      addStudentToClass(f.me, classId, { name: "김가나" }, f.db),
    ).rejects.toThrow("같은 이름");
    await expect(
      addStudentToClass(
        f.me,
        classId,
        { name: "이다라", guardianPhone: "12345" },
        f.db,
      ),
    ).rejects.toThrow("휴대폰 번호 형식");
  });

  it("어느 요일 반이든, 넣은 학생이 가장 최근 수업 기록에 바로 보인다", async () => {
    for (let weekday = 0; weekday < 7; weekday++) {
      const classId = await createOwnClass(
        f.me,
        { name: `요일${weekday}반`, weekday, track: "독해반" },
        f.db,
      );
      await addStudentToClass(f.me, classId, { name: "김가나" }, f.db);
      const scope = { ...f.me, classIds: [classId] } as Scope;
      const date = toDateOnly(
        classDatesAround(weekday, todayInSeoul(), 0, 0)[0]!,
      );
      const weekId = await ensureWeek(scope, classId, date, f.db);
      const board = await getWeekBoard(scope, weekId, f.db);
      expect(board.students).toHaveLength(1);
    }
  });

  it("담당이 아닌 반에는 학생을 넣지 못한다", async () => {
    const classId = await createOwnClass(
      f.me,
      { name: "중1 수요반", weekday: 3, track: "독해반" },
      f.db,
    );
    await expect(
      addStudentToClass(f.other, classId, { name: "김가나" }, f.db),
    ).rejects.toThrow();
    expect(await f.db.select().from(students)).toHaveLength(0);
  });
});

describe("강사의 학생 수정", () => {
  let f: Awaited<ReturnType<typeof setup>>;
  let classId: string;
  let studentId: string;
  const input = { name: "김가다", grade: "중2", school: "" };

  beforeEach(async () => {
    f = await setup();
    classId = await createOwnClass(
      f.me,
      { name: "중1반", grade: "중1", weekday: 6, track: "논리반" },
      f.db,
    );
    studentId = await addStudentToClass(
      f.me,
      classId,
      { name: "김가나", school: "가나중", guardianPhone: "010-0000-0001" },
      f.db,
    );
  });

  it("이름, 학년, 학교를 고치고 호칭도 새 이름을 따른다. 빈 번호는 그대로 둔다", async () => {
    await updateOwnStudent(
      f.me,
      classId,
      studentId,
      { ...input, givenName: "가나" },
      f.db,
    );
    const [row] = await f.db.select().from(students);
    expect(row).toMatchObject({
      name: "김가다",
      givenName: "가다",
      grade: "중2",
      school: null,
    });
    const [guardian] = await f.db.select().from(guardians);
    expect(guardian!.phone).toContain("0001");
  });

  it("번호를 넣으면 보호자를 새로 만들지 않고 바꾼다", async () => {
    await updateOwnStudent(
      f.me,
      classId,
      studentId,
      { ...input, guardianPhone: "010-0000-0002" },
      f.db,
    );
    const rows = await f.db.select().from(guardians);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.phone).toContain("0002");
  });

  it("담당이 아닌 강사는 고칠 수 없다", async () => {
    await expect(
      updateOwnStudent(f.other, classId, studentId, input, f.db),
    ).rejects.toThrow();
  });

  it("다른 강사 반에도 다니는 학생은 고칠 수 없다", async () => {
    const otherClass = await createOwnClass(
      f.other,
      { name: "다른반", grade: "중1", weekday: 1, track: "독해반" },
      f.db,
    );
    await f.db
      .insert(enrollments)
      .values({ studentId, classId: otherClass, startDate: "2026-12-26" });
    await expect(
      updateOwnStudent(f.me, classId, studentId, input, f.db),
    ).rejects.toThrow("다른 강사의 반");
  });
});
