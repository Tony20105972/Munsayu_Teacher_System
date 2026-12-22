// 사진에서 "읽을 쪽"을 정한다. 순수 함수 (브라우저 카메라, pnpm scan:eval, 테스트가 같이 쓴다)
// 1. 글과 그림이 있는 곳 찾기: 밝은 종이에 둘러싸인 어두운 획만 센다. 흰 책상 위 흰 종이도 글은 보인다
// 2. 종이 테두리(detectQuad)가 글을 잘 감싸면 테두리를, 아니면 글 영역을 쓴다 (멀리서 찍어도 확대)
// 3. 펼친 책처럼 가운데에 넓은 빈 띠가 있으면 두 쪽으로 나눈다
import {
  detectQuad,
  polygonArea,
  toGray,
  type Pt,
  type Quad,
  type Rgba,
} from "./scan";

const WORK_EDGE = 640; // 찾기는 이 크기에서
const CELL = 8; // 글 덩어리를 묶는 칸 (px, WORK_EDGE 기준)
const JOIN = 4; // 이 칸 수 안에 있으면 같은 덩어리
const MARGIN = 0.05; // 글 영역 바깥 여백 (영역 크기 대비)
const MIN_INK = 60; // 이보다 적으면 글이 없다고 본다

export type PagePick = {
  // form: 원고지 양식, paper: 종이 테두리, content: 글 영역, none: 못 찾음
  kind: "form" | "paper" | "content" | "none";
  quads: Quad[]; // 원본 좌표. 펼친 책이면 왼쪽, 오른쪽 두 개
};

type Small = { gray: Uint8Array; width: number; height: number; scale: number };

// 면적 평균으로 줄인다. 그냥 건너뛰며 뽑으면 가는 획이 사라진다
export function shrink(img: Rgba, edge = WORK_EDGE): Small {
  const scale = Math.min(1, edge / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const full = toGray(img);
  if (scale === 1) return { gray: full, width, height, scale };
  const sum = new Float64Array(width * height);
  const count = new Float64Array(width * height);
  for (let y = 0; y < img.height; y++) {
    const ty = Math.min(height - 1, Math.floor(y * scale));
    for (let x = 0; x < img.width; x++) {
      const i = ty * width + Math.min(width - 1, Math.floor(x * scale));
      sum[i]! += full[y * img.width + x]!;
      count[i]!++;
    }
  }
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = sum[i]! / count[i]!;
  return { gray, width, height, scale };
}

export function boxMean(
  src: ArrayLike<number>,
  w: number,
  h: number,
  r: number,
) {
  const sat = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += src[y * w + x]!;
      sat[(y + 1) * (w + 1) + x + 1] = sat[y * (w + 1) + x + 1]! + row;
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const total =
        sat[y1 * (w + 1) + x1]! -
        sat[y0 * (w + 1) + x1]! -
        sat[y1 * (w + 1) + x0]! +
        sat[y0 * (w + 1) + x0]!;
      out[y * w + x] = total / ((x1 - x0) * (y1 - y0));
    }
  }
  return out;
}

// 글과 그림의 획: 주변보다 어둡고, 주변 대부분이 밝은 종이인 점
function inkPoints({ gray, width, height }: Small): Pt[] {
  const hist = new Array<number>(256).fill(0);
  for (const v of gray) hist[v]!++;
  let seen = 0;
  let p90 = 255;
  for (let v = 0; v < 256; v++) {
    seen += hist[v]!;
    if (seen >= gray.length * 0.9) {
      p90 = v;
      break;
    }
  }
  const mean = boxMean(gray, width, height, 6);
  const bright = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++)
    bright[i] = gray[i]! > p90 * 0.6 ? 1 : 0;
  const paper = boxMean(bright, width, height, 10);
  const points: Pt[] = [];
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x;
      if (gray[i]! < mean[i]! * 0.88 && paper[i]! > 0.62) points.push({ x, y });
    }
  }
  return points;
}

