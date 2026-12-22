// 스캔 한 장 처리 순서 (브라우저 카메라 화면과 pnpm scan:eval이 같은 순서를 쓴다)
// 1. 원고지 양식이면 양식대로, 아니면 테두리를 따라 잘라 원근 보정  2. 휜 종이 펴기(가로줄, 원고지 세로줄)  3. 지표 재기
import {
  dewarp,
  grayOf,
  inkContrast,
  sharpnessScore,
  type LineMetrics,
} from "./dewarp";
import {
  fullQuad,
  insetQuad,
  rectifiedSize,
  warpQuad,
  type Quad,
  type Rgba,
} from "./scan";
import { warpForm, type FormPage } from "./scan-form";

export const RESULT_EDGE = 2400;
// 멀리서 찍어 영역이 작으면 긴 변이 이 크기가 되게 키운다 (최대 2배)
const MIN_EDGE = 1600;
const MAX_ZOOM = 2;

export type ScanMetrics = {
  // 원근 보정만 한 그림의 줄 지표와 펴기까지 한 뒤의 줄 지표
  cropped: LineMetrics;
  flat: LineMetrics;
  flattened: boolean; // 펴기를 실제로 적용했는지 (지표가 나아질 때만)
  rows: number;
  cols: number;
  sharpness: number;
  contrast: number;
  ms: number;
};

// quad: 자동으로 찾은 테두리(안쪽으로 조금 줄여 쓴다). exactQuad: 강사가 맞춘 모서리(그대로 쓴다)
export function processScan(
  frame: Rgba,
  quad: Quad | null,
  now: () => number = () => Date.now(),
  exactQuad?: Quad,
): { image: Rgba; metrics: ScanMetrics } {
  const started = now();
  const useQuad =
    exactQuad ?? (quad ? insetQuad(quad) : fullQuad(frame.width, frame.height));
  const found = rectifiedSize(useQuad, frame.width, frame.height, RESULT_EDGE);
  const zoom = Math.min(
    MAX_ZOOM,
    Math.max(1, MIN_EDGE / Math.max(found.width, found.height)),
  );
  const size = {
    width: Math.round(found.width * zoom),
    height: Math.round(found.height * zoom),
  };
  const cropped = warpQuad(frame, useQuad, size.width, size.height);
  return finish(cropped, started, now);
}

// 원고지 양식으로 읽은 쪽: 양식 비율대로 정해진 크기로 편다
export function processForm(
  frame: Rgba,
  page: FormPage,
  now: () => number = () => Date.now(),
): { image: Rgba; metrics: ScanMetrics } {
  const started = now();
  return finish(warpForm(frame, page), started, now);
}

function finish(
  cropped: Rgba,
  started: number,
  now: () => number,
): { image: Rgba; metrics: ScanMetrics } {
  const { image, report } = dewarp(cropped);
  const g = grayOf(image);
  return {
    image,
    metrics: {
      cropped: report.before,
      flat: report.after,
      flattened: report.rowsApplied || report.colsApplied,
      rows: report.rows,
      cols: report.cols,
      sharpness: sharpnessScore(g),
      contrast: inkContrast(g),
      ms: now() - started,
    },
  };
}

// 화면과 표에 쓰는 짧은 글. 곧음은 높이 1000px 기준 픽셀
export function describeMetrics(m: ScanMetrics): string {
  const f = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "-");
  const lines =
    m.rows > 0
      ? `줄 ${m.rows}개${m.cols ? `, 칸 ${m.cols}개` : ""}`
      : "줄 못 찾음";
  return `${lines}, 곧음 ${f(m.cropped.straightness)}→${f(m.flat.straightness)}, 선명도 ${Math.round(m.sharpness)}, 대비 ${m.contrast.toFixed(2)}`;
}
