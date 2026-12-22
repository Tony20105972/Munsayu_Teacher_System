import { describe, expect, it } from "vitest";
import { findPages } from "./scan-content";
import type { Rgba } from "./scan";

type Box = { x: number; y: number; w: number; h: number };

function image(width: number, height: number, level: number): Rgba {
  const data = new Uint8ClampedArray(width * height * 4).fill(level);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  return { data, width, height };
}

function fill(img: Rgba, b: Box, level: number) {
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) {
      img.data.fill(
        level,
        (y * img.width + x) * 4,
        (y * img.width + x) * 4 + 3,
      );
    }
  }
}

// 글줄 흉내: 작은 검은 조각이 줄지어 있다
function writeText(img: Rgba, b: Box) {
  for (let y = b.y; y + 6 <= b.y + b.h; y += 18) {
    for (let x = b.x; x + 8 <= b.x + b.w; x += 12) {
      fill(img, { x, y, w: 7, h: 5 }, 30);
    }
  }
}

function range(quad: { x: number; y: number }[]) {
  const xs = quad.map((p) => p.x);
  const ys = quad.map((p) => p.y);
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
  };
}

function covers(quad: { x: number; y: number }[], b: Box) {
  const r = range(quad);
  expect(r.x0).toBeLessThanOrEqual(b.x + 4);
  expect(r.y0).toBeLessThanOrEqual(b.y + 4);
  expect(r.x1).toBeGreaterThanOrEqual(b.x + b.w - 16);
  expect(r.y1).toBeGreaterThanOrEqual(b.y + b.h - 16);
}

describe("읽을 쪽 찾기", () => {
  it("흰 책상에서 멀리 찍은 종이는 글 영역만 잡는다", () => {
    const img = image(900, 1200, 225);
    const text = { x: 300, y: 420, w: 260, h: 300 };
    writeText(img, text);
    const pick = findPages(img);
    expect(pick.kind).toBe("content");
    expect(pick.quads).toHaveLength(1);
    covers(pick.quads[0]!, text);
    const r = range(pick.quads[0]!);
    expect((r.x1 - r.x0) * (r.y1 - r.y0)).toBeLessThan(900 * 1200 * 0.2);
  });

  it("펼친 책은 가운데 빈 띠에서 두 쪽으로 나눈다", () => {
    const img = image(1200, 900, 225);
    const left = { x: 150, y: 250, w: 340, h: 360 };
    const right = { x: 700, y: 250, w: 340, h: 360 };
    writeText(img, left);
    writeText(img, right);
    const pick = findPages(img);
    expect(pick.quads).toHaveLength(2);
    covers(pick.quads[0]!, left);
    covers(pick.quads[1]!, right);
    expect(range(pick.quads[0]!).x1).toBeLessThan(range(pick.quads[1]!).x0);
  });

  it("화면 끝에 잘린 옆 책의 글은 뺀다", () => {
    const img = image(900, 1200, 225);
    const main = { x: 250, y: 250, w: 420, h: 420 };
    writeText(img, main);
    writeText(img, { x: 0, y: 1000, w: 240, h: 190 });
    const pick = findPages(img);
    expect(pick.quads).toHaveLength(1);
    expect(range(pick.quads[0]!).y1).toBeLessThan(800);
  });

  it("어두운 책상에서는 종이 테두리를 그대로 쓴다", () => {
    const img = image(900, 1200, 50);
    const paper = { x: 150, y: 200, w: 600, h: 800 };
    fill(img, paper, 230);
    writeText(img, { x: 220, y: 280, w: 460, h: 640 });
    const pick = findPages(img);
    expect(pick.kind).toBe("paper");
    expect(pick.quads).toHaveLength(1);
    const r = range(pick.quads[0]!);
    expect(Math.abs(r.x0 - paper.x)).toBeLessThan(10);
    expect(Math.abs(r.y1 - (paper.y + paper.h))).toBeLessThan(10);
  });

  it("빈 화면에서는 아무것도 고르지 않는다", () => {
    expect(findPages(image(600, 800, 225))).toEqual({
      kind: "none",
      quads: [],
    });
  });
});
