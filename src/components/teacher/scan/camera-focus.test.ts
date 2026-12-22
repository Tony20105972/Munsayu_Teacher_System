import { describe, expect, it } from "vitest";
import type { Quad } from "@/lib/scan";
import { nextZoom } from "./camera-focus";

const box = (x0: number, y0: number, x1: number, y1: number): Quad => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

describe("카메라 확대", () => {
  it("가운데 작게 보이면 조금씩 확대한다", () => {
    expect(nextZoom(box(400, 400, 600, 600), 1000, 1000, 1, 5)).toBe(1.5);
  });
  it("확대하면 잘릴 만큼 한쪽에 치우쳐 있으면 그대로 둔다", () => {
    expect(nextZoom(box(20, 400, 220, 600), 1000, 1000, 1, 5)).toBe(1);
  });
  it("카메라가 지원하는 최대를 넘지 않는다", () => {
    expect(nextZoom(box(450, 450, 550, 550), 1000, 1000, 1.8, 2)).toBe(2);
  });
});
