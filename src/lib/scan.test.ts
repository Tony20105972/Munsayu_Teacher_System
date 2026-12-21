import { describe, expect, it } from "vitest";
import {
  applyHomography,
  detectQuad,
  insetQuad,
  homography,
  isSteady,
  orderCorners,
  outputSize,
  rectifiedSize,
  sharpness,
  toGray,
  warpQuad,
  type Pt,
  type Quad,
  type Rgba,
} from "./scan";

// 어두운 책상 위 비스듬한 종이(밝은 사각형) 그림. 점이 사각형 안인지는 네 변의 외적으로 판정
function inside(q: Quad, x: number, y: number) {
  for (let i = 0; i < 4; i++) {
    const a = q[i]!;
    const b = q[(i + 1) % 4]!;
    if ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) < 0) return false;
  }
  return true;
}

function paperImage(
  width: number,
  height: number,
  quad: Quad,
  stripes = false,
): Rgba {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let v = 60 + ((x * 7 + y * 13) % 17); // 무늬 있는 책상
      if (inside(quad, x + 0.5, y + 0.5)) {
        v = 235;
        if (stripes && y % 12 < 2 && x % 40 < 30) v = 30; // 글씨 줄
      }
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v - 5;
      data[i + 3] = 255;
    }
  }
  return { data, width, height };
}

function boxBlur(img: Rgba, r: number): Rgba {
  const { width, height, data } = img;
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 4; c++) {
        let s = 0;
        let n = 0;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const xx = Math.min(width - 1, Math.max(0, x + dx));
            const yy = Math.min(height - 1, Math.max(0, y + dy));
            s += data[(yy * width + xx) * 4 + c]!;
            n++;
          }
        }
        out[(y * width + x) * 4 + c] = s / n;
      }
    }
  }
  return { data: out, width, height };
}

const near = (p: Pt, q: Pt, tol: number) =>
  Math.hypot(p.x - q.x, p.y - q.y) <= tol;

// 시계 방향(화면 좌표)으로 놓인 비스듬한 종이
const TILTED: Quad = [
  { x: 70, y: 40 },
  { x: 250, y: 60 },
  { x: 235, y: 300 },
  { x: 45, y: 270 },
];

describe("종이 테두리 찾기", () => {
  it("비스듬히 놓인 종이의 네 모서리를 찾는다", () => {
    const img = paperImage(320, 340, TILTED, true);
    const quad = detectQuad(toGray(img), img.width, img.height);
    expect(quad).not.toBeNull();
    quad!.forEach((p, i) => expect(near(p, TILTED[i]!, 4)).toBe(true));
  });

  it("45도로 돌린 종이도 모서리 순서를 맞춘다", () => {
    const diamond: Quad = [
      { x: 160, y: 30 },
      { x: 290, y: 160 },
      { x: 160, y: 290 },
      { x: 30, y: 160 },
    ];
    const img = paperImage(320, 320, diamond);
    const quad = detectQuad(toGray(img), 320, 320);
    expect(quad).not.toBeNull();
    for (const corner of diamond) {
      expect(quad!.some((p) => near(p, corner, 5))).toBe(true);
    }
  });

  it("종이가 없거나 화면을 다 채우면 찾지 않는다", () => {
    const blank = paperImage(200, 200, [
      { x: -1, y: -1 },
      { x: -1, y: -1 },
      { x: -1, y: -1 },
      { x: -1, y: -1 },
    ]);
    expect(detectQuad(toGray(blank), 200, 200)).toBeNull();
    const full = paperImage(200, 200, [
      { x: -5, y: -5 },
      { x: 205, y: -5 },
      { x: 205, y: 205 },
      { x: -5, y: 205 },
    ]);
    expect(detectQuad(toGray(full), 200, 200)).toBeNull();
  });

  it("모서리 순서를 왼쪽 위부터 시계 방향으로 맞춘다", () => {
    const shuffled = [TILTED[2], TILTED[0], TILTED[3], TILTED[1]] as Pt[];
    expect(orderCorners(shuffled)).toEqual(TILTED);
  });
});

describe("원근 보정", () => {
  it("직사각형 모서리를 종이 모서리로 보낸다", () => {
    const m = homography(TILTED, 300, 400);
    expect(near(applyHomography(m, 0, 0), TILTED[0], 1e-6)).toBe(true);
    expect(near(applyHomography(m, 300, 0), TILTED[1], 1e-6)).toBe(true);
    expect(near(applyHomography(m, 300, 400), TILTED[2], 1e-6)).toBe(true);
    expect(near(applyHomography(m, 0, 400), TILTED[3], 1e-6)).toBe(true);
  });

  it("편 결과에는 책상이 남지 않는다", () => {
    const img = paperImage(320, 340, TILTED);
    const size = outputSize(TILTED, 2400);
    const flat = warpQuad(img, TILTED, size.width, size.height);
    const gray = toGray(flat);
    let dark = 0;
    for (const v of gray) if (v < 150) dark++;
    // 가장자리 보간으로 생기는 테두리 한 줄 정도만 허용
    expect(dark / gray.length).toBeLessThan(0.03);
  });

  it("긴 변을 maxEdge로 줄인다", () => {
    const big: Quad = [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 3000, y: 4000 },
      { x: 0, y: 4000 },
    ];
    expect(outputSize(big, 2400)).toEqual({ width: 1800, height: 2400 });
  });
});

describe("흐림과 손떨림", () => {
  it("흐린 사진은 선명도가 크게 낮다", () => {
    const img = paperImage(
      240,
      240,
      TILTED.map((p) => ({ x: p.x * 0.7, y: p.y * 0.7 })) as Quad,
      true,
    );
    const sharp = sharpness(toGray(img), 240, 240);
    const blurred = sharpness(toGray(boxBlur(img, 2)), 240, 240);
    expect(sharp).toBeGreaterThan(blurred * 5);
  });

  it("모서리가 조금만 움직이면 멈춘 것으로 본다", () => {
    const moved = TILTED.map((p) => ({ x: p.x + 2, y: p.y - 1 })) as Quad;
    expect(isSteady(TILTED, moved)).toBe(true);
    const far = TILTED.map((p) => ({ x: p.x + 30, y: p.y })) as Quad;
    expect(isSteady(TILTED, far)).toBe(false);
  });
});

describe("테두리 안쪽으로 줄이기", () => {
  it("모서리를 중심 쪽으로 조금 옮긴다", () => {
    const q = insetQuad([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ]);
    expect(q[0]).toEqual({ x: 0.5, y: 0.5 });
    expect(q[2]).toEqual({ x: 99.5, y: 99.5 });
  });
});

describe("가로세로 비율 되찾기", () => {
  it("정면 사진이면 마주 보는 변 길이와 같다", () => {
    const q: Quad = [
      { x: 100, y: 100 },
      { x: 400, y: 100 },
      { x: 400, y: 500 },
      { x: 100, y: 500 },
    ];
    const r = rectifiedSize(q, 500, 600, 2400);
    expect(r.height / r.width).toBeCloseTo(400 / 300, 2);
  });
});
