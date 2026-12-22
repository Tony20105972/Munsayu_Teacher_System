// 첨삭 교재의 원고지 쪽(25칸 x 20줄, 500자)을 읽는다. 순수 함수 (브라우저, pnpm scan:eval, 테스트가 같이 쓴다)
// 1. 네모 칸(획으로 둘러싸인 밝은 점 덩어리)을 모두 찾는다
// 2. 이웃 칸을 따라가며 격자 번호(열, 줄)를 붙인다. 격자 하나가 한 쪽이다
// 3. 번호 → 사진 좌표를 원근 변환 + 완만한 곡면(휜 책)으로 맞춘다
// 4. 아래쪽 '첨삭 총평' 상자의 긴 선으로 위아래를 정하고, 양식 비율대로 쪽 전체를 편다
import { cubicWeights, toGray, type Pt, type Quad, type Rgba } from "./scan";
import {
  boxMean,
  findPages,
  insidePolygon,
  shrink,
  type PagePick,
} from "./scan-content";

export const FORM = {
  cols: 25,
  rows: 20,
  // 쪽 가장자리: 격자 번호 좌표 (칸 중심이 정수). 머리글, 100자 표시, 총평 상자, 첨삭 T까지
  left: -2.25,
  right: 26.25,
  top: -5.3,
  bottom: 25.5,
  // 편 결과 크기
  width: 1650,
  height: 2390,
};
const CELL_HALF_H = 0.39; // 칸 높이의 절반 (줄 간격 대비)
const WORK = 1600;
const MIN_CELLS = 40;
const TERMS = 10; // 곡면: 3차 다항식

export type FormPage = {
  cells: number; // 찾은 칸 수
  quad: Quad; // 쪽 네 모서리 (원본 좌표, 화면 밖일 수 있음). 위왼쪽부터 글 방향 기준
  map: (u: number, v: number) => Pt; // 격자 번호 좌표 → 원본 좌표
};

type Cell = { x: number; y: number; size: number };

function inkMask(gray: Uint8Array, width: number, height: number) {
  const mean = boxMean(
    gray,
    width,
    height,
    Math.max(4, Math.round(Math.max(width, height) / 150)),
  );
  const ink = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++)
    ink[i] = gray[i]! < mean[i]! * 0.96 ? 1 : 0;
  return ink;
}

// 획이 아닌 점의 덩어리 중 크기와 모양이 원고지 칸 같은 것
function findCells(ink: Uint8Array, width: number, height: number): Cell[] {
  const edge = Math.max(width, height);
  const min = (edge / 130) ** 2;
  const max = (edge / 30) ** 2;
  const seen = Uint8Array.from(ink);
  const stack = new Int32Array(ink.length);
  const cells: Cell[] = [];
  for (let start = 0; start < ink.length; start++) {
    if (seen[start]) continue;
    seen[start] = 1;
    stack[0] = start;
    let top = 1;
    let area = 0;
    let sx = 0;
    let sy = 0;
    let x0 = width;
    let x1 = 0;
    let y0 = height;
    let y1 = 0;
    while (top > 0) {
      const p = stack[--top]!;
      const x = p % width;
      const y = (p - x) / width;
      area++;
      sx += x;
      sy += y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0 && !seen[p - 1]) {
        seen[p - 1] = 1;
        stack[top++] = p - 1;
      }
      if (x < width - 1 && !seen[p + 1]) {
        seen[p + 1] = 1;
        stack[top++] = p + 1;
      }
      if (y > 0 && !seen[p - width]) {
        seen[p - width] = 1;
        stack[top++] = p - width;
      }
      if (y < height - 1 && !seen[p + width]) {
        seen[p + width] = 1;
        stack[top++] = p + width;
      }
    }
    if (area <= min || area >= max) continue;
    const bw = x1 - x0 + 1;
    const bh = y1 - y0 + 1;
    if (bw / bh < 0.65 || bw / bh > 1.55 || area < 0.6 * bw * bh) continue;
    cells.push({ x: sx / area, y: sy / area, size: Math.sqrt(area) });
  }
  return cells;
}

