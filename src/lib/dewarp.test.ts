import { describe, expect, it } from "vitest";
import {
  dewarp,
  grayOf,
  inkContrast,
  measureLines,
  sharpnessScore,
} from "./dewarp";
import {
  detectQuad,
  insetQuad,
  outputSize,
  scaleQuad,
  toGray,
  warpQuad,
} from "./scan";
import { processScan } from "./scan-pipeline";
import {
  DESK_CORNERS,
  bendPage,
  manuscriptPage,
  meanAbsDiff,
  placeOnDesk,
  resizeTo,
  structureMatch,
} from "./scan-synthetic";

// 지표 기준 (CI에서 지킴): 휜 원고지를 펴면 줄 곧음이 크게 좋아지고 원래 종이에 가까워져야 한다
describe("휜 원고지 펴기", () => {
  const flat = manuscriptPage();

  it("평평한 원고지는 줄이 곧고 간격이 고르다 (지표 기준선)", () => {
    const m = measureLines(grayOf(flat));
    expect(m.count).toBeGreaterThanOrEqual(18);
    expect(m.straightness).toBeLessThan(1);
    expect(m.spacingCV).toBeLessThan(0.05);
  });

  it("가로로 휜 원고지를 펴면 곧음이 80% 이상 좋아지고 원본에 가까워진다", () => {
    const bent = bendPage(flat, 40);
    const before = measureLines(grayOf(bent));
    const { image, report } = dewarp(bent);
    expect(report.rowsApplied).toBe(true);
    expect(before.straightness).toBeGreaterThan(5);
    expect(report.after.straightness).toBeLessThan(before.straightness * 0.2);
    expect(meanAbsDiff(image, flat)).toBeLessThan(
      meanAbsDiff(bent, flat) * 0.6,
    );
  });

  it("세로줄까지 휜 원고지는 세로 방향도 편다", () => {
    const bent = bendPage(flat, 30, 25);
    const { image, report } = dewarp(bent);
    expect(report.rowsApplied).toBe(true);
    expect(report.colsApplied).toBe(true);
    expect(meanAbsDiff(image, flat)).toBeLessThan(
      meanAbsDiff(bent, flat) * 0.6,
    );
  });

  it("줄이 없는 그림은 건드리지 않는다", () => {
    const w = 400;
    const h = 300;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const v = 120 + Math.round(60 * Math.sin(i / 997));
      data.set([v, v, v, 255], i * 4);
    }
    const { image, report } = dewarp({ data, width: w, height: h });
    expect(report.rowsApplied).toBe(false);
    expect(image.data).toBe(data);
  });

  it("선명도와 글자 대비 지표는 흐린 사진에서 낮게 나온다", () => {
    const g = grayOf(flat);
    const blurred = { ...g, data: new Uint8Array(g.data.length) };
    const w = g.width;
    for (let i = 0; i < g.data.length; i++) {
      let s = 0;
      let n = 0;
      for (let d = -3; d <= 3; d++) {
        const j = i + d * w + d;
        if (j >= 0 && j < g.data.length) {
          s += g.data[j]!;
          n++;
        }
      }
      blurred.data[i] = s / n;
    }
    expect(sharpnessScore(g)).toBeGreaterThan(sharpnessScore(blurred) * 3);
    expect(inkContrast(g)).toBeGreaterThan(inkContrast(blurred));
  });

  it("책상 위에 비스듬히 놓인 휜 원고지: 테두리 찾기, 원근 보정, 펴기를 거치면 곧고 원본에 가까워진다", () => {
    const photo = placeOnDesk(bendPage(flat, 35), DESK_CORNERS, 1280, 1240);
    const small = resizeTo(
      photo,
      360,
      Math.round((360 * photo.height) / photo.width),
    );
    const q = detectQuad(toGray(small), small.width, small.height);
    expect(q).not.toBeNull();
    const quad = scaleQuad(
      q!,
      photo.width / small.width,
      photo.height / small.height,
    );

    const { image, metrics } = processScan(photo, quad);
    expect(metrics.flattened).toBe(true);
    expect(metrics.cropped.straightness).toBeGreaterThan(4);
    expect(metrics.flat.straightness).toBeLessThan(1.5);
    // 비스듬히 찍혀 짧아 보이던 세로를 되찾는다 (원래 원고지 세로/가로 = 1200/900)
    expect(image.height / image.width).toBeGreaterThan(1.2);
    expect(image.height / image.width).toBeLessThan(1.45);

    // 원근 보정만 한 그림보다 원래 원고지 모양(줄과 글씨 자리)에 확실히 가깝다
    const q2 = insetQuad(quad);
    const size = outputSize(q2, 2400);
    const cropOnly = warpQuad(photo, q2, size.width, size.height);
    const before = structureMatch(flat, cropOnly);
    const after = structureMatch(flat, image);
    expect(after).toBeGreaterThan(0.8);
    expect(after).toBeGreaterThan(before + 0.05);
  });
});
