"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  createCommonAssignmentAction,
  createPersonalAssignmentAction,
  toggleHomeworkAction,
  updateAssignmentTitleAction,
} from "@/app/(teacher)/t/homework/actions";
import { useSaveStatus } from "./SaveStatusProvider";
import styles from "./homework-screen.module.css";

type Assignment = { id: string; title: string };
type PersonalAssignment = Assignment & {
  studentId: string;
  studentName: string;
};
type MatrixRow = {
  studentId: string;
  name: string;
  personal: Assignment | null;
};

export function HomeworkBoard({
  classId,
  weekId,
  nextDueDate,
  thisLabel,
  nextLabel,
  students,
  commonAssigned,
  personalAssigned,
  commonDueCols,
  matrixRows,
  initialDone,
}: {
  classId: string;
  weekId: string;
  nextDueDate: string;
  thisLabel: string;
  nextLabel: string;
  students: { id: string; name: string }[];
  commonAssigned: Assignment[];
  personalAssigned: PersonalAssignment[];
  commonDueCols: Assignment[];
  matrixRows: MatrixRow[];
  initialDone: Record<string, boolean>;
}) {
  const router = useRouter();
  const { run } = useSaveStatus();

  const [newCommonTitle, setNewCommonTitle] = useState("");
  const [newPersonalStudentId, setNewPersonalStudentId] = useState(
    students[0]?.id ?? "",
  );
  const [newPersonalTitle, setNewPersonalTitle] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [done, setDone] = useState<Record<string, boolean>>(initialDone);

  function addCommon() {
    const title = newCommonTitle.trim();
    if (!title) {
      return;
    }
    setNewCommonTitle("");
    run(async () => {
      await createCommonAssignmentAction(classId, weekId, nextDueDate, title);
      router.refresh();
    });
  }

  function addPersonal() {
    const title = newPersonalTitle.trim();
    if (!title || !newPersonalStudentId) {
      return;
    }
    setNewPersonalTitle("");
    run(async () => {
      await createPersonalAssignmentAction(
        classId,
        weekId,
        nextDueDate,
        newPersonalStudentId,
        title,
      );
      router.refresh();
    });
  }

  function startEdit(id: string, title: string) {
    setEditingId(id);
    setEditTitle(title);
  }

  function saveEdit(id: string) {
    const title = editTitle.trim();
    setEditingId(null);
    if (!title) {
      return;
    }
    run(async () => {
      await updateAssignmentTitleAction(id, title);
      router.refresh();
    });
  }

  function toggleCell(assignmentId: string, studentId: string) {
    const key = `${assignmentId}:${studentId}`;
    const next = !done[key];
    setDone((prev) => ({ ...prev, [key]: next }));
    run(() => toggleHomeworkAction(assignmentId, studentId, next));
  }

  const hasDue = commonDueCols.length > 0 || matrixRows.some((r) => r.personal);

  return (
    <>
      <div className={styles.grid2}>
        <HomeworkCard
          title="반 공통 과제"
          badge={`${thisLabel} → ${nextLabel}`}
        >
          {commonAssigned.length === 0 ? (
            <p className={styles.muted}>아직 낸 과제가 없습니다</p>
          ) : (
            commonAssigned.map((a) => (
              <div key={a.id} className={styles.todo}>
                <span className={styles.pill}>기타</span>
                {editingId === a.id ? (
                  <input
                    className={`${styles.input} ${styles.title}`}
                    value={editTitle}
                    autoFocus
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={() => saveEdit(a.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveEdit(a.id);
                    }}
                  />
                ) : (
                  <span className={styles.title}>{a.title}</span>
                )}
                <button
                  type="button"
                  className={styles.addBtn}
                  onClick={() =>
                    editingId === a.id
                      ? saveEdit(a.id)
                      : startEdit(a.id, a.title)
                  }
                >
                  {editingId === a.id ? "저장" : "수정"}
                </button>
              </div>
            ))
          )}
          <div className={styles.addRow}>
            <input
              className={styles.input}
              style={{ flex: 1 }}
              placeholder="과제 추가 (예: 『노인과 바다』 1~3장 읽기)"
              value={newCommonTitle}
              onChange={(e) => setNewCommonTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addCommon();
              }}
            />
            <button type="button" className={styles.addBtn} onClick={addCommon}>
              추가
            </button>
          </div>
        </HomeworkCard>

        <HomeworkCard title="학생별 과제">
          {personalAssigned.length === 0 ? (
            <p className={styles.muted}>아직 낸 과제가 없습니다</p>
          ) : (
            personalAssigned.map((a) => (
              <div key={a.id} className={styles.todo}>
                <span className={styles.pill}>기타</span>
                <span className={styles.name}>{a.studentName}</span>
                {editingId === a.id ? (
                  <input
                    className={`${styles.input} ${styles.title}`}
                    value={editTitle}
                    autoFocus
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={() => saveEdit(a.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveEdit(a.id);
                    }}
                  />
                ) : (
                  <span className={styles.title}>{a.title}</span>
                )}
                <button
                  type="button"
                  className={styles.addBtn}
                  onClick={() =>
                    editingId === a.id
                      ? saveEdit(a.id)
                      : startEdit(a.id, a.title)
                  }
                >
                  {editingId === a.id ? "저장" : "수정"}
                </button>
              </div>
            ))
          )}
          {students.length > 0 ? (
            <div className={styles.addRow}>
              <select
                className={styles.select}
                value={newPersonalStudentId}
                onChange={(e) => setNewPersonalStudentId(e.target.value)}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                className={styles.input}
                style={{ flex: 1 }}
                placeholder="개별 과제"
                value={newPersonalTitle}
                onChange={(e) => setNewPersonalTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addPersonal();
                }}
              />
              <button
                type="button"
                className={styles.addBtn}
                onClick={addPersonal}
              >
                추가
              </button>
            </div>
          ) : null}
        </HomeworkCard>
      </div>

      <HomeworkCard title="완료 체크" badge="칸을 누르면 바뀝니다" wide>
        {!hasDue ? (
          <p className={styles.muted}>이번 주 마감인 과제가 없습니다</p>
        ) : (
          <div className={styles.matrixWrap}>
            <table className={styles.matrix}>
              <thead>
                <tr>
                  <th>학생</th>
                  {commonDueCols.map((c) => (
                    <th key={c.id} className={styles.center}>
                      {c.title}
                    </th>
                  ))}
                  <th className={styles.center}>개별 과제</th>
                  <th className={styles.center}>이번 주</th>
                </tr>
              </thead>
              <tbody>
                {matrixRows.map((row) => {
                  const commonFlags = commonDueCols.map(
                    (c) => done[`${c.id}:${row.studentId}`] ?? false,
                  );
                  const personalDone = row.personal
                    ? (done[`${row.personal.id}:${row.studentId}`] ?? false)
                    : null;
                  const doneCount =
                    commonFlags.filter(Boolean).length + (personalDone ? 1 : 0);
                  const total = commonDueCols.length + (row.personal ? 1 : 0);

                  return (
                    <tr key={row.studentId}>
                      <td>
                        <b>{row.name}</b>
                      </td>
                      {commonDueCols.map((c, i) => (
                        <td key={c.id} className={styles.center}>
                          <button
                            type="button"
                            className={styles.toggleBtn}
                            onClick={() => toggleCell(c.id, row.studentId)}
                          >
                            {commonFlags[i] ? (
                              <span className={styles.okDot}>✓</span>
                            ) : (
                              <span className={styles.noDot} />
                            )}
                          </button>
                        </td>
                      ))}
                      <td className={styles.center}>
                        {row.personal ? (
                          <button
                            type="button"
                            className={styles.toggleBtn}
                            title={row.personal.title}
                            onClick={() =>
                              toggleCell(row.personal!.id, row.studentId)
                            }
                          >
                            {personalDone ? (
                              <span className={styles.okDot}>✓</span>
                            ) : (
                              <span className={styles.noDot} />
                            )}
                          </button>
                        ) : (
                          <span className={styles.muted}>없음</span>
                        )}
                      </td>
                      <td className={styles.center}>
                        <b>
                          {doneCount}/{total}
                        </b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </HomeworkCard>
    </>
  );
}

function HomeworkCard({
  title,
  badge,
  wide,
  children,
}: {
  title: string;
  badge?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={wide ? `${styles.card} ${styles.cardWide}` : styles.card}>
      <div className={styles.cardHead}>
        {title}
        {badge ? <span className={styles.muted}>{badge}</span> : null}
      </div>
      {children}
    </div>
  );
}