// 가까운 획끼리 덩어리로 묶고, 화면 가장자리에 걸친 것(옆 책, 책상 위 물건)은 뺀다
function mainPoints(points: Pt[], width: number, height: number): Pt[] {
  const cw = Math.ceil(width / CELL);
  const ch = Math.ceil(height / CELL);
  const count = new Uint16Array(cw * ch);
  const cellOf = (p: Pt) =>
    Math.floor(p.y / CELL) * cw + Math.floor(p.x / CELL);
  for (const p of points) count[cellOf(p)]!++;
  const label = new Int32Array(cw * ch);
  const groups: { size: number; atEdge: number; edge: boolean }[] = [];
  for (let start = 0; start < count.length; start++) {
    if (count[start]! < 2 || label[start]) continue;
    const group = { size: 0, atEdge: 0, edge: false };
    groups.push(group);
    const id = groups.length;
    const stack = [start];
    label[start] = id;
    while (stack.length > 0) {
      const c = stack.pop()!;
      const x = c % cw;
      const y = (c - x) / cw;
      group.size += count[c]!;
      if (x <= 1 || y <= 1 || x >= cw - 3 || y >= ch - 3)
        group.atEdge += count[c]!;
      for (let dy = -JOIN; dy <= JOIN; dy++) {
        for (let dx = -JOIN; dx <= JOIN; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
          const n = ny * cw + nx;
          if (count[n]! >= 2 && !label[n]) {
            label[n] = id;
            stack.push(n);
          }
        }
      }
    }
  }
  // 잘려 나간 것(획의 상당수가 화면 끝에 있음)만 가장자리 덩어리로 본다. 끝에 살짝 닿은 쪽은 남긴다
  for (const g of groups) g.edge = g.atEdge > g.size * 0.09;
  const inside = groups.filter((g) => !g.edge);
  const pool =
    Math.max(0, ...inside.map((g) => g.size)) >= MIN_INK ? inside : groups;
  const biggest = Math.max(0, ...pool.map((g) => g.size));
  const keep = new Set(
    groups.flatMap((g, i) =>
      pool.includes(g) && g.size >= Math.max(MIN_INK, biggest * 0.12)
        ? [i + 1]
        : [],
    ),
  );
  return points.filter((p) => keep.has(label[cellOf(p)]!));
}

// 글줄이 가장 또렷하게 모이는 각도 (라디안, -12도~12도)
function skewAngle(points: Pt[]): number {
  const step = Math.max(1, Math.floor(points.length / 4000));
  const sample = points.filter((_, i) => i % step === 0);
  let best = 0;
  let bestScore = -1;
  for (let deg = -12; deg <= 12; deg += 0.5) {
    const a = (deg * Math.PI) / 180;
    const bins = new Map<number, number>();
    for (const p of sample) {
      const k = Math.round((p.y * Math.cos(a) - p.x * Math.sin(a)) / 2);
      bins.set(k, (bins.get(k) ?? 0) + 1);
    }
    let score = 0;
    for (const n of bins.values()) score += n * n;
    if (score > bestScore * 1.001) {
      bestScore = score;
      best = a;
    }
  }
  return best;
}

const rotate = (p: Pt, a: number): Pt => ({
  x: p.x * Math.cos(a) + p.y * Math.sin(a),
  y: p.y * Math.cos(a) - p.x * Math.sin(a),
});

// 가운데 빈 띠의 위치 (u 좌표). 두 쪽이 아니면 null
function gutter(us: number[], min: number, max: number): number | null {
  const span = max - min;
  const BINS = 100;
  const hist = new Array<number>(BINS).fill(0);
  for (const u of us)
    hist[Math.min(BINS - 1, Math.floor(((u - min) / span) * BINS))]!++;
  const low = (us.length / BINS) * 0.04;
  let best: { from: number; to: number } | null = null;
  let from = -1;
  for (let i = 0; i <= BINS; i++) {
    if (i < BINS && hist[i]! <= low) {
      if (from < 0) from = i;
    } else if (from >= 0) {
      const mid = (from + i) / 2;
      if (mid > 30 && mid < 70 && (!best || i - from > best.to - best.from)) {
        best = { from, to: i };
      }
      from = -1;
    }
  }
  if (!best || best.to - best.from < 9) return null;
  const left = hist.slice(0, best.from).reduce((s, n) => s + n, 0);
  const right = hist.slice(best.to).reduce((s, n) => s + n, 0);
  if (Math.min(left, right) < us.length * 0.2) return null;
  return min + ((best.from + best.to) / 2 / BINS) * span;
}

