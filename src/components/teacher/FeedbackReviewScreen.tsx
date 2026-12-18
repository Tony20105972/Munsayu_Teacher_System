"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  approveAction,
  approveAllAction,
  copyFromLastWeekAction,
  saveFeedbackAction,
  setReportMediaAction,
  unapproveAction,
} from "@/app/(teacher)/t/review/actions";
import type {
  FeedbackField,
  FeedbackInput,
  FeedbackStatus,
  FeedbackStudentSummary,
  Issue,
  SelectedFeedback,
} from "@/lib/feedback-types";
import { useSaveStatus } from "./SaveStatusProvider";
import styles from "./review-screen.module.css";

const STATUS_LABEL: Record<FeedbackStatus, string> = {
  not_started: "작성 전",
  absent: "결석 (제외)",
  draft: "작성 중",
  needs_fix: "검사 경고",
  approved: "승인됨",
};

const STATUS_CLASS: Record<FeedbackStatus, string> = {
  not_started: styles.pillNone!,
  absent: styles.pillNone!,
  draft: styles.pillWait!,
  needs_fix: styles.pillBad!,
  approved: styles.pillOk!,
};

const FIELD_LABEL: Record<FeedbackField, string> = {
  strength: "강점",
  improve: "보완점",
  comment: "코멘트",
};

const ISSUE_LABEL: Record<Issue["code"], (issue: Issue) => string> = {
  empty: (i) => `${FIELD_LABEL[i.field]}이(가) 비어 있습니다`,
  too_long: (i) => `${FIELD_LABEL[i.field]} 글자 수: ${i.detail}`,
  banned_phrase: (i) => `${FIELD_LABEL[i.field]}에 금지 표현 '${i.detail}'`,
  bad_placeholder: (i) => `${FIELD_LABEL[i.field]}에 잘못된 표시 '${i.detail}'`,
};

const ATTENDANCE_LABEL: Record<"present" | "late" | "absent", string> = {
  present: "출석",
  late: "지각",
  absent: "결석",
};

type PhraseBank = {
  strength: Record<string, string[]>;
  improve: Record<string, string[]>;
};

export type ReportMediaItem = {
  assetId: string;
  kind: "correction" | "worksheet" | "board" | "other";
  stage: "draft" | "marked" | "final" | null;
  thumbUrl: string | null;
  included: boolean;
  source: "default" | "override";
};