const median = (v: number[]) =>
  [...v].sort((a, b) => a - b)[v.length >> 1] ?? 0;

type Placed = { cell: Cell; i: number; j: number };

// 가까운 칸끼리 격자 번호를 붙인다. i, j의 방향은 아직 글 방향과 무관하다
function lattices(cells: Cell[]): Placed[][] {
  if (cells.length < MIN_CELLS) return [];
  const size = median(cells.map((c) => c.size));
  const bucket = size * 2;
  const grid = new Map<string, number[]>();
  cells.forEach((c, k) => {
    const key = `${Math.floor(c.x / bucket)},${Math.floor(c.y / bucket)}`;
    grid.set(key, [...(grid.get(key) ?? []), k]);
  });
  const near = (p: Pt, reach: number) => {
    let best = -1;
    let bestD = reach;
    const bx = Math.floor(p.x / bucket);
    const by = Math.floor(p.y / bucket);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const k of grid.get(`${bx + dx},${by + dy}`) ?? []) {
          const d = Math.hypot(cells[k]!.x - p.x, cells[k]!.y - p.y);
          if (d < bestD) {
            bestD = d;
            best = k;
          }
        }
      }
    }
    return best;
  };

  // 격자 방향(0~90도)과 두 방향의 간격: 바로 옆 칸까지의 벡터를 모아 잰다
  const links: { a: number; d: number }[] = [];
  for (const c of cells) {
    const bx = Math.floor(c.x / bucket);
    const by = Math.floor(c.y / bucket);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const k of grid.get(`${bx + dx},${by + dy}`) ?? []) {
          const o = cells[k]!;
          const d = Math.hypot(o.x - c.x, o.y - c.y);
          if (d > size * 0.8 && d < size * 1.75)
            links.push({ a: Math.atan2(o.y - c.y, o.x - c.x), d });
        }
      }
    }
  }
  if (links.length === 0) return [];
  // 90도마다 같은 방향이므로 4배각의 평균
  const angle =
    Math.atan2(
      links.reduce((s, l) => s + Math.sin(4 * l.a), 0),
      links.reduce((s, l) => s + Math.cos(4 * l.a), 0),
    ) / 4;
  const pitch = [0, 1].map((axis) => {
    const d = links
      .filter((l) => {
        const t = l.a - angle - (axis * Math.PI) / 2;
        return Math.cos(t) > 0.97;
      })
      .map((l) => l.d);
    return d.length ? median(d) : size * 1.2;
  });
  const basis = [0, 1].map((axis) => ({
    x: Math.cos(angle + (axis * Math.PI) / 2) * pitch[axis]!,
    y: Math.sin(angle + (axis * Math.PI) / 2) * pitch[axis]!,
  })) as [Pt, Pt];

  const used = new Uint8Array(cells.length);
  const out: Placed[][] = [];
  for (let start = 0; start < cells.length; start++) {
    if (used[start]) continue;
    used[start] = 1;
    const group: Placed[] = [];
    const queue = [{ k: start, i: 0, j: 0, e: basis }];
    for (let q = 0; q < queue.length; q++) {
      const { k, i, j, e } = queue[q]!;
      const cell = cells[k]!;
      group.push({ cell, i, j });
      for (const axis of [0, 1] as const) {
        for (const sign of [1, -1]) {
          // 바로 옆이 글씨로 깨졌으면 한 칸 건너서도 잇는다
          for (const step of [1, 2]) {
            const s = sign * step;
            const n = near(
              { x: cell.x + e[axis].x * s, y: cell.y + e[axis].y * s },
              size * 0.4,
            );
            if (n < 0) continue;
            if (!used[n]) {
              used[n] = 1;
              const next: [Pt, Pt] = [e[0], e[1]];
              // 원근 때문에 조금씩 달라지는 간격과 방향을 따라간다
              next[axis] = {
                x: (e[axis].x + (cells[n]!.x - cell.x) / s) / 2,
                y: (e[axis].y + (cells[n]!.y - cell.y) / s) / 2,
              };
              queue.push({
                k: n,
                i: axis === 0 ? i + s : i,
                j: axis === 1 ? j + s : j,
                e: next,
              });
            }
            break;
          }
        }
      }
    }
    if (group.length >= MIN_CELLS) out.push(group);
  }
  return out;
}

