// 시험용 가짜 원고지와 휜 사진 만들기. 단위 테스트와 pnpm scan:eval(가짜 사진 모드)에서 쓴다
import { downscaleGray, grayOf, inkMap } from "./dewarp";
import { applyHomography, homography, type Quad, type Rgba } from "./scan";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

// 원고지: 크림색 종이, 빨간 칸, 칸 안 몇 곳에 글씨 같은 획
export function manuscriptPage(width = 900, height = 1200, seed = 7): Rgba {
  const data = new Uint8ClampedArray(width * height * 4);
  const rand = rng(seed);
  const margin = Math.round(width * 0.06);
  const cols = 20;
  const rows = 20;
  const cell = (width - margin * 2) / cols;
  const rowH = (height - margin * 2) / rows;
  const ink = new Uint8Array(width * height); // 0 종이, 1 칸 줄, 2 글씨
  const line = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    kind: number,
    thick: number,
  ) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (let k = 0; k <= steps; k++) {
      const x = x0 + ((x1 - x0) * k) / steps;
      const y = y0 + ((y1 - y0) * k) / steps;
      for (let dy = -thick; dy <= thick; dy++) {
        for (let dx = -thick; dx <= thick; dx++) {
          const xx = Math.round(x + dx);
          const yy = Math.round(y + dy);
          if (xx >= 0 && yy >= 0 && xx < width && yy < height) {
            ink[yy * width + xx] = Math.max(ink[yy * width + xx]!, kind);
          }
        }
      }
    }
  };
  for (let r = 0; r <= rows; r++) {
    const y = margin + r * rowH;
    line(margin, y, width - margin, y, 1, 0);
  }
  for (let c = 0; c <= cols; c++) {
    const x = margin + c * cell;
    line(x, margin, x, height - margin, 1, 0);
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (rand() < 0.45) continue;
      const cx = margin + c * cell;
      const cy = margin + r * rowH;
      for (let s = 0; s < 3; s++) {
        line(
          cx + cell * (0.2 + rand() * 0.6),
          cy + rowH * (0.2 + rand() * 0.6),
          cx + cell * (0.2 + rand() * 0.6),
          cy + rowH * (0.2 + rand() * 0.6),
          2,
          1,
        );
      }
    }
  }
  for (let i = 0; i < width * height; i++) {
    const [r, g, b] =
      ink[i] === 2
        ? [40, 40, 50]
        : ink[i] === 1
          ? [205, 90, 90]
          : [246, 239, 222];
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

// 책처럼 휜 종이: 가운데는 그대로, 양 끝으로 갈수록 줄이 위로 휜다(ampY). ampX면 세로줄도 휜다
export function bendPage(img: Rgba, ampY: number, ampX = 0): Rgba {
  const { width: W, height: H, data } = img;
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = (2 * x) / W - 1;
      const v = (2 * y) / H - 1;
      const sy = y + ampY * u * u * (0.7 + 0.3 * v);
      const sx = x + ampX * v * v * u;
      const o = (y * W + x) * 4;
      const xi = Math.round(sx);
      const yi = Math.round(sy);
      if (xi < 0 || yi < 0 || xi >= W || yi >= H) {
        out[o] = 246;
        out[o + 1] = 239;
        out[o + 2] = 222;
      } else {
        const i = (yi * W + xi) * 4;
        out[o] = data[i]!;
        out[o + 1] = data[i + 1]!;
        out[o + 2] = data[i + 2]!;
      }
      out[o + 3] = 255;
    }
  }
  return { data: out, width: W, height: H };
}

// 원본과의 차이 (회색 평균 절대 차이, 0~255). 펴기가 원래 종이에 얼마나 가까워졌는지
export function meanAbsDiff(a: Rgba, b: Rgba): number {
  let s = 0;
  const n = a.width * a.height;
  for (let i = 0; i < n; i++) {
    const ga =
      (a.data[i * 4]! * 77 +
        a.data[i * 4 + 1]! * 150 +
        a.data[i * 4 + 2]! * 29) >>
      8;
    const gb =
      (b.data[i * 4]! * 77 +
        b.data[i * 4 + 1]! * 150 +
        b.data[i * 4 + 2]! * 29) >>
      8;
    s += Math.abs(ga - gb);
  }
  return s / n;
}

