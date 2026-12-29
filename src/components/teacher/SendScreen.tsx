"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  markSentAction,
  sendHandoffAction,
} from "@/app/(teacher)/t/send/actions";
import styles from "./send-screen.module.css";

const CHECKLIST = [
  "클래스데이 '개별 문자 일괄 발송'에 엑셀 올리기",
  "'주간 학습 리포트' 문안 선택, 변수 칸 맞는지 확인",
  "내 휴대폰으로 테스트 1건 보내고 링크 열어 보기",
  "전체 발송",
];

type ExcludedStudent = { studentId: string; name: string; reasonLabel: string };
type Batch = {
  id: string;
  rowCount: number;
  exportedAt: string;
  sentMarkedAt: string | null;
};
type HistoryWeek = {
  weekId: string;
  label: string;
  rowCount: number | null;
  viewRate: number | null;
  exportedAt: string | null;
  sent: boolean;
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${month}/${day} ${hh}:${mm}`;
}

export function SendScreen({
  weekId,
  eligible,
  excluded,
  duplicateWarning,
  batch,
  linkExpiry,
  history,
  recipients,
  handoffs,
}: {
  weekId: string;
  recipients: { id: string; name: string; role: string }[];
  handoffs: { recipientName: string; sentAt: string }[];
  eligible: { studentId: string; name: string }[];
  excluded: ExcludedStudent[];
  duplicateWarning: boolean;
  batch: Batch | null;
  linkExpiry: { days: number; dateLabel: string };
  history: HistoryWeek[];
}) {
  const router = useRouter();
  const [checks, setChecks] = useState([false, false, false, false]);
  const [downloaded, setDownloaded] = useState(duplicateWarning);
  const [marking, setMarking] = useState(false);

  const [recipientId, setRecipientId] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);

  const allChecked = checks.every(Boolean);
  const sent =
    batch?.sentMarkedAt !== null && batch?.sentMarkedAt !== undefined;
  const canMarkSent = allChecked && downloaded && !!batch && !sent;

  function toggleCheck(i: number) {
    setChecks((prev) => prev.map((v, idx) => (idx === i ? !v : v)));
  }

  function handleDownloadClick() {
    setDownloaded(true);
    setTimeout(() => router.refresh(), 800);
  }

  async function handleHandoff() {
    setSending(true);
    setSendError(false);
    try {
      await sendHandoffAction(weekId, recipientId);
      router.refresh();
    } catch {
      setSendError(true);
    }
    setSending(false);
  }

  async function handleMarkSent() {
    if (!batch) return;
    setMarking(true);
    await markSentAction(batch.id);
    setMarking(false);
    router.refresh();
  }

  return (
    <section>
      <h1 className={styles.title}>내보내기와 발송</h1>
      <p className={styles.lead}>
        COSMO는 직접 문자를 보내지 않습니다. 엑셀을 내려받아 클래스데이 개별
        문자 일괄 발송에 올립니다.
      </p>

      {duplicateWarning && (
        <div className={styles.warnbox}>
          이번 주 엑셀을 이미 내려받았습니다. 기록을 고쳤다면 다시 내려받아 새
          파일을 올리세요. 이미 보낸 학생에게 두 번 보내지 않도록 확인하세요.
        </div>
      )}
      {excluded.length > 0 && (
        <div className={styles.hintbox}>
          아직 승인하지 않은 학생이 있습니다. 지금 내려받으면 승인된 학생만
          들어갑니다. <Link href="/t/review">검토하러 가기</Link>
        </div>
      )}

      <div className={styles.statGrid}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>보낼 학생 (승인 완료)</div>
          <div className={styles.statNum}>
            {eligible.length}
            <small>명</small>
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>이번 주 제외</div>
          <div className={styles.statNum}>
            {excluded.length}
            <small>명</small>
          </div>
          {excluded.length > 0 && (
            <div className={styles.statSub}>
              {excluded.map((e) => `${e.name}(${e.reasonLabel})`).join(", ")}
            </div>
          )}
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>링크 열람 기한</div>
          <div className={styles.statNum} style={{ fontSize: 20 }}>
            {linkExpiry.days}일
          </div>
          <div className={styles.statSub}>{linkExpiry.dateLabel}까지</div>
        </div>
      </div>

      <div className={styles.grid2}>
        <div className={styles.card}>
          <h2 className={styles.cardHead}>1. 엑셀 내려받기</h2>
          <p className={`${styles.muted} ${styles.small}`}>
            A열 이름, B열 휴대폰, C열부터 학생명, 주차, 어휘, 과제, 강점,
            보완점, 링크가 들어갑니다. 클래스데이 원본 양식 그대로입니다.
          </p>
          <a
            href={`/t/send/${weekId}/export`}
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={handleDownloadClick}
          >
            {duplicateWarning
              ? "지금 기록으로 다시 내려받기"
              : "클래스데이용 엑셀 내려받기"}
          </a>
        </div>

        <div className={styles.card}>
          <h2 className={styles.cardHead}>2. 클래스데이에서 보내기</h2>
          <div className={styles.chkList}>
            {CHECKLIST.map((label, i) => (
              <label key={label} className={styles.chk}>
                <input
                  type="checkbox"
                  checked={checks[i]}
                  onChange={() => toggleCheck(i)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnOk}`}
            disabled={!canMarkSent || marking}
            onClick={handleMarkSent}
          >
            발송 완료로 표시
          </button>
          {sent && (
            <p className={styles.sentNotice}>
              발송 완료로 기록했습니다. 열람 현황이 홈에 표시됩니다.
            </p>
          )}
        </div>
      </div>

      {recipients.length > 0 && (
        <div className={styles.card}>
          <h2 className={styles.cardHead}>본사나 지점장에게 맡기기</h2>
          <p className={`${styles.muted} ${styles.small}`}>
            받은 사람이 COSMO에서 엑셀을 내려받아 문자를 보냅니다. 맡긴 뒤에는
            직접 보내지 마세요.
          </p>
          <select
            aria-label="받는 사람"
            value={recipientId}
            onChange={(e) => setRecipientId(e.target.value)}
          >
            <option value="">받는 사람 선택</option>
            {recipients.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.role === "hq_admin" ? "본사" : "지점장"})
              </option>
            ))}
          </select>{" "}
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            disabled={!recipientId || sending || eligible.length === 0}
            onClick={handleHandoff}
          >
            보내기
          </button>
          {sendError && (
            <p role="alert">보내지 못했습니다. 다시 시도해 주세요.</p>
          )}
          {handoffs.map((h) => (
            <p key={h.recipientName + h.sentAt} className={styles.sentNotice}>
              {h.recipientName}님에게 보냄 {formatDateTime(h.sentAt)}
            </p>
          ))}
        </div>
      )}

      <div className={styles.card}>
        <h2 className={styles.cardHead}>발송 이력</h2>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>주차</th>
                <th>내보낸 때</th>
                <th>인원</th>
                <th>상태</th>
                <th>열람률</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.weekId}>
                  <td>
                    <Link href={`/t/send/${h.weekId}`}>{h.label}</Link>
                  </td>
                  <td>{h.exportedAt ? formatDateTime(h.exportedAt) : "-"}</td>
                  <td>{h.rowCount}명</td>
                  <td>
                    <span className={h.sent ? styles.pillOk : styles.pillWait}>
                      {h.sent ? "발송 완료" : "내보냄 (발송 확인 전)"}
                    </span>
                  </td>
                  <td>
                    {h.viewRate === null
                      ? "-"
                      : `${Math.round(h.viewRate * 100)}%`}
                  </td>
                </tr>
              ))}
              {history.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.muted}>
                    아직 내보낸 적이 없습니다.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
