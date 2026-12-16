"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./weekly-report.module.css";

type Shot = { src: string; alt: string; cap: string };

// 같은 data-group을 가진 [data-shot] 버튼들을 모아 이전/다음으로 넘긴다.
// 현재 탭에서 숨겨진 사진(다른 글쓰기 단계)도 DOM에는 남아 있어 함께 넘어간다 (시안과 같은 동작)
export function Lightbox() {
  const [list, setList] = useState<Shot[]>([]);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      const target = (e.target as HTMLElement).closest<HTMLElement>(
        "[data-shot]",
      );
      if (!target) return;
      const group = target.dataset.group;
      if (!group) return;

      const shots = Array.from(
        document.querySelectorAll<HTMLElement>(
          `[data-shot][data-group="${group}"]`,
        ),
      );
      const shotList = shots.map((el) => {
        const img = el.querySelector("img");
        return {
          src: img?.getAttribute("src") ?? "",
          alt: img?.getAttribute("alt") ?? "",
          cap: el.dataset.cap ?? "",
        };
      });

      setList(shotList);
      setIndex(Math.max(0, shots.indexOf(target)));
      setZoomed(false);
      setOpen(true);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (e.key === "ArrowRight")
        setIndex((i) => Math.min(list.length - 1, i + 1));
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open, list.length]);

  if (!open || list.length === 0) return null;
  const current = list[index]!;

  return (
    <div className={styles.lbWrap} role="dialog" aria-modal="true">
      <div className={styles.lbTop}>
        <b className={styles.lbT}>
          {current.cap} ({index + 1}/{list.length})
        </b>
        <button
          type="button"
          className={styles.lbX}
          onClick={() => setOpen(false)}
        >
          닫기
        </button>
      </div>
      <div
        className={`${styles.lbStage} ${zoomed ? styles.lbStageZoomed : ""}`}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null || zoomed) return;
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
          touchStartX.current = null;
          if (dx < -50 && index < list.length - 1) setIndex(index + 1);
          if (dx > 50 && index > 0) setIndex(index - 1);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current.src}
          alt={current.alt}
          onClick={() => setZoomed((z) => !z)}
        />
      </div>
      <div className={styles.lbCap}>사진을 누르면 두 배로 커집니다</div>
      <div className={styles.lbNav}>
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          이전
        </button>
        <button
          type="button"
          disabled={index === list.length - 1}
          onClick={() => setIndex(index + 1)}
        >
          다음
        </button>
      </div>
    </div>
  );
}
