"use client";

import { useState } from "react";
import type { WeeklyReportView } from "@/lib/report-types";
import styles from "./weekly-report.module.css";

const STAGE_LABEL = {
  draft: "초고",
  marked: "첨삭",
  final: "고쳐 쓴 글",
} as const;
const STAGE_ORDER = ["draft", "marked", "final"] as const;
type Stage = (typeof STAGE_ORDER)[number];

function WritingTask({
  writing,
  index,
}: {
  writing: WeeklyReportView["writing"][number];
  index: number;
}) {
  const [active, setActive] = useState<Stage>(writing.defaultTab);
  const group = `wr-${index}`;

  return (
    <div className={styles.sec}>
      <div className={styles.wrTask}>
        <div className={styles.wrTaskLabel}>이번 주 글쓰기</div>
        <div className={styles.wrTaskTitle}>{writing.title}</div>
      </div>
      <div className={styles.wrTabs} role="tablist">
        {STAGE_ORDER.filter((stage) => writing.stages[stage]).map(
          (stage, i) => (
            <button
              key={stage}
              type="button"
              role="tab"
              aria-selected={active === stage}
              className={`${styles.wrTab} ${active === stage ? styles.wrTabOn : ""}`}
              onClick={() => setActive(stage)}
            >
              <span className={styles.wrTabNum}>{i + 1}</span>
              {STAGE_LABEL[stage]}
            </button>
          ),
        )}
      </div>
      {STAGE_ORDER.filter((stage) => writing.stages[stage]).map((stage) => {
        const photo = writing.stages[stage]!;
        return (
          <figure
            key={stage}
            className={`${styles.wrFig} ${stage === active ? "" : styles.wrFigHidden}`}
          >
            <button
              type="button"
              className={styles.shot}
              data-shot=""
              data-group={group}
              data-cap={`${STAGE_LABEL[stage]} 원고 사진`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt={`${STAGE_LABEL[stage]} 원고 사진`}
                loading="lazy"
              />
              <span className={styles.shotZoom}>크게 보기</span>
            </button>
            <figcaption className={styles.wrFigCaption}>
              {stage === "marked"
                ? "빨간 글씨가 선생님 첨삭입니다"
                : STAGE_LABEL[stage]}
            </figcaption>
          </figure>
        );
      })}
      {writing.correctionNotes.length > 0 ? (
        <div className={styles.redNotes}>
          <div className={styles.redNotesLabel}>선생님 첨삭 (원문 그대로)</div>
          <ol className={styles.redNotesList}>
            {writing.correctionNotes.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}

export function WritingSection({
  writing,
}: {
  writing: WeeklyReportView["writing"];
}) {
  return (
    <section className={styles.sec}>
      <h2 className={styles.h}>이번 주 글쓰기</h2>
      <p className={styles.hs}>
        처음 쓴 글, 선생님 첨삭, 고쳐 쓴 글을 차례로 볼 수 있습니다.
      </p>
      {writing.map((w, i) => (
        <WritingTask key={i} writing={w} index={i} />
      ))}
    </section>
  );
}