// 책상 위에 비스듬히 놓고 찍은 사진: 종이(page)를 사진 속 네 모서리(corners)로 원근 투영하고,
// 오른쪽으로 갈수록 그림자를 드리운다
export function placeOnDesk(
  page: Rgba,
  corners: Quad,
  width: number,
  height: number,
): Rgba {
  const h = homography(corners, page.width, page.height); // 종이 좌표 → 사진 좌표
  const det =
    h[0]! * (h[4]! * h[8]! - h[5]! * h[7]!) -
    h[1]! * (h[3]! * h[8]! - h[5]! * h[6]!) +
    h[2]! * (h[3]! * h[7]! - h[4]! * h[6]!);
  const inv = [
    (h[4]! * h[8]! - h[5]! * h[7]!) / det,
    (h[2]! * h[7]! - h[1]! * h[8]!) / det,
    (h[1]! * h[5]! - h[2]! * h[4]!) / det,
    (h[5]! * h[6]! - h[3]! * h[8]!) / det,
    (h[0]! * h[8]! - h[2]! * h[6]!) / det,
    (h[2]! * h[3]! - h[0]! * h[5]!) / det,
    (h[3]! * h[7]! - h[4]! * h[6]!) / det,
    (h[1]! * h[6]! - h[0]! * h[7]!) / det,
    (h[0]! * h[4]! - h[1]! * h[3]!) / det,
  ];
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = applyHomography(inv, x + 0.5, y + 0.5);
      const shade = 1 - 0.4 * (x / width);
      const o = (y * width + x) * 4;
      let rgb = [70 + ((x * 3 + y * 7) % 23), 58 + ((x * 5 + y * 3) % 19), 48];
      if (p.x >= 0 && p.y >= 0 && p.x < page.width && p.y < page.height) {
        const i = (Math.floor(p.y) * page.width + Math.floor(p.x)) * 4;
        rgb = [page.data[i]!, page.data[i + 1]!, page.data[i + 2]!];
      }
      out[o] = rgb[0]! * shade;
      out[o + 1] = rgb[1]! * shade;
      out[o + 2] = rgb[2]! * shade;
      out[o + 3] = 255;
    }
  }
  return { data: out, width, height };
}

// 크기가 다른 두 그림을 비교하려고 b를 a 크기로 맞춘다 (가장 가까운 픽셀)
export function resizeTo(b: Rgba, width: number, height: number): Rgba {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(b.height - 1, Math.floor((y * b.height) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(b.width - 1, Math.floor((x * b.width) / width));
      const i = (sy * b.width + sx) * 4;
      out.set(b.data.subarray(i, i + 4), (y * width + x) * 4);
    }
  }
  return { data: out, width, height };
}

// 실제 카메라처럼 투영한 네 모서리: 900x1200 원고지를 x축 28도, y축 12도, z축 5도 기울여
// 초점거리 1300px 카메라로 1280x1240 사진 가운데에 찍었을 때 (가로세로 비율 되찾기 시험용)
export const DESK_CORNERS: Quad = projectRect(
  900,
  1200,
  1280,
  1240,
  1300,
  28,
  12,
  5,
  1650,
);

function projectRect(
  w: number,
  h: number,
  imgW: number,
  imgH: number,
  f: number,
  ax: number,
  ay: number,
  az: number,
  dist: number,
): Quad {
  const rad = Math.PI / 180;
  const [cx, sx] = [Math.cos(ax * rad), Math.sin(ax * rad)];
  const [cy, sy] = [Math.cos(ay * rad), Math.sin(ay * rad)];
  const [cz, sz] = [Math.cos(az * rad), Math.sin(az * rad)];
  const pts = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([X, Y]) => {
    // z축, x축, y축 순서로 돌린다
    let x = X! * cz - Y! * sz;
    let y = X! * sz + Y! * cz;
    let z = 0;
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    z += dist;
    return { x: (f * x) / z + imgW / 2, y: (f * y) / z + imgH / 2 };
  });
  return [pts[0]!, pts[1]!, pts[2]!, pts[3]!];
}

// 구조 일치도: 두 그림의 잉크 지도(줄과 글씨) 상관계수 (-1~1, 1이면 줄과 글씨 자리가 똑같다).
// 밝기, 그림자와 상관없이 "원래 종이 모양으로 돌아왔는지"를 잰다. 크기가 다르면 a 크기로 맞춘다
export function structureMatch(a: Rgba, b: Rgba): number {
  const bb =
    b.width === a.width && b.height === a.height
      ? b
      : resizeTo(b, a.width, a.height);
  const ga = downscaleGray(grayOf(a), 600).gray;
  const gb = downscaleGray(grayOf(bb), 600).gray;
  // 몇 픽셀 어긋남은 봐주도록 잉크 지도를 흐린 뒤 비교한다
  const ia = blur(inkMap(ga), ga.width, ga.height, 4);
  const ib = blur(inkMap(gb), gb.width, gb.height, 4);
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < ia.length; i++) {
    ma += ia[i]!;
    mb += ib[i]!;
  }
  ma /= ia.length;
  mb /= ib.length;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < ia.length; i++) {
    const x = ia[i]! - ma;
    const y = ib[i]! - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

function blur(
  src: Float32Array,
  w: number,
  h: number,
  r: number,
): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      let n = 0;
      for (let d = -r; d <= r; d++) {
        const xx = x + d;
        if (xx >= 0 && xx < w) {
          s += src[y * w + xx]!;
          n++;
        }
      }
      tmp[y * w + x] = s / n;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      let n = 0;
      for (let d = -r; d <= r; d++) {
        const yy = y + d;
        if (yy >= 0 && yy < h) {
          s += tmp[yy * w + x]!;
          n++;
        }
      }
      out[y * w + x] = s / n;
    }
  }
  return out;
}