type Bounds = { u0: number; u1: number; v0: number; v1: number };

// 바깥 0.3%는 잡티로 보고 버린 범위
function bounds(pts: Pt[]): Bounds {
  const xs = pts.map((p) => p.x).sort((a, b) => a - b);
  const ys = pts.map((p) => p.y).sort((a, b) => a - b);
  const at = (v: number[], q: number) => v[Math.floor((v.length - 1) * q)]!;
  return {
    u0: at(xs, 0.003),
    u1: at(xs, 0.997),
    v0: at(ys, 0.003),
    v1: at(ys, 0.997),
  };
}

export function insidePolygon(p: Pt, quad: Quad): boolean {
  let inside = false;
  for (let i = 0, j = 3; i < 4; j = i++) {
    const a = quad[i]!;
    const b = quad[j]!;
    if (
      a.y > p.y !== b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    )
      inside = !inside;
  }
  return inside;
}

// 종이 테두리를 믿을 수 있는지: 화면 끝에 붙은 모서리가 적고, 글을 거의 다 담고, 글에 비해 너무 크지 않다
function paperHolds(quad: Quad, ink: Pt[], width: number, height: number) {
  const onEdge = quad.filter(
    (p) =>
      p.x < width * 0.02 ||
      p.y < height * 0.02 ||
      p.x > width * 0.98 ||
      p.y > height * 0.98,
  ).length;
  if (onEdge > 1) return false;
  if (ink.length < MIN_INK) return true;
  const held = ink.filter((p) => insidePolygon(p, quad));
  if (held.length < ink.length * 0.9) return false;
  const b = bounds(ink);
  return (b.u1 - b.u0) * (b.v1 - b.v0) > polygonArea(quad) * 0.2;
}

const lerp = (a: Pt, b: Pt, t: number): Pt => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

export function findPages(img: Rgba): PagePick {
  const small = shrink(img);
  const { gray, width, height, scale } = small;
  const ink = mainPoints(inkPoints(small), width, height);
  const up = (p: Pt): Pt => ({
    x: Math.min(Math.max(p.x / scale, 0), img.width),
    y: Math.min(Math.max(p.y / scale, 0), img.height),
  });
  const paper = detectQuad(gray, width, height);

  if (paper && paperHolds(paper, ink, width, height)) {
    const xs = ink.map((p) => p.x);
    const b = ink.length >= MIN_INK ? bounds(ink) : null;
    const at = b ? gutter(xs, b.u0, b.u1) : null;
    const [tl, tr, br, bl] = paper;
    const pw = (tr.x - tl.x + br.x - bl.x) / 2;
    const ph = (bl.y - tl.y + br.y - tr.y) / 2;
    if (at !== null && pw > ph * 0.95) {
      const t = (at - (tl.x + bl.x) / 2) / pw;
      const top = lerp(tl, tr, t);
      const bottom = lerp(bl, br, t);
      return {
        kind: "paper",
        quads: [
          [up(tl), up(top), up(bottom), up(bl)],
          [up(top), up(tr), up(br), up(bottom)],
        ],
      };
    }
    return { kind: "paper", quads: [paper.map(up) as Quad] };
  }

  if (ink.length < MIN_INK) return { kind: "none", quads: [] };

  const angle = skewAngle(ink);
  const turned = ink.map((p) => rotate(p, angle));
  const all = bounds(turned);
  const split =
    all.u1 - all.u0 > (all.v1 - all.v0) * 0.9
      ? gutter(
          turned.map((p) => p.x),
          all.u0,
          all.u1,
        )
      : null;
  const groups =
    split === null
      ? [turned]
      : [turned.filter((p) => p.x < split), turned.filter((p) => p.x >= split)];
  const quads = groups.map((g) => {
    const b = bounds(g);
    const m = Math.max(b.u1 - b.u0, b.v1 - b.v0) * MARGIN;
    const corners: Pt[] = [
      { x: b.u0 - m, y: b.v0 - m },
      { x: b.u1 + m, y: b.v0 - m },
      { x: b.u1 + m, y: b.v1 + m },
      { x: b.u0 - m, y: b.v1 + m },
    ];
    return corners.map((p) => up(rotate(p, -angle))) as Quad;
  });
  return { kind: "content", quads };
}