// 최소제곱 (정규방정식 + 가우스 소거)
function solve(rows: number[][], values: number[]): number[] {
  const n = rows[0]!.length;
  const a = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0));
  rows.forEach((r, k) => {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) a[i]![j]! += r[i]! * r[j]!;
      a[i]![n]! += r[i]! * values[k]!;
    }
  });
  for (let i = 0; i < n; i++) a[i]![i]! += 1e-9;
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++)
      if (Math.abs(a[r]![c]!) > Math.abs(a[pivot]![c]!)) pivot = r;
    [a[c], a[pivot]] = [a[pivot]!, a[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = a[r]![c]! / a[c]![c]!;
      for (let k = c; k <= n; k++) a[r]![k]! -= f * a[c]![k]!;
    }
  }
  return a.map((r, i) => r[n]! / r[i]!);
}

type Sample = { c: number; r: number; x: number; y: number };

const terms = (c: number, r: number) => {
  const u = (c - 12) / 12;
  const v = (r - 9.5) / 9.5;
  return [
    1,
    u,
    v,
    u * u,
    u * v,
    v * v,
    u * u * u,
    u * u * v,
    u * v * v,
    v * v * v,
  ];
};

// (열, 줄) → 사진 좌표. 원근 변환을 먼저 맞추고, 남는 휨을 3차 곡면으로 더한다
function fit(samples: Sample[], tolerance: number) {
  let use = samples;
  for (let round = 0; ; round++) {
    const rows: number[][] = [];
    const values: number[] = [];
    for (const s of use) {
      const c = (s.c - 12) / 12;
      const r = (s.r - 9.5) / 9.5;
      rows.push([c, r, 1, 0, 0, 0, -s.x * c, -s.x * r]);
      values.push(s.x);
      rows.push([0, 0, 0, c, r, 1, -s.y * c, -s.y * r]);
      values.push(s.y);
    }
    const h = solve(rows, values);
    const flat = (c: number, r: number): Pt => {
      const u = (c - 12) / 12;
      const v = (r - 9.5) / 9.5;
      const d = h[6]! * u + h[7]! * v + 1;
      return {
        x: (h[0]! * u + h[1]! * v + h[2]!) / d,
        y: (h[3]! * u + h[4]! * v + h[5]!) / d,
      };
    };
    const basis = use.map((s) => terms(s.c, s.r));
    const bend = (["x", "y"] as const).map((axis) =>
      basis[0]!.length === TERMS
        ? solve(
            basis,
            use.map((s) => s[axis] - flat(s.c, s.r)[axis]),
          )
        : [],
    );
    const map = (c: number, r: number): Pt => {
      // 격자 밖(머리글, 총평 상자)은 가장 가까운 격자 끝의 휨을 그대로 쓴다
      const t = terms(
        Math.min(Math.max(c, 0), FORM.cols - 1),
        Math.min(Math.max(r, 0), FORM.rows - 1),
      );
      const p = flat(c, r);
      return {
        x: p.x + t.reduce((sum, v, i) => sum + v * bend[0]![i]!, 0),
        y: p.y + t.reduce((sum, v, i) => sum + v * bend[1]![i]!, 0),
      };
    };
    if (round === 2) return { map, used: use.length };
    const close = samples.filter((s) => {
      const p = map(s.c, s.r);
      return Math.hypot(p.x - s.x, p.y - s.y) < tolerance;
    });
    if (close.length < MIN_CELLS) return { map, used: use.length };
    use = close;
  }
}

// 사진 위 한 줄(격자 좌표의 선분)에서 획이 있는 비율
function coverage(
  ink: Uint8Array,
  width: number,
  height: number,
  map: (c: number, r: number) => Pt,
  from: [number, number],
  to: [number, number],
): number {
  const N = 120;
  let hit = 0;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const p = map(
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
    );
    let found = false;
    for (let dy = -1; dy <= 1 && !found; dy++) {
      for (let dx = -1; dx <= 1 && !found; dx++) {
        const x = Math.round(p.x) + dx;
        const y = Math.round(p.y) + dy;
        if (x >= 0 && y >= 0 && x < width && y < height)
          found = ink[y * width + x] === 1;
      }
    }
    if (found) hit++;
  }
  return hit / (N + 1);
}

