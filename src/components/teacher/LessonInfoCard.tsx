"use client";

import { useRef, useState } from "react";
import {
  setVocabMaxScoreAction,
  updateWeekInfoAction,
} from "@/app/(teacher)/t/record/actions";
import { useSaveStatus } from "./SaveStatusProvider";
import styles from "./record-screen.module.css";

export function LessonInfoCard({
  weekId,
  topic,
  topicNote,
  homeQuestion,
  vocabMaxScore,
}: {
  weekId: string;
  topic: string | null;
  topicNote: string | null;
  homeQuestion: string | null;
  vocabMaxScore: number | null;
}) {
  const { run } = useSaveStatus();
  const [values, setValues] = useState({
    topic: topic ?? "",
    topicNote: topicNote ?? "",
    homeQuestion: homeQuestion ?? "",
    vocabMaxScore: vocabMaxScore ?? 20,
  });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function scheduleWeekInfoSave(next: typeof values) {
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => {
      run(() =>
        updateWeekInfoAction(weekId, {
          topic: next.topic,
          topicNote: next.topicNote,
          homeQuestion: next.homeQuestion,
        }),
      );
    }, 600);
  }

  function scheduleVocabSave(maxScore: number) {
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => {
      run(() => setVocabMaxScoreAction(weekId, maxScore));
    }, 600);
  }

  return (
    <div className={styles.card}>
      <div className={styles.cardHead}>
        수업 정보 <span className={styles.pill}>반 전체 공통</span>
      </div>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span className={styles.label}>수업 주제</span>
          <input
            className={styles.input}
            value={values.topic}
            onChange={(e) => {
              const next = { ...values, topic: e.target.value };
              setValues(next);
              scheduleWeekInfoSave(next);
            }}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>
            주제 설명 (리포트에 한 줄로 표시)
          </span>
          <input
            className={styles.input}
            value={values.topicNote}
            onChange={(e) => {
              const next = { ...values, topicNote: e.target.value };
              setValues(next);
              scheduleWeekInfoSave(next);
            }}
          />
        </label>
      </div>
      <label className={styles.field} style={{ marginTop: 12 }}>
        <span className={styles.label}>
          함께 나눌 질문 (비우면 리포트에서 숨김)
        </span>
        <input
          className={styles.input}
          value={values.homeQuestion}
          onChange={(e) => {
            const next = { ...values, homeQuestion: e.target.value };
            setValues(next);
            scheduleWeekInfoSave(next);
          }}
        />
      </label>
      <div className={styles.vocabRow}>
        <span>어휘 시험 만점</span>
        <input
          className={styles.input}
          type="number"
          min={1}
          value={values.vocabMaxScore}
          onChange={(e) => {
            const next = { ...values, vocabMaxScore: Number(e.target.value) };
            setValues(next);
            scheduleVocabSave(next.vocabMaxScore);
          }}
        />
        <span>점</span>
      </div>
    </div>
  );
}
