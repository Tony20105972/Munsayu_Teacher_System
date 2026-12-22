import { describe, expect, it } from "vitest";
import { FORM, findForms, readPages, warpForm } from "./scan-form";
import type { Pt, Rgba } from "./scan";

// 첨삭 교재 원고지 흉내: 25칸 x 20줄(줄 사이 틈), 아래 총평 상자
const CELL = 30;
const GAP = 9;
const LEFT = 80;
const TOP = 170;
const PAGE_W = LEFT * 2 + CELL * 25;
const PAGE_H = TOP + (CELL + GAP) * 20 + 250;

function draw(spread = 1) {
  const width = PAGE_W * spread;
  const data = new Uint8ClampedArray(width * PAGE_H * 4).fill(235);
  const img: Rgba = { data, width, height: PAGE_H };
  const fill = (x: number, y: number, w: number, h: number) => {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++)
        data.fill(90, (j * width + i) * 4, (j * width + i) * 4 + 3);
  };
  const box = (x: number, y: number, w: number, h: number) => {
    fill(x, y, w, 2);
    fill(x, y + h - 2, w, 2);
    fill(x, y, 2, h);
    fill(x + w - 2, y, 2, h);
  };
  for (let s = 0; s < spread; s++) {
    const x0 = LEFT + PAGE_W * s;
    for (let r = 0; r < 20; r++)
      for (let c = 0; c < 25; c++)
        box(x0 + c * CELL, TOP + r * (CELL + GAP), CELL + 2, CELL);
    box(x0, TOP + 20 * (CELL + GAP) + 40, CELL * 25, 130);
  }
  return img;
}

// 시계 방향으로 90도씩 돌리기
function turn(img: Rgba, times: number): Rgba {
  let cur = img;
  for (let t = 0; t < times; t++) {
    const { width: w, height: h, data } = cur;
    const out = new Uint8ClampedArray(data.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const from = (y * w + x) * 4;
        const to = (x * h + (h - 1 - y)) * 4;
        out.set(data.subarray(from, from + 4), to);
      }
    cur = { data: out, width: h, height: w };
  }
  return cur;
}

// 그림 좌표를 시계 방향으로 90도씩 돌린 좌표
function turnPoint(p: Pt, w: number, h: number, times: number): Pt {
  let { x, y } = p;
  for (let t = 0; t < times; t++) {
    [x, y] = [(t % 2 === 0 ? h : w) - y, x];
  }
  return { x, y };
}

const FIRST_CELL = { x: LEFT + CELL / 2, y: TOP + CELL / 2 };

describe("원고지 양식 읽기", () => {
  it.each([0, 1, 2, 3])(
    "90도씩 %i번 돌려 찍어도 첫 칸과 위아래를 맞춘다",
    (times) => {
      const img = draw();
      const [page, ...rest] = findForms(turn(img, times));
      expect(rest).toHaveLength(0);
      const got = page!.map(0, 0);
      const want = turnPoint(FIRST_CELL, img.width, img.height, times);
      expect(Math.hypot(got.x - want.x, got.y - want.y)).toBeLessThan(CELL / 3);
    },
  );

  it("펼친 두 쪽은 왼쪽부터 나눈다", () => {
    const img = draw(2);
    const pages = findForms(img);
    expect(pages).toHaveLength(2);
    expect(pages[0]!.map(12, 9).x).toBeLessThan(pages[1]!.map(12, 9).x);
    expect(readPages(img).kind).toBe("form");
  });

  it("정해진 크기로 편다", () => {
    const img = draw();
    const out = warpForm(img, findForms(img)[0]!);
    expect([out.width, out.height]).toEqual([FORM.width, FORM.height]);
  });

  it("원고지가 아니면 기존 방식으로 넘긴다", () => {
    const data = new Uint8ClampedArray(600 * 400 * 4).fill(235);
    const read = readPages({ data, width: 600, height: 400 });
    expect(read.forms).toHaveLength(0);
    expect(read.kind).not.toBe("form");
  });
});