// 번호가 붙은 범위가 25x20보다 넓거나 좁을 때 어디서 시작하는지 후보
function offsets(values: number[], size: number): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const lo = Math.min(min, max - size + 1);
  const hi = Math.max(min, max - size + 1);
  const count = (o: number) =>
    values.filter((v) => v >= o && v < o + size).length;
  const all = Array.from({ length: hi - lo + 1 }, (_, k) => lo + k);
  const best = Math.max(...all.map(count));
  return all.filter((o) => count(o) >= best * 0.97).slice(0, 8);
}

// 한 격자를 원고지 쪽으로 맞춘다. 원고지가 아니면 null
function toPage(
  group: Placed[],
  ink: Uint8Array,
  width: number,
  height: number,
) {
  // 줄 사이에는 띄운 틈이 있어 줄 방향 간격이 더 좁다. 칸 방향(i 또는 j)을 고른다
  const step = (axis: "i" | "j") => {
    const at = new Map(group.map((p) => [`${p.i},${p.j}`, p.cell]));
    const d: number[] = [];
    for (const p of group) {
      const n = at.get(
        axis === "i" ? `${p.i + 1},${p.j}` : `${p.i},${p.j + 1}`,
      );
      if (n) d.push(Math.hypot(n.x - p.cell.x, n.y - p.cell.y));
    }
    return d.length ? median(d) : Infinity;
  };
  const span = (v: number[]) => Math.max(...v) - Math.min(...v) + 1;
  const si = step("i");
  const sj = step("j");
  // 간격 차이가 작아(비스듬히 찍힘) 헷갈리면 25칸, 20줄에 더 맞는 쪽
  const fitsI =
    Math.abs(span(group.map((p) => p.i)) - FORM.cols) +
    Math.abs(span(group.map((p) => p.j)) - FORM.rows);
  const fitsJ =
    Math.abs(span(group.map((p) => p.j)) - FORM.cols) +
    Math.abs(span(group.map((p) => p.i)) - FORM.rows);
  const colIsI = fitsI !== fitsJ ? fitsI < fitsJ : si < sj;
  const raw = group.map((p) => ({
    c: colIsI ? p.i : p.j,
    r: colIsI ? p.j : p.i,
    x: p.cell.x,
    y: p.cell.y,
    size: p.cell.size,
  }));
  if (
    span(raw.map((s) => s.c)) < FORM.cols - 4 ||
    span(raw.map((s) => s.r)) < FORM.rows - 4
  )
    return null;
  // 거울상이 아니게: 열 방향에서 줄 방향으로 도는 쪽이 화면에서 시계 방향
  const first = fit(raw, Infinity).map;
  const o = first(12, 9.5);
  const ex = first(13, 9.5);
  const ey = first(12, 10.5);
  const mirrored =
    (ex.x - o.x) * (ey.y - o.y) - (ex.y - o.y) * (ey.x - o.x) < 0;
  const samples = mirrored ? raw.map((s) => ({ ...s, c: -s.c })) : raw;

  const size = median(samples.map((s) => s.size));
  let best: { samples: Sample[]; score: number } | null = null;
  for (const dc of offsets(
    samples.map((s) => s.c),
    FORM.cols,
  )) {
    for (const dr of offsets(
      samples.map((s) => s.r),
      FORM.rows,
    )) {
      const moved = samples
        .map((s) => ({ c: s.c - dc, r: s.r - dr, x: s.x, y: s.y }))
        .filter(
          (s) => s.c >= 0 && s.c < FORM.cols && s.r >= 0 && s.r < FORM.rows,
        );
      if (moved.length < MIN_CELLS) continue;
      const { map } = fit(moved, size * 0.35);
      const top = -CELL_HALF_H;
      const bottom = FORM.rows - 1 + CELL_HALF_H;
      const score =
        coverage(ink, width, height, map, [0, top], [24, top]) +
        coverage(ink, width, height, map, [0, bottom], [24, bottom]) +
        coverage(ink, width, height, map, [-0.5, 0], [-0.5, 19]) +
        coverage(ink, width, height, map, [24.5, 0], [24.5, 19]);
      if (!best || score > best.score) best = { samples: moved, score };
    }
  }
  if (!best) return null;
  let { map, used } = fit(best.samples, size * 0.35);
  if (used < MIN_CELLS) return null;

  // 위아래: 총평 상자가 있는 쪽이 아래. 상자는 격자 너비의 긴 가로선과, 격자 양옆에 맞춘 세로선이 있다
  const line = (from: [number, number], to: [number, number]) =>
    coverage(ink, width, height, map, from, to);
  const boxScore = (near: number, far: number) => {
    // 휜 쪽에서는 선이 조금 기울어 양 끝 높이를 따로 움직여 본다
    let across = 0;
    for (let v = near; v <= far; v += 0.1)
      for (const d of [-0.4, -0.2, 0, 0.2, 0.4])
        across = Math.max(across, line([1, v], [23, v + d]));
    // 상자의 옆선: 격자에서 1.5~3.5줄 떨어진 곳의 짧은 세로선
    const mid = (near + far) / 2;
    const side = (u0: number) => {
      let best = 0;
      for (let u = u0 - 0.6; u <= u0 + 0.6; u += 0.1)
        best = Math.max(best, line([u, mid - 1], [u, mid + 1]));
      return best;
    };
    return across + (side(-0.5) + side(24.5)) / 2;
  };
  if (boxScore(-6, -1.3) > boxScore(20.3, 25)) {
    const flipped = best.samples.map((s) => ({
      ...s,
      c: FORM.cols - 1 - s.c,
      r: FORM.rows - 1 - s.r,
    }));
    ({ map, used } = fit(flipped, size * 0.35));
  }
  return { map, cells: used };
}

