"use client";

import { useState } from "react";
import { VocabSpark } from "./VocabSpark";
import styles from "./students-table.module.css";

function formatMonthDay(date: string): string {
  const [, month, day] = date.split("-");
  return `${Number(month)}/${Number(day)}`;
}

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

type VocabPoint = { date: string; percent: number | null };

export function StudentsTable({
  students,
  guardiansByStudent,
  vocabByStudent,
  homeworkRateByStudent,
  classLabel,
}: {
  students: StudentRow[];
  guardiansByStudent: Record<string, GuardianRow[]>;
  vocabByStudent: Record<string, VocabPoint[]>;
  homeworkRateByStudent: Record<string, number | null>;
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
              <th>최근 어휘</th>
              <th>과제 완료율</th>
            </tr>
          </thead>
          <tbody>
            {students.map((row) => {
              const vocab = vocabByStudent[row.id] ?? [];
              const lastPercent = [...vocab]
                .reverse()
                .find((v) => v.percent !== null)?.percent;
              const hwRate = homeworkRateByStudent[row.id] ?? null;

              return (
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
                  <td>
                    {lastPercent === undefined ? (
                      <span className={styles.muted}>기록 없음</span>
                    ) : (
                      <div className={styles.vocabCell}>
                        <VocabSpark history={vocab} />
                        <span className={styles.vocabPercent}>
                          {lastPercent}%
                        </span>
                      </div>
                    )}
                  </td>
                  <td>
                    {hwRate === null ? (
                      <span className={styles.muted}>과제 없음</span>
                    ) : (
                      <div className={styles.hwRateCell}>
                        <span className={styles.hwBar}>
                          <span
                            className={styles.hwBarFill}
                            style={{ width: `${hwRate}%` }}
                          />
                        </span>
                        <span className={styles.hwRatePercent}>{hwRate}%</span>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {students.length === 0 && (
              <tr>
                <td colSpan={5}>등록된 학생이 없습니다.</td>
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

            <div className={styles.vocabCard}>
              <h3>어휘 성취도 (최근 4주)</h3>
              {(vocabByStudent[selected.id] ?? []).some(
                (v) => v.percent !== null,
              ) ? (
                <>
                  <VocabSpark
                    history={vocabByStudent[selected.id] ?? []}
                    width={312}
                    height={80}
                  />
                  <div className={styles.vocabDates}>
                    {(vocabByStudent[selected.id] ?? []).map((v) => (
                      <span key={v.date}>{formatMonthDay(v.date)}</span>
                    ))}
                  </div>
                </>
              ) : (
                <p className={styles.muted}>기록이 없습니다.</p>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
