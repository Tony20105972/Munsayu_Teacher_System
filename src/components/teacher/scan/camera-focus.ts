// 카메라가 지원하면 찾은 글 영역에 초점을 맞추고, 작게 보이면 확대한다.
// 지원 여부는 기기마다 다르다(주로 안드로이드 크롬). 지원하지 않으면 아무것도 하지 않고,
// 그때는 찍은 뒤 글 영역만 잘라 키우는 것(scan-pipeline)으로 대신한다
import type { Quad } from "@/lib/scan";

type FocusCapabilities = {
  focusMode?: string[];
  zoom?: { min: number; max: number };
};

const TARGET_FILL = 0.75; // 글 영역이 화면의 이만큼 되도록
const STEP_MS = 900; // 확대는 천천히

const state = new WeakMap<MediaStreamTrack, { at: number; focused: boolean }>();

// 확대 배율. 가운데를 기준으로 확대해도 영역이 잘리지 않는 만큼만
export function nextZoom(
  quad: Quad,
  width: number,
  height: number,
  current: number,
  max: number,
): number {
  const reachX = Math.max(...quad.map((p) => Math.abs(p.x - width / 2)));
  const reachY = Math.max(...quad.map((p) => Math.abs(p.y - height / 2)));
  const room = Math.min(width / 2 / reachX, height / 2 / reachY) * TARGET_FILL;
  if (!(room > 1.2)) return current;
  return Math.min(max, current * Math.min(room, 1.5));
}

// 확대를 바꿨으면 true
export function focusOnPages(
  track: MediaStreamTrack,
  quad: Quad,
  width: number,
  height: number,
): boolean {
  const caps = (track.getCapabilities?.() ?? {}) as FocusCapabilities;
  const memo = state.get(track) ?? { at: 0, focused: false };
  state.set(track, memo);
  const apply = (constraint: Record<string, unknown>) =>
    void track
      .applyConstraints({ advanced: [constraint as MediaTrackConstraintSet] })
      .catch(() => {});

  if (!memo.focused && caps.focusMode?.includes("continuous")) {
    memo.focused = true;
    apply({ focusMode: "continuous" });
  }
  if (!caps.zoom || Date.now() - memo.at < STEP_MS) return false;
  const current =
    (track.getSettings() as { zoom?: number }).zoom ?? caps.zoom.min;
  const zoom = nextZoom(quad, width, height, current, caps.zoom.max);
  if (zoom <= current * 1.05) return false;
  memo.at = Date.now();
  apply({ zoom });
  return true;
}