export function findForms(img: Rgba): FormPage[] {
  const { gray, width, height, scale } =
    Math.max(img.width, img.height) > WORK
      ? shrink(img, WORK)
      : { gray: toGray(img), width: img.width, height: img.height, scale: 1 };
  const ink = inkMask(gray, width, height);
  const pages: FormPage[] = [];
  const groups = lattices(findCells(ink, width, height))
    .sort((a, b) => b.length - a.length)
    .slice(0, 4);
  for (const group of groups) {
    const found = toPage(group, ink, width, height);
    if (!found) continue;
    const map = (u: number, v: number): Pt => {
      const p = found.map(u, v);
      return { x: p.x / scale, y: p.y / scale };
    };
    pages.push({
      cells: found.cells,
      map,
      quad: [
        map(FORM.left, FORM.top),
        map(FORM.right, FORM.top),
        map(FORM.right, FORM.bottom),
        map(FORM.left, FORM.bottom),
      ],
    });
    if (pages.length === 2) break;
  }
  // 펼친 책: 글 방향(왼쪽 → 오른쪽) 순서
  const [a, b] = pages;
  if (a && b) {
    const center = b.map(12, 9.5);
    const origin = a.map(12, 9.5);
    const right = a.map(13, 9.5);
    const along =
      (center.x - origin.x) * (right.x - origin.x) +
      (center.y - origin.y) * (right.y - origin.y);
    if (along < 0) pages.reverse();
  }
  return pages;
}

