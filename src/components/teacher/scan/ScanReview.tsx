"use client";

import { useRef, useState } from "react";
import type { Pt, Quad } from "@/lib/scan";
import { describeMetrics } from "@/lib/scan-pipeline";
import { rewarp, type ScanPage } from "./scan-image";
import styles from "./scan.module.css";

// 찍거나 고른 장을 올리기 전에 확인: 잘못 잘린 장은 모서리를 고치고, 필요 없는 장은 뺀다
export function ScanReview({
  pages,
  onChange,
  onUpload,
  onCancel,
  onMore,
}: {
  pages: ScanPage[];
  onChange: (pages: ScanPage[]) => void;
  onUpload: (pages: ScanPage[]) => void;
  onCancel: () => void;
  onMore?: () => void;
}) {
  const [editing, setEditing] = useState<ScanPage | null>(null);
  const [busy, setBusy] = useState(false);

  async function applyCorners(page: ScanPage, quad: Quad) {
    setBusy(true);
    try {
      const next = await rewarp(page, quad);
      onChange(pages.map((p) => (p.id === page.id ? next : p)));
      setEditing(null);
    } finally {
      setBusy(false);
    }
  }

  function remove(page: ScanPage) {
    URL.revokeObjectURL(page.preview);
    onChange(pages.filter((p) => p.id !== page.id));
  }

  if (editing) {
    return (
      <CornerEditor
        page={editing}
        busy={busy}
        onApply={(q) => void applyCorners(editing, q)}
        onCancel={() => setEditing(null)}
      />
    );
  }

  return (
    <div className={styles.sheet} role="dialog" aria-label="올릴 사진 확인">
      <div className={styles.sheetHead}>
        <b>올릴 사진 {pages.length}장</b>
        <span className={styles.hint}>
          잘못 잘린 장은 눌러서 모서리를 고치세요
        </span>
      </div>
      <div className={styles.grid}>
        {pages.map((p, i) => (
          <figure key={p.id} className={styles.card}>
            <button
              type="button"
              className={styles.cardImg}
              onClick={() => setEditing(p)}
              aria-label={`${i + 1}번째 장 모서리 고치기`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.preview} alt="" />
            </button>
            <figcaption className={styles.cardCap}>
              <span>
                {i + 1}
                {p.detected ? "" : " (테두리 못 찾음)"}
              </span>
              <button
                type="button"
                className={styles.link}
                onClick={() => setEditing(p)}
              >
                모서리
              </button>
              <button
                type="button"
                className={styles.link}
                onClick={() => remove(p)}
              >
                빼기
              </button>
            </figcaption>
            <p className={styles.metrics}>
              {p.metrics.flattened ? "휜 종이 펴짐. " : ""}
              {describeMetrics(p.metrics)}
            </p>
          </figure>
        ))}
      </div>
      <div className={styles.sheetFoot}>
        <button type="button" className={styles.ghostDark} onClick={onCancel}>
          취소
        </button>
        {onMore ? (
          <button type="button" className={styles.ghostDark} onClick={onMore}>
            더 찍기
          </button>
        ) : null}
        <button
          type="button"
          className={styles.primary}
          disabled={pages.length === 0}
          onClick={() => onUpload(pages)}
        >
          {pages.length}장 올리기
        </button>
      </div>
    </div>
  );
}

// 사진 위 네 모서리를 손가락으로 끌어 맞춘다
function CornerEditor({
  page,
  busy,
  onApply,
  onCancel,
}: {
  page: ScanPage;
  busy: boolean;
  onApply: (quad: Quad) => void;
  onCancel: () => void;
}) {
  const [quad, setQuad] = useState<Quad>(page.quad);
  const [frameUrl] = useState(() => URL.createObjectURL(page.frame));
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef<number | null>(null);
  const w = page.frameWidth;
  const h = page.frameHeight;
  const r = Math.max(w, h) / 40;

  function toFrame(e: React.PointerEvent): Pt | null {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return {
      x: Math.min(Math.max(p.x, 0), w),
      y: Math.min(Math.max(p.y, 0), h),
    };
  }

  function close(apply: boolean) {
    URL.revokeObjectURL(frameUrl);
    if (apply) onApply(quad);
    else onCancel();
  }

  return (
    <div className={styles.screen} role="dialog" aria-label="모서리 고치기">
      <div className={styles.top}>
        <button
          type="button"
          className={styles.ghost}
          onClick={() => close(false)}
        >
          취소
        </button>
        <span className={styles.status}>
          동그라미를 끌어 종이 모서리에 맞춰 주세요
        </span>
        <button
          type="button"
          className={styles.ghost}
          onClick={() =>
            setQuad([
              { x: 0, y: 0 },
              { x: w, y: 0 },
              { x: w, y: h },
              { x: 0, y: h },
            ])
          }
        >
          전체
        </button>
      </div>
      <div className={styles.view}>
        <svg
          ref={svgRef}
          className={styles.editor}
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={(e) => {
            if (dragging.current === null) return;
            const p = toFrame(e);
            if (!p) return;
            const i = dragging.current;
            setQuad((q) => q.map((c, k) => (k === i ? p : c)) as Quad);
          }}
          onPointerUp={() => (dragging.current = null)}
          onPointerCancel={() => (dragging.current = null)}
        >
          <image href={frameUrl} x={0} y={0} width={w} height={h} />
          <polygon
            points={quad.map((p) => `${p.x},${p.y}`).join(" ")}
            className={styles.quad}
            style={{ strokeWidth: r / 4 }}
          />
          {quad.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={r}
              className={styles.handle}
              style={{ strokeWidth: r / 5 }}
              onPointerDown={(e) => {
                dragging.current = i;
                (
                  e.currentTarget.ownerSVGElement ?? e.currentTarget
                ).setPointerCapture?.(e.pointerId);
              }}
            />
          ))}
        </svg>
      </div>
      <div className={styles.bottom}>
        <span />
        <button
          type="button"
          className={styles.done}
          disabled={busy}
          onClick={() => close(true)}
        >
          {busy ? "펴는 중..." : "적용"}
        </button>
      </div>
    </div>
  );
}
