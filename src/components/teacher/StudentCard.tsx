"use client";

import { useRef, useState } from "react";
import {
  saveRecordAction,
  setScoreAction,
  toggleAssignmentAction,
} from "@/app/(teacher)/t/record/actions";
import { useSaveStatus } from "./SaveStatusProvider";
import styles from "./record-screen.module.css";

type Attendance = "present" | "late" | "absent";

const ATTENDANCE_OPTIONS: { value: Attendance; label: string }[] = [
  { value: "present", label: "출석" },
  { value: "late", label: "지각" },
  { value: "absent", label: "결석" },
];

type AssessmentKind = "vocab" | "reading" | "writing";
const ASSESSMENT_LABEL: Record<AssessmentKind, string> = {
  vocab: "어휘 시험",
  reading: "독해 평가",
  writing: "논술 평가",
};

export function StudentCard({
  weekId,
  student,
  assessments,
}: {
  weekId: string;
  student: {
    id: string;
    name: string;
    attendance: string | null;
    memo: string;
    scores: Record<string, number>;
    dueAssignments: { id: string; title: string; done: boolean }[];
  };
  assessments: { id: string; kind: AssessmentKind; maxScore: number }[];
}) {
  const { run } = useSaveStatus();
  const [attendance, setAttendance] = useState<Attendance>(
    (student.attendance as Attendance | null) ?? "present",
  );
  const [memo, setMemo] = useState(student.memo);
  const [scores, setScores] = useState<Record<string, string>>(
    Object.fromEntries(
      assessments.map((a) => [
        a.id,
        student.scores[a.id] !== undefined ? String(student.scores[a.id]) : "",
      ]),
    ),
  );
  const [done, setDone] = useState<Record<string, boolean>>(
    Object.fromEntries(student.dueAssignments.map((a) => [a.id, a.done])),
  );
  const memoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scoreTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  function changeAttendance(next: Attendance) {
    setAttendance(next);
    run(() => saveRecordAction(weekId, student.id, { attendance: next }));
  }

  function changeMemo(next: string) {
    setMemo(next);
    if (memoTimer.current) clearTimeout(memoTimer.current);
    memoTimer.current = setTimeout(() => {
      run(() => saveRecordAction(weekId, student.id, { memo: next }));
    }, 600);
  }

  function changeScore(assessmentId: string, next: string) {
    setScores((prev) => ({ ...prev, [assessmentId]: next }));
    if (scoreTimers.current[assessmentId]) {
      clearTimeout(scoreTimers.current[assessmentId]);
    }
    scoreTimers.current[assessmentId] = setTimeout(() => {
      run(() =>
        setScoreAction(
          assessmentId,
          student.id,
          next === "" ? null : Number(next),
        ),
      );
    }, 600);
  }

  function toggleAssignment(assignmentId: string) {
    const next = !done[assignmentId];
    setDone((prev) => ({ ...prev, [assignmentId]: next }));
    run(() => toggleAssignmentAction(assignmentId, student.id, next));
  }

  const filled = attendance === "absent" || memo.trim().length > 0;

  return (
    <div className={styles.stu}>
      <div className={styles.stuHd}>
        <span className={styles.nm}>{student.name}</span>
        <div className={styles.seg}>
          {ATTENDANCE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={
                attendance === opt.value
                  ? `${styles.segBtn} ${styles.segOn}`
                  : styles.segBtn
              }
              onClick={() => changeAttendance(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span style={{ flex: 1 }} />
        <span className={filled ? styles.pillOk : styles.pillWait}>
          {filled ? "입력됨" : "메모 필요"}
        </span>
      </div>
      {attendance === "absent" ? (
        <p className={styles.muted}>
          결석한 주는 리포트를 보내지 않고, 월간 집계에서 기록 없는 주로
          처리됩니다.
        </p>
      ) : (
        <div className={styles.stuGrid}>
          {assessments.map((a) => (
            <div className={styles.field} key={a.id}>
              <span className={styles.label}>{ASSESSMENT_LABEL[a.kind]}</span>
              <div className={styles.score}>
                <input
                  className={styles.input}
                  type="number"
                  min={0}
                  max={a.maxScore}
                  value={scores[a.id] ?? ""}
                  onChange={(e) => changeScore(a.id, e.target.value)}
                />
                <span className={styles.muted}>/ {a.maxScore}</span>
              </div>
            </div>
          ))}
          {student.dueAssignments.length > 0 ? (
            <div className={styles.field}>
              <span className={styles.label}>마감 과제</span>
              <div className={styles.hwc}>
                {student.dueAssignments.map((a) => (
                  <label key={a.id}>
                    <input
                      type="checkbox"
                      checked={done[a.id] ?? a.done}
                      onChange={() => toggleAssignment(a.id)}
                    />
                    {a.title}
                  </label>
                ))}
              </div>
            </div>
          ) : null}
          <div className={`${styles.field} ${styles.memo}`}>
            <label className={styles.label} htmlFor={`memo-${student.id}`}>
              관찰 메모 (짧게 써도 됩니다)
            </label>
            <textarea
              id={`memo-${student.id}`}
              className={styles.textarea}
              placeholder="예: 근거를 책에서 찾음. 반대 의견에 바로 반박함."
              value={memo}
              onChange={(e) => changeMemo(e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
