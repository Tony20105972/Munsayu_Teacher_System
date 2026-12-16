// pnpm db:seed — fixtures/의 가짜 데이터를 로컬 DB에 넣는다.
// 가짜 지점 1개 + 직원 3명(본사/지점장/강사)을 만들고, 클래스데이 샘플 엑셀을
// admin/roster-import와 같은 파싱/분류 규칙으로 반 4개 + 학생 8명을 넣는다.
// (admin/roster-import의 previewCourses/applyCourses는 @/server/db/client를 거쳐
//  "server-only"를 불러오므로 일반 node 스크립트에서는 직접 쓸 수 없다. 같은 분류
//  함수를 쓰고 적용만 이 스크립트에서 직접 한다.)
import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });

import { readFile } from "node:fs/promises";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { splitGivenName } from "../src/lib/korean-name";
import { config } from "../src/server/config";
import {
  assessmentResults,
  assessments,
  assignmentStatus,
  assignments,
  branches,
  classWeeks,
  classes,
  enrollments,
  feedbackDrafts,
  guardians,
  lessonRecords,
  mediaAssets,
  shareLinks,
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

type Db = ReturnType<typeof drizzle>;

// 주간 리포트 /ui-check용: 승인된 주간 피드백 + 사진 3단계 + 공유 링크 하나를 만든다.
// server-only 모듈(report/weekly.ts, media/actions.ts 등)은 일반 node 스크립트에서
// 못 불러오므로(위 주석과 같은 이유) 같은 규칙을 이 스크립트에서 직접 구현한다.
async function seedWeeklyReportDemo(
  db: Db,
  input: {
    branchId: string;
    classId: string;
    studentId: string;
    teacherStaffId: string;
  },
) {
  const { branchId, classId, studentId, teacherStaffId } = input;

  async function ensureWeek(
    date: string,
    info: { topic?: string; topicNote?: string; homeQuestion?: string } = {},
  ) {
    const [existing] = await db
      .select({ id: classWeeks.id })
      .from(classWeeks)
      .where(and(eq(classWeeks.classId, classId), eq(classWeeks.date, date)))
      .limit(1);
    if (existing) {
      // 다른 작업(수업 기록 등)이 같은 반/날짜에 먼저 빈 주차를 만들어 뒀을 수 있어,
      // 이 시드가 수업 주제/질문을 줬다면 그 값으로 채워 둔다 (기존 값은 건드리지 않음)
      if (info.topic || info.topicNote || info.homeQuestion) {
        await db
          .update(classWeeks)
          .set({
            topic: info.topic,
            topicNote: info.topicNote,
            homeQuestion: info.homeQuestion,
          })
          .where(eq(classWeeks.id, existing.id));
      }
      return existing.id;
    }
    const [row] = await db
      .insert(classWeeks)
      .values({
        classId,
        date,
        topic: info.topic,
        topicNote: info.topicNote,
        homeQuestion: info.homeQuestion,
      })
      .returning({ id: classWeeks.id });
    return row!.id;
  }

  async function ensureLessonRecord(weekId: string) {
    const [existing] = await db
      .select({ id: lessonRecords.id })
      .from(lessonRecords)
      .where(
        and(
          eq(lessonRecords.classWeekId, weekId),
          eq(lessonRecords.studentId, studentId),
        ),
      )
      .limit(1);
    if (existing) return existing.id;
    const [row] = await db
      .insert(lessonRecords)
      .values({
        classWeekId: weekId,
        studentId,
        attendance: "present",
        memo: "집중해서 수업에 참여함",
        updatedBy: teacherStaffId,
      })
      .returning({ id: lessonRecords.id });
    return row!.id;
  }

  async function ensureVocabScore(weekId: string, score: number) {
    const [existingAssessment] = await db
      .select({ id: assessments.id })
      .from(assessments)
      .where(
        and(eq(assessments.classWeekId, weekId), eq(assessments.kind, "vocab")),
      )
      .limit(1);
    const assessmentId = existingAssessment
      ? existingAssessment.id
      : (
          await db
            .insert(assessments)
            .values({ classWeekId: weekId, kind: "vocab", maxScore: "20" })
            .returning({ id: assessments.id })
        )[0]!.id;

    const [existingResult] = await db
      .select({ id: assessmentResults.id })
      .from(assessmentResults)
      .where(
        and(
          eq(assessmentResults.assessmentId, assessmentId),
          eq(assessmentResults.studentId, studentId),
        ),
      )
      .limit(1);
    if (!existingResult) {
      await db.insert(assessmentResults).values({
        assessmentId,
        studentId,
        score: String(score),
        updatedBy: teacherStaffId,
      });
    }
  }

  async function ensureAssignment(
    weekId: string,
    dueDate: string,
    title: string,
    done: boolean,
  ) {
    const [existing] = await db
      .select({ id: assignments.id })
      .from(assignments)
      .where(
        and(
          eq(assignments.classId, classId),
          eq(assignments.dueDate, dueDate),
          eq(assignments.title, title),
        ),
      )
      .limit(1);
    const assignmentId = existing
      ? existing.id
      : (
          await db
            .insert(assignments)
            .values({
              classId,
              assignedWeekId: weekId,
              dueDate,
              kind: "exercise",
              title,
              createdBy: teacherStaffId,
            })
            .returning({ id: assignments.id })
        )[0]!.id;

    const [existingStatus] = await db
      .select({ assignmentId: assignmentStatus.assignmentId })
      .from(assignmentStatus)
      .where(
        and(
          eq(assignmentStatus.assignmentId, assignmentId),
          eq(assignmentStatus.studentId, studentId),
        ),
      )
      .limit(1);
    if (!existingStatus) {
      await db.insert(assignmentStatus).values({
        assignmentId,
        studentId,
        done,
        checkedBy: teacherStaffId,
        checkedAt: done ? new Date() : null,
      });
    }
  }

  async function ensureApprovedDraft(
    recordId: string,
    text: { strength: string; improve: string; comment: string },
  ) {
    const [existing] = await db
      .select()
      .from(feedbackDrafts)
      .where(eq(feedbackDrafts.lessonRecordId, recordId))
      .limit(1);
    if (existing) {
      if (existing.status === "approved") return existing.id;
      await db
        .update(feedbackDrafts)
        .set({
          status: "approved",
          approvedBy: teacherStaffId,
          approvedAt: new Date(),
          writtenBy: teacherStaffId,
          finalStrength: text.strength,
          finalImprove: text.improve,
          finalComment: text.comment,
        })
        .where(eq(feedbackDrafts.id, existing.id));
      return existing.id;
    }
    const [row] = await db
      .insert(feedbackDrafts)
      .values({
        lessonRecordId: recordId,
        finalStrength: text.strength,
        finalImprove: text.improve,
        finalComment: text.comment,
        status: "approved",
        writtenBy: teacherStaffId,
        approvedBy: teacherStaffId,
        approvedAt: new Date(),
      })
      .returning({ id: feedbackDrafts.id });
    return row!.id;
  }

  async function makeImage(label: string, bg: string): Promise<Buffer> {
    const svg = `<svg width="900" height="1200" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="${bg}"/>
      <text x="50%" y="50%" font-size="56" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" fill="#1a1a1a">${label}</text>
    </svg>`;
    return sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
  }

  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
  const storage = sb.storage.from(process.env.MEDIA_BUCKET!);

  async function ensureMedia(
    weekId: string,
    opts: {
      kind: "correction" | "worksheet" | "board" | "other";
      stage?: "draft" | "marked" | "final";
      label: string;
      bg: string;
      correctionNotes?: string[];
      perStudent: boolean;
    },
  ) {
    const [existing] = await db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(
        and(
          eq(mediaAssets.classWeekId, weekId),
          eq(mediaAssets.kind, opts.kind),
          opts.stage
            ? eq(mediaAssets.stage, opts.stage)
            : isNull(mediaAssets.stage),
          opts.perStudent
            ? eq(mediaAssets.studentId, studentId)
            : isNull(mediaAssets.studentId),
        ),
      )
      .limit(1);
    if (existing) return;

    const original = await makeImage(opts.label, opts.bg);
    const meta = await sharp(original).metadata();
    const display = await sharp(original)
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 80 })
      .toBuffer();
    const thumb = await sharp(original)
      .resize({
        width: 480,
        height: 480,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 70 })
      .toBuffer();

    const assetId = randomUUID();
    const keyOriginal = `media/${branchId}/${assetId}/orig.jpg`;
    const keyDisplay = `media/${branchId}/${assetId}/display.webp`;
    const keyThumb = `media/${branchId}/${assetId}/thumb.webp`;

    const uploads: Array<[string, Buffer, string]> = [
      [keyOriginal, original, "image/jpeg"],
      [keyDisplay, display, "image/webp"],
      [keyThumb, thumb, "image/webp"],
    ];
    for (const [key, body, contentType] of uploads) {
      const { error } = await storage.upload(key, body, {
        contentType,
        upsert: true,
      });
      if (error) throw error;
    }

    await db.insert(mediaAssets).values({
      id: assetId,
      branchId,
      classId,
      classWeekId: weekId,
      studentId: opts.perStudent ? studentId : null,
      kind: opts.kind,
      stage: opts.stage ?? null,
      keyOriginal,
      keyDisplay,
      keyThumb,
      width: meta.width ?? 900,
      height: meta.height ?? 1200,
      bytes: original.byteLength,
      correctionNotes: opts.correctionNotes ?? [],
      uploadedBy: teacherStaffId,
    });
  }

  // 지난 주: 어휘 비교("오름")용 기록만
  const prevWeekId = await ensureWeek("2026-12-05");
  await ensureVocabScore(prevWeekId, 10); // 50%

  // 이번 주: 리포트에 실제로 나갈 주
  const weekId = await ensureWeek("2026-12-12", {
    topic: "비교와 대조 글쓰기",
    topicNote: "두 대상을 견주어 쓰는 문단 구조를 연습했습니다.",
    homeQuestion: "이번 주에 비교해서 설명하고 싶은 두 가지는 무엇인가요?",
  });
  await ensureVocabScore(weekId, 16); // 80%, 지난주 대비 오름
  const recordId = await ensureLessonRecord(weekId);

  await ensureAssignment(weekId, "2026-12-12", "비교 문단 쓰기", true);
  await ensureAssignment(weekId, "2026-12-12", "어휘 노트 정리", true);
  await ensureAssignment(weekId, "2026-12-12", "읽기 자료 요약", false);

  const draftId = await ensureApprovedDraft(recordId, {
    strength: "{호칭}은 비교 문단의 구조를 정확히 이해하고 썼습니다",
    improve: "{호칭}이 문장을 조금 더 짧게 끊어 쓰면 좋겠습니다",
    comment:
      "이번 주에는 비교와 대조 글쓰기를 배웠습니다.\n\n스스로 고쳐 쓰는 과정에서 많이 좋아졌습니다.",
  });

  await ensureMedia(weekId, {
    kind: "correction",
    stage: "draft",
    label: "초고",
    bg: "#eef2ff",
    perStudent: true,
  });
  await ensureMedia(weekId, {
    kind: "correction",
    stage: "marked",
    label: "첨삭",
    bg: "#fef3c7",
    perStudent: true,
    correctionNotes: ["문장을 짧게 끊어보기", "접속어 중복 확인"],
  });
  await ensureMedia(weekId, {
    kind: "correction",
    stage: "final",
    label: "고쳐 쓴 글",
    bg: "#dcfce7",
    perStudent: true,
  });
  await ensureMedia(weekId, {
    kind: "worksheet",
    label: "활동지",
    bg: "#e0f2fe",
    perStudent: false,
  });
  await ensureMedia(weekId, {
    kind: "board",
    label: "판서",
    bg: "#fae8ff",
    perStudent: false,
  });

  const token = randomBytes(config.share.tokenBytes).toString("base64url");
  const tokenHash = createHmac("sha256", process.env.TOKEN_PEPPER!)
    .update(token)
    .digest("hex");
  const expiresAt = new Date(
    Date.now() + config.share.expiresInDays * 24 * 60 * 60 * 1000,
  );
  await db.insert(shareLinks).values({
    targetType: "weekly",
    targetId: draftId,
    studentId,
    tokenHash,
    expiresAt,
    createdBy: teacherStaffId,
  });

  console.log(`주간 리포트 시드: draftId=${draftId}`);
  console.log(`강사 미리보기: /t/preview/weekly/${draftId} (로그인 필요)`);
  console.log(`학부모 링크(토큰 1회만 출력): /r/${token}`);
}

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
    const coursesParsed = await parseSheet(coursesBuffer, {
      sheet: "과정 현황",
      headerRow: 1,
    });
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
    const rosterParsed = await parseSheet(rosterBuffer, {
      sheet: "학생명부",
      headerRow: 1,
    });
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

    // 주간 리포트 /ui-check용 시드: 강사 담당 반에 등록된 학생 한 명으로
    if (teacherClassId) {
      const [demoStudent] = await db
        .select({ id: students.id })
        .from(students)
        .innerJoin(
          enrollments,
          and(
            eq(enrollments.studentId, students.id),
            isNull(enrollments.endDate),
          ),
        )
        .where(eq(enrollments.classId, teacherClassId))
        .limit(1);
      if (demoStudent) {
        await seedWeeklyReportDemo(db, {
          branchId,
          classId: teacherClassId,
          studentId: demoStudent.id,
          teacherStaffId,
        });
      }
    }
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
