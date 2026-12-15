"use client";

import { useState } from "react";
import styles from "./students-table.module.css";

const STATUS_LABELS: Record<string, string> = {
  enrolled: "재원",
  paused: "휴원",
  left: "퇴원",
};

type StudentRow = {
  id: string;
  name: string;
  givenName: string;
  grade: string;
  school: string | null;
  status: string;
  guardianPhone: string | null;
};

type GuardianRow = {
  id: string;
  name: string | null;
  relation: string | null;
  phone: string;
  isPrimary: boolean;
};

export function StudentsTable({
  students,
  guardiansByStudent,
  classLabel,
}: {
  students: StudentRow[];
  guardiansByStudent: Record<string, GuardianRow[]>;
  classLabel: string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = students.find((s) => s.id === selectedId) ?? null;

  return (
    <div className={styles.layout}>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>학생</th>
              <th>보호자 연락처</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            {students.map((row) => (
              <tr
                key={row.id}
                onClick={() => setSelectedId(row.id)}
                aria-current={row.id === selectedId ? "true" : undefined}
                className={row.id === selectedId ? styles.rowOn : styles.row}
              >
                <td>
                  {row.name}
                  <span className={styles.grade}>{row.grade}</span>
                </td>
                <td>{row.guardianPhone ?? "-"}</td>
                <td>{STATUS_LABELS[row.status] ?? row.status}</td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr>
                <td colSpan={3}>등록된 학생이 없습니다.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <>
          <div
            className={styles.backdrop}
            onClick={() => setSelectedId(null)}
          />
          <aside className={styles.drawer}>
            <div className={styles.drawerHead}>
              <h2>{selected.name}</h2>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className={styles.closeButton}
                aria-label="닫기"
              >
                닫기
              </button>
            </div>

            <dl className={styles.infoList}>
              <dt>학년</dt>
              <dd>{selected.grade}</dd>
              <dt>학교</dt>
              <dd>{selected.school ?? "-"}</dd>
              <dt>상태</dt>
              <dd>{STATUS_LABELS[selected.status] ?? selected.status}</dd>
              <dt>수강 반</dt>
              <dd>{classLabel}</dd>
            </dl>

            <h3 className={styles.sectionTitle}>보호자</h3>
            <ul className={styles.guardianList}>
              {(guardiansByStudent[selected.id] ?? []).map((g) => (
                <li key={g.id}>
                  <span>{g.name ?? "-"}</span>
                  <span className={styles.guardianRelation}>
                    {g.relation ?? "-"}
                    {g.isPrimary ? " (주 보호자)" : ""}
                  </span>
                  <span>{g.phone}</span>
                </li>
              ))}
              {(guardiansByStudent[selected.id] ?? []).length === 0 && (
                <li>등록된 보호자가 없습니다.</li>
              )}
            </ul>
          </aside>
        </>
      )}
    </div>
  );
}
