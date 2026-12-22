"use client";

import { useEffect, useRef, useState } from "react";
import { isSteady, type Quad } from "@/lib/scan";
import {
  analyze,
  makeWorkCanvas,
  pagesFromVideo,
  type ScanPage,
} from "./scan-image";
import type { PagePick } from "@/lib/scan-content";
import { focusOnPages } from "./camera-focus";
import styles from "./scan.module.css";

// 첨삭본 스캔 카메라: 읽을 쪽(종이 테두리나 글 영역)을 실시간으로 보여 주고, 손이 멈추고 선명하면 자동으로 찍는다.
// 찍은 장은 바로 펴서(원근 보정) 모아 두고, 완료하면 onDone으로 넘긴다
const ANALYZE_MS = 150;
const STEADY_FRAMES = 5; // 약 0.75초 멈추면 찍는다
const SHARP_FLOOR = 25; // 이보다 흐리면 찍지 않는다 (360px 기준 라플라시안 분산)
const SHARP_RATIO = 0.7; // 최근 가장 선명했던 프레임의 70%는 넘어야

type Status = "starting" | "find" | "hold" | "blurry" | "captured" | "moveNext";

const STATUS_TEXT: Record<Status, string> = {
  starting: "카메라를 켜는 중입니다",
  find: "글이나 그림이 화면에 들어오게 맞춰 주세요",
  hold: "그대로 잠깐 멈춰 주세요",
  blurry: "흔들렸어요. 조금만 더 멈춰 주세요",
  captured: "찍었습니다",
  moveNext: "다음 장을 놓아 주세요",
};

const NOTHING: PagePick = { kind: "none", quads: [] };

// 여러 쪽을 아우르는 사각형 하나 (손이 멈췄는지 볼 때 쓴다)
function outline(quads: Quad[]): Quad | null {
  const first = quads[0];
  const last = quads[quads.length - 1];
  if (!first || !last) return null;
  return [first[0], last[1], last[2], first[3]];
}

export function ScanCamera({
  onDone,
  onCancel,
}: {
  onDone: (pages: ScanPage[]) => void;
  onCancel: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [pick, setPick] = useState<PagePick>(NOTHING);
  const [status, setStatus] = useState<Status>("starting");
  const [auto, setAuto] = useState(true);
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 분석 루프가 읽는 값 (다시 그리지 않고 바꾸려고 ref)
  const autoRef = useRef(auto);
  const busyRef = useRef(false);
  const track = useRef({
    last: null as Quad | null,
    steady: 0,
    armed: true,
    lostFrames: 0,
    capturedAt: null as Quad | null,
    sharpHistory: [] as number[],
  });
  useEffect(() => {
    autoRef.current = auto;
  }, [auto]);

  async function capture(found: PagePick) {
    const video = videoRef.current;
    if (!video || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    try {
      const shot = await pagesFromVideo(video, found);
      setPages((cur) => [...cur, ...shot]);
      navigator.vibrate?.(40);
      track.current.armed = false;
      track.current.capturedAt = outline(found.quads);
      track.current.steady = 0;
      setStatus("captured");
    } catch (e) {
      setError(e instanceof Error ? e.message : "사진을 찍지 못했습니다");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let stopped = false;
    const work = makeWorkCanvas();

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          "이 브라우저는 스캔 카메라를 쓸 수 없습니다. '카메라로 찍기'를 써 주세요.",
        );
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 3840 },
            height: { ideal: 2160 },
          },
        });
      } catch {
        setError(
          "카메라를 켜지 못했습니다. 카메라 권한을 허용했는지 확인하거나 '카메라로 찍기'를 써 주세요.",
        );
        return;
      }
      if (stopped) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const video = videoRef.current!;
      video.srcObject = stream;
      await video.play().catch(() => {});
      setSize({ w: video.videoWidth, h: video.videoHeight });
      setStatus("find");
      timer = setInterval(tick, ANALYZE_MS);
    }

    function tick() {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || busyRef.current) return;
      const w = video.videoWidth;
      const h = video.videoHeight;
      const { sharp, ...found } = analyze(video, w, h, work);
      const q = outline(found.quads);
      const t = track.current;
      setPick(found);

      t.sharpHistory.push(sharp);
      if (t.sharpHistory.length > 15) t.sharpHistory.shift();
      const sharpOk =
        sharp >=
        Math.max(SHARP_FLOOR, SHARP_RATIO * Math.max(...t.sharpHistory));

      if (!q) {
        t.lostFrames++;
        t.steady = 0;
        t.last = null;
        if (t.lostFrames >= 3) t.armed = true; // 종이를 치우면 다음 장을 찍을 준비
        setStatus(t.armed ? "find" : "moveNext");
        return;
      }
      t.lostFrames = 0;
      const stream = video.srcObject as MediaStream | null;
      const camera = stream?.getVideoTracks()[0];
      // 확대를 바꾸면 화면이 달라지므로 손떨림 판정을 처음부터 다시 한다
      if (camera && t.armed && focusOnPages(camera, q, w, h)) {
        t.steady = 0;
        t.last = null;
        return;
      }
      // 찍은 뒤에는 종이가 바뀌거나(크게 움직임) 화면에서 빠져야 다시 찍는다
      if (!t.armed && t.capturedAt && !isSteady(t.capturedAt, q, 0.08))
        t.armed = true;
      t.steady = t.last && isSteady(t.last, q) ? t.steady + 1 : 0;
      t.last = q;

      if (!t.armed) {
        setStatus("moveNext");
      } else if (t.steady < STEADY_FRAMES) {
        setStatus("hold");
      } else if (!sharpOk) {
        setStatus("blurry");
      } else if (autoRef.current) {
        void capture(found);
      } else {
        setStatus("hold");
      }
    }

    void start();
    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // 카메라는 화면을 열 때 한 번만 켠다
  }, []);

  return (
    <div className={styles.screen} role="dialog" aria-label="첨삭본 스캔">
      <div className={styles.top}>
        <button type="button" className={styles.ghost} onClick={onCancel}>
          닫기
        </button>
        <span className={styles.status} aria-live="polite">
          {error ?? STATUS_TEXT[status]}
        </span>
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
          />
          자동 촬영
        </label>
      </div>

      <div className={styles.view}>
        <video
          ref={videoRef}
          className={styles.video}
          playsInline
          muted
          autoPlay
        />
        {size && pick.quads.length > 0 ? (
          <svg
            className={styles.overlay}
            viewBox={`0 0 ${size.w} ${size.h}`}
            preserveAspectRatio="xMidYMid meet"
            aria-hidden
          >
            {pick.quads.map((quad, i) => (
              <polygon
                key={i}
                points={quad.map((p) => `${p.x},${p.y}`).join(" ")}
                className={status === "blurry" ? styles.quadWarn : styles.quad}
                style={{ strokeWidth: Math.max(size.w, size.h) / 160 }}
              />
            ))}
          </svg>
        ) : null}
        {flash ? <div className={styles.flash} /> : null}
      </div>

      <div className={styles.bottom}>
        <div className={styles.thumbs}>
          {pages.slice(-3).map((p) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} src={p.preview} alt="" className={styles.thumb} />
          ))}
          <span className={styles.count}>{pages.length}장</span>
        </div>
        <button
          type="button"
          className={styles.shutter}
          aria-label="지금 찍기"
          disabled={busy || !!error || status === "starting"}
          onClick={() => void capture(pick)}
        />
        <button
          type="button"
          className={styles.done}
          disabled={busy || pages.length === 0}
          onClick={() => onDone(pages)}
        >
          완료
        </button>
      </div>
    </div>
  );
}