export function FeedbackReviewScreen({
  weekId,
  students,
  selected,
  selectedStudentId,
  phraseBank,
  reportMedia,
}: {
  weekId: string;
  students: FeedbackStudentSummary[];
  selected: SelectedFeedback | null;
  selectedStudentId: string | null;
  phraseBank: PhraseBank;
  reportMedia: ReportMediaItem[];
}) {
  const router = useRouter();

  async function handleApproveAll() {
    await approveAllAction(weekId);
    router.refresh();
  }

  const currentIndex = students.findIndex((s) => s.id === selectedStudentId);
  const prevStudent =
    currentIndex > 0 ? students[currentIndex - 1] : students.at(-1);
  const nextStudent =
    currentIndex >= 0 && currentIndex < students.length - 1
      ? students[currentIndex + 1]
      : students[0];

  return (
    <section>
      <h1 className={styles.title}>주간 피드백</h1>
      <p className={styles.lead}>
        문장을 쓰고 승인하면 리포트와 문자에 들어갑니다. 승인하지 않은 학생은
        발송되지 않습니다.
      </p>
      <div className={styles.rv}>
        <div className={styles.slist}>
          <button
            type="button"
            className={styles.approveAllBtn}
            onClick={handleApproveAll}
          >
            검사 통과 모두 승인
          </button>
          {students.map((student) => (
            <Link
              key={student.id}
              href={`/t/review/${weekId}?student=${student.id}`}
              className={
                student.id === selectedStudentId
                  ? `${styles.studentRow} ${styles.studentRowOn}`
                  : styles.studentRow
              }
            >
              <span className={styles.nm}>{student.name}</span>
              <span className={STATUS_CLASS[student.status]}>
                {STATUS_LABEL[student.status]}
              </span>
            </Link>
          ))}
        </div>

        <div className={styles.main}>
          {!selected ? (
            <div className={styles.card}>
              <p className={styles.muted}>학생을 골라 주세요.</p>
            </div>
          ) : selected.source.attendance === "absent" ? (
            <div className={styles.card}>
              <div className={styles.cardHead}>
                <span className={styles.nm}>{selected.student.name}</span>
                <span className={STATUS_CLASS[selected.draft.status]}>
                  {STATUS_LABEL[selected.draft.status]}
                </span>
              </div>
              <p className={styles.muted}>
                결석한 주입니다. 이번 주 리포트를 보내지 않습니다.
              </p>
            </div>
          ) : (
            <FeedbackEditor
              key={selected.student.id}
              weekId={weekId}
              selected={selected}
              phraseBank={phraseBank}
              prevStudentId={prevStudent?.id}
              nextStudentId={nextStudent?.id}
              reportMedia={reportMedia}
            />
          )}
        </div>

        <div className={styles.phoneCol}>
          <div className={styles.phone}>
            <div className={styles.phoneLabel}>
              학부모 휴대폰 미리보기 (클래스데이 LMS)
            </div>
            <div className={styles.phoneScreen}>
              {selected ? (
                <pre className={styles.phoneText}>{selected.message.text}</pre>
              ) : (
                <span className={styles.muted}>학생을 고르면 보입니다.</span>
              )}
            </div>
            {selected ? (
              <div
                className={
                  selected.message.overLimit ? styles.bytesOver : styles.bytes
                }
              >
                {selected.message.bytes} / 2000 bytes
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

const LIMITS = { strength: 40, improve: 40, comment: 400 };

function FeedbackEditor({
  weekId,
  selected,
  phraseBank,
  prevStudentId,
  nextStudentId,
  reportMedia,
}: {
  weekId: string;
  selected: SelectedFeedback;
  phraseBank: PhraseBank;
  prevStudentId: string | undefined;
  nextStudentId: string | undefined;
  reportMedia: ReportMediaItem[];
}) {
  const router = useRouter();
  const { run } = useSaveStatus();

  const [strength, setStrength] = useState(selected.draft.strength);
  const [improve, setImprove] = useState(selected.draft.improve);
  const [comment, setComment] = useState(selected.draft.comment);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function scheduleSave(next: FeedbackInput) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      run(() =>
        saveFeedbackAction(weekId, selected.student.id, next).then(() => {
          router.refresh();
        }),
      );
    }, 600);
  }

  function changeStrength(next: string) {
    setStrength(next);
    scheduleSave({ strength: next, improve, comment });
  }
  function changeImprove(next: string) {
    setImprove(next);
    scheduleSave({ strength, improve: next, comment });
  }
  function changeComment(next: string) {
    setComment(next);
    scheduleSave({ strength, improve, comment: next });
  }

  async function handleCopyFromLastWeek() {
    const prev = await copyFromLastWeekAction(weekId, selected.student.id);
    if (!prev) return;
    setStrength(prev.strength);
    setImprove(prev.improve);
    setComment(prev.comment);
    run(() =>
      saveFeedbackAction(weekId, selected.student.id, prev).then(() => {
        router.refresh();
      }),
    );
  }

  async function handleApprove() {
    if (!selected.draft.id) return;
    await approveAction(selected.draft.id);
    // 다음 작성 전 학생으로 이동 (student 쿼리를 지워 서버의 기본 선택을 따른다)
    router.push(`/t/review/${weekId}`);
  }

  async function handleUnapprove() {
    if (!selected.draft.id) return;
    await unapproveAction(selected.draft.id);
    router.refresh();
  }

  const approved = selected.draft.status === "approved";

  return (
    <>
      <div className={styles.card}>
        <div className={styles.cardHead}>
          <span className={styles.nm}>{selected.student.name}</span>
          <span className={STATUS_CLASS[selected.draft.status]}>
            {STATUS_LABEL[selected.draft.status]}
          </span>
          <span style={{ flex: 1 }} />
          <Link
            href={`/t/review/${weekId}?student=${prevStudentId}`}
            className={styles.navBtn}
          >
            이전 학생
          </Link>
          <Link
            href={`/t/review/${weekId}?student=${nextStudentId}`}
            className={styles.navBtn}
          >
            다음 학생
          </Link>
        </div>
        <dl className={styles.src}>
          <dt>출결</dt>
          <dd>{ATTENDANCE_LABEL[selected.source.attendance ?? "present"]}</dd>
          <dt>어휘</dt>
          <dd>
            {selected.source.vocab
              ? `${selected.source.vocab.score} / ${selected.source.vocab.maxScore} (${selected.source.vocab.percent}%)`
              : "기록 없음"}
          </dd>
          <dt>과제</dt>
          <dd>
            {selected.source.homework.done} / {selected.source.homework.total}
          </dd>
          <dt>내 메모</dt>
          <dd>{selected.source.memo || "메모 없음"}</dd>
        </dl>
      </div>

      <div className={styles.card}>
        <h2 className={styles.h2}>문장 쓰기</h2>
        <button
          type="button"
          className={styles.copyBtn}
          onClick={handleCopyFromLastWeek}
        >
          지난주 문장 가져오기
        </button>

        <label className={styles.lb} htmlFor="feedback-strength">
          강점 한 줄{" "}
          <span
            className={
              strength.length > LIMITS.strength ? styles.ccOver : styles.cc
            }
          >
            {strength.length} / {LIMITS.strength}
          </span>
        </label>
        <PhraseSelect groups={phraseBank.strength} onPick={changeStrength} />
        <input
          id="feedback-strength"
          className={styles.input}
          type="text"
          value={strength}
          onChange={(e) => changeStrength(e.target.value)}
          disabled={approved}
        />

        <label className={styles.lb} htmlFor="feedback-improve">
          보완점 한 줄{" "}
          <span
            className={
              improve.length > LIMITS.improve ? styles.ccOver : styles.cc
            }
          >
            {improve.length} / {LIMITS.improve}
          </span>
        </label>
        <PhraseSelect groups={phraseBank.improve} onPick={changeImprove} />
        <input
          id="feedback-improve"
          className={styles.input}
          type="text"
          value={improve}
          onChange={(e) => changeImprove(e.target.value)}
          disabled={approved}
        />

        <label className={styles.lb} htmlFor="feedback-comment">
          선생님 코멘트{" "}
          <span
            className={
              comment.length > LIMITS.comment ? styles.ccOver : styles.cc
            }
          >
            {comment.length} / {LIMITS.comment}
          </span>
        </label>
        <textarea
          id="feedback-comment"
          className={styles.textarea}
          rows={5}
          value={comment}
          onChange={(e) => changeComment(e.target.value)}
          disabled={approved}
        />

        <div className={styles.rendered}>
          <div className={styles.renderedLabel}>학부모에게 보이는 문장</div>
          <div>{selected.honorificPreview.strength || "(작성 전)"}</div>
          <div>{selected.honorificPreview.improve || "(작성 전)"}</div>
          <div>{selected.honorificPreview.comment || "(작성 전)"}</div>
        </div>

        <h3 className={styles.h3}>자동 검사</h3>
        {selected.issues.length === 0 ? (
          <p className={styles.checkOk}>검사를 모두 통과했습니다</p>
        ) : (
          <ul className={styles.checks}>
            {selected.issues.map((issue, i) => (
              <li key={i} className={styles.checkBad}>
                {ISSUE_LABEL[issue.code](issue)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {reportMedia.length > 0 ? (
        <ReportMediaCard
          draftId={selected.draft.id}
          reportMedia={reportMedia}
        />
      ) : null}

      <div className={styles.card}>
        <div className={styles.actionsRow}>
          {approved ? (
            <button
              type="button"
              className={styles.btn}
              onClick={handleUnapprove}
            >
              승인 취소
            </button>
          ) : (
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={selected.draft.status !== "draft"}
              onClick={handleApprove}
            >
              승인
            </button>
          )}
        </div>
      </div>
    </>
  );
}

const MEDIA_LABEL: Record<string, string> = {
  draft: "초고",
  marked: "첨삭",
  final: "고쳐 쓴 글",
  worksheet: "활동지",
  board: "판서 (반 전체)",
  other: "기타",
};

function ReportMediaCard({
  draftId,
  reportMedia,
}: {
  draftId: string | null;
  reportMedia: ReportMediaItem[];
}) {
  const router = useRouter();
  const { run } = useSaveStatus();
  const [included, setIncluded] = useState<Record<string, boolean>>(
    Object.fromEntries(reportMedia.map((m) => [m.assetId, m.included])),
  );

  function toggle(assetId: string, next: boolean) {
    if (!draftId) {
      return;
    }
    setIncluded((prev) => ({ ...prev, [assetId]: next }));
    run(() =>
      setReportMediaAction(draftId, assetId, next).then(() => {
        router.refresh();
      }),
    );
  }

  const hasFinal = reportMedia.some(
    (m) => m.kind === "correction" && m.stage === "final",
  );

  return (
    <div className={styles.card}>
      <h2 className={styles.h2}>
        리포트에 넣을 사진{" "}
        <span className={styles.muted}>체크를 끄면 리포트에서 빠집니다</span>
      </h2>
      <div className={styles.mediaGrid}>
        {reportMedia.map((m) => {
          const on = included[m.assetId] ?? m.included;
          return (
            <label
              key={m.assetId}
              className={on ? styles.mediaItem : styles.mediaItemOff}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={(e) => toggle(m.assetId, e.target.checked)}
              />
              {m.thumbUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.thumbUrl} alt="" />
              ) : null}
              <div className={styles.mediaCap}>
                {MEDIA_LABEL[m.stage ?? m.kind] ?? m.kind}
              </div>
            </label>
          );
        })}
      </div>
      <p className={styles.muted} style={{ marginTop: 8 }}>
        첨삭본은 &apos;이번 주 글쓰기&apos;, 판서와 활동지는 &apos;수업
        자료&apos; 구역에 들어갑니다.{" "}
        {hasFinal ? null : (
          <b className={styles.mediaWarn}>고쳐 쓴 글 사진이 아직 없습니다.</b>
        )}
      </p>
    </div>
  );
}

function PhraseSelect({
  groups,
  onPick,
}: {
  groups: Record<string, string[]>;
  onPick: (text: string) => void;
}) {
  return (
    <select
      className={styles.phraseSelect}
      value=""
      onChange={(e) => {
        if (e.target.value) onPick(e.target.value);
        e.target.value = "";
      }}
    >
      <option value="">문장 모음에서 고르기</option>
      {Object.entries(groups).map(([category, sentences]) => (
        <optgroup key={category} label={category}>
          {sentences.map((sentence) => (
            <option key={sentence} value={sentence}>
              {sentence}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