// 양식 좌표대로 쪽 전체를 반듯하게 편다. 좌표는 16px마다 계산하고 사이는 잇는다
export function warpForm(
  src: Rgba,
  page: FormPage,
  width = FORM.width,
  height = FORM.height,
): Rgba {
  const STEP = 16;
  const gw = Math.ceil(width / STEP) + 1;
  const gh = Math.ceil(height / STEP) + 1;
  const xs = new Float64Array(gw * gh);
  const ys = new Float64Array(gw * gh);
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const p = page.map(
        FORM.left + ((FORM.right - FORM.left) * i * STEP) / width,
        FORM.top + ((FORM.bottom - FORM.top) * j * STEP) / height,
      );
      xs[j * gw + i] = p.x;
      ys[j * gw + i] = p.y;
    }
  }
  const out = new Uint8ClampedArray(width * height * 4);
  const { data: s, width: sw, height: sh } = src;
  const wx = [0, 0, 0, 0];
  const wy = [0, 0, 0, 0];
  // 화소마다 도는 곳: 함수를 새로 만들지 않고, 세로 방향 보간은 줄마다 한 번만 한다
  const lineX = new Float64Array(gw);
  const lineY = new Float64Array(gw);
  for (let y = 0; y < height; y++) {
    const j = Math.floor(y / STEP);
    const fy = y / STEP - j;
    for (let i = 0; i < gw; i++) {
      const k = j * gw + i;
      lineX[i] = xs[k]! * (1 - fy) + xs[k + gw]! * fy;
      lineY[i] = ys[k]! * (1 - fy) + ys[k + gw]! * fy;
    }
    for (let x = 0; x < width; x++) {
      const i = (x / STEP) | 0;
      const fx = x / STEP - i;
      let u = lineX[i]! * (1 - fx) + lineX[i + 1]! * fx;
      let v = lineY[i]! * (1 - fx) + lineY[i + 1]! * fx;
      u = u < 0 ? 0 : u > sw - 1 ? sw - 1 : u;
      v = v < 0 ? 0 : v > sh - 1 ? sh - 1 : v;
      const x0 = u | 0;
      const y0 = v | 0;
      cubicWeights(u - x0, wx);
      cubicWeights(v - y0, wy);
      const x1 = x0 > 0 ? x0 - 1 : 0;
      const x2 = x0 < sw - 1 ? x0 + 1 : sw - 1;
      const x3 = x0 < sw - 2 ? x0 + 2 : sw - 1;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let m = 0; m < 4; m++) {
        let yy = y0 + m - 1;
        yy = yy < 0 ? 0 : yy > sh - 1 ? sh - 1 : yy;
        const row = yy * sw;
        const a = (row + x1) * 4;
        const c = (row + x0) * 4;
        const d = (row + x2) * 4;
        const e = (row + x3) * 4;
        const w = wy[m]!;
        r +=
          (s[a]! * wx[0]! + s[c]! * wx[1]! + s[d]! * wx[2]! + s[e]! * wx[3]!) *
          w;
        g +=
          (s[a + 1]! * wx[0]! +
            s[c + 1]! * wx[1]! +
            s[d + 1]! * wx[2]! +
            s[e + 1]! * wx[3]!) *
          w;
        b +=
          (s[a + 2]! * wx[0]! +
            s[c + 2]! * wx[1]! +
            s[d + 2]! * wx[2]! +
            s[e + 2]! * wx[3]!) *
          w;
      }
      const o = (y * width + x) * 4;
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }
  return { data: out, width, height };
}

// 앱이 읽을 쪽을 정한다: 원고지 양식이면 양식 좌표로, 아니면(활동지, 판서 등) 종이 테두리나 글 영역으로.
// quads는 화면 안으로 맞춘 것 (보여 주기, 모서리 고치기용). forms[i]가 있으면 quads[i]는 그 쪽이다
export function readPages(img: Rgba): PagePick & { forms: FormPage[] } {
  const forms = findForms(img);
  if (forms.length === 0) return { ...findPages(img), forms };
  const inImage = (p: Pt): Pt => ({
    x: Math.min(Math.max(p.x, 0), img.width),
    y: Math.min(Math.max(p.y, 0), img.height),
  });
  const quads = forms.map((f) => f.quad.map(inImage) as Quad);
  // 펼친 책에서 한쪽만 원고지로 읽혔으면, 다른 쪽을 버리지 않고 기존 방식으로 함께 담는다
  if (forms.length === 1) {
    const other = findPages(img).quads;
    if (other.length === 2) {
      quads.push(
        ...other.filter((q) => {
          const center = {
            x: (q[0].x + q[1].x + q[2].x + q[3].x) / 4,
            y: (q[0].y + q[1].y + q[2].y + q[3].y) / 4,
          };
          return !insidePolygon(center, forms[0]!.quad);
        }),
      );
    }
  }
  return { kind: "form", quads, forms };
}
