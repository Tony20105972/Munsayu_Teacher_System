// 휜 종이 펴기(Flat): 원고지 칸 줄, 글줄처럼 곧아야 할 가로줄(과 원고지 세로줄)을 찾아 곡선으로 맞추고,
// 그 곡선이 곧은 직선이 되도록 픽셀을 옮긴다. 원근 보정(scan.ts warpQuad) 다음에 쓴다.
// 라이브러리 없이 픽셀 배열만 다룬다. 결과가 오히려 나빠지면(곧음 지표가 커지면) 펴지 않은 그림을 그대로 쓴다.

import { cubicWeights, type Rgba } from "./scan";

export type Gray = { data: Uint8Array; width: number; height: number };

// 줄 하나: 가로줄이면 y = f(x), 세로줄이면 x = f(y). coef는 정규화한 좌표 t = (u / 길이 - 0.5)의 다항식
export type Line = { coef: number[]; points: { u: number; v: number }[] };

const ANALYZE_EDGE = 1000;
// 이보다 곧으면(높이 1000px 기준 px) 펴지 않는다
export const MIN_BEND = 0.7;
const STRIPS = 24;

export function grayOf(img: Rgba): Gray {
  const { data, width, height } = img;
  const g = new Uint8Array(width * height);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) {
    g[j] = (data[i]! * 77 + data[i + 1]! * 150 + data[i + 2]! * 29) >> 8;
  }
  return { data: g, width, height };
}

export function downscaleGray(
  g: Gray,
  maxEdge: number,
): { gray: Gray; scale: number } {
  const scale = Math.min(1, maxEdge / Math.max(g.width, g.height));
  if (scale === 1) return { gray: g, scale };
  const w = Math.max(1, Math.round(g.width * scale));
  const h = Math.max(1, Math.round(g.height * scale));
  const out = new Uint8Array(w * h);
  const step = 1 / scale;
  // 가로 구간은 줄마다 같으므로 한 번만 계산한다
  const from = new Int32Array(w);
  const to = new Int32Array(w);
  for (let x = 0; x < w; x++) {
    from[x] = Math.floor(x * step);
    to[x] = Math.max(
      Math.min(g.width, Math.floor((x + 1) * step)),
      from[x]! + 1,
    );
  }
  const data = g.data;
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * step);
    const y1 = Math.max(Math.min(g.height, Math.floor((y + 1) * step)), y0 + 1);
    for (let x = 0; x < w; x++) {
      const x0 = from[x]!;
      const x1 = to[x]!;
      let sum = 0;
      for (let yy = y0; yy < y1; yy++) {
        const row = yy * g.width;
        for (let xx = x0; xx < x1; xx++) sum += data[row + xx]!;
      }
      out[y * w + x] = sum / ((y1 - y0) * (x1 - x0));
    }
  }
  return { gray: { data: out, width: w, height: h }, scale };
}

export function transpose(g: Gray): Gray {
  const out = new Uint8Array(g.data.length);
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++)
      out[x * g.height + y] = g.data[y * g.width + x]!;
  }
  return { data: out, width: g.height, height: g.width };
}

// 잉크 지도: 주변 밝기(상자 평균)보다 얼마나 어두운지. 그림자, 종이 색과 상관없이 줄과 글씨만 남는다
export function inkMap(g: Gray): Float32Array {
  const { data, width: w, height: h } = g;
  const r = Math.max(6, Math.round(Math.max(w, h) / 40));
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += data[y * w + x]!;
      integral[(y + 1) * (w + 1) + x + 1] =
        integral[y * (w + 1) + x + 1]! + row;
    }
  }
  const ink = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const sum =
        integral[y1 * (w + 1) + x1]! -
        integral[y0 * (w + 1) + x1]! -
        integral[y1 * (w + 1) + x0]! +
        integral[y0 * (w + 1) + x0]!;
      const bg = sum / ((y1 - y0) * (x1 - x0));
      const d = bg - data[y * w + x]! - 6;
      ink[y * w + x] = d > 0 ? d : 0;
    }
  }
  return ink;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
}

// 띠(세로로 자른 조각)마다 가로 방향 잉크 합의 봉우리 = 그 띠에서 가로줄이 지나는 높이
function stripPeaks(ink: Float32Array, w: number, h: number, strips: number) {
  const minDist = Math.max(3, Math.round(h / 250));
  const result: number[][] = [];
  for (let s = 0; s < strips; s++) {
    const x0 = Math.floor((s * w) / strips);
    const x1 = Math.floor(((s + 1) * w) / strips);
    const prof = new Float32Array(h);
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = x0; x < x1; x++) sum += ink[y * w + x]!;
      prof[y] = sum;
    }
    const sm = new Float32Array(h);
    for (let y = 0; y < h; y++) {
      sm[y] =
        (prof[Math.max(0, y - 1)]! +
          prof[y]! * 2 +
          prof[Math.min(h - 1, y + 1)]!) /
        4;
    }
    let mean = 0;
    for (const v of sm) mean += v;
    mean /= h;
    let varSum = 0;
    for (const v of sm) varSum += (v - mean) * (v - mean);
    const threshold = mean + Math.sqrt(varSum / h) * 0.3;
    const peaks: number[] = [];
    for (let y = 1; y < h - 1; y++) {
      const v = sm[y]!;
      if (v < threshold) continue;
      let isMax = true;
      for (let d = 1; d <= minDist && isMax; d++) {
        if ((y - d >= 0 && sm[y - d]! > v) || (y + d < h && sm[y + d]! >= v))
          isMax = false;
      }
      if (isMax) {
        // 무게중심으로 소수점 위치
        const a = sm[y - 1]!;
        const c = sm[y + 1]!;
        const den = a - 2 * v + c;
        peaks.push(den !== 0 ? y + (0.5 * (a - c)) / den : y);
      }
    }
    result.push(peaks);
  }
  return result;
}

function polyfit(
  points: { u: number; v: number }[],
  length: number,
  degree: number,
): number[] {
  const n = degree + 1;
  const a = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0));
  for (const p of points) {
    const t = p.u / length - 0.5;
    const pw: number[] = [1];
    for (let k = 1; k < 2 * n; k++) pw.push(pw[k - 1]! * t);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) a[i]![j]! += pw[i + j]!;
      a[i]![n]! += pw[i]! * p.v;
    }
  }
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++)
      if (Math.abs(a[r]![c]!) > Math.abs(a[pivot]![c]!)) pivot = r;
    [a[c], a[pivot]] = [a[pivot]!, a[c]!];
    if (Math.abs(a[c]![c]!) < 1e-12) return [median(points.map((p) => p.v))];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = a[r]![c]! / a[c]![c]!;
      for (let k = c; k <= n; k++) a[r]![k]! -= f * a[c]![k]!;
    }
  }
  return a.map((row, i) => row[n]! / row[i]!);
}

export function evalLine(coef: number[], u: number, length: number): number {
  const t = u / length - 0.5;
  let v = 0;
  for (let k = coef.length - 1; k >= 0; k--) v = v * t + coef[k]!;
  return v;
}

// 가로줄 찾기: 띠마다 봉우리에서 출발해 양옆 띠로 가장 가까운 봉우리를 따라간다.
// 한 띠의 봉우리가 글씨에 가려 빠져도 다른 띠에서 출발한 줄이 채운다. 같은 줄은 하나로 합친다
export function detectLines(
  ink: Float32Array,
  w: number,
  h: number,
  degree = 3,
): Line[] {
  const peaks = stripPeaks(ink, w, h, STRIPS);
  const allGaps: number[] = [];
  for (const ps of peaks)
    for (let i = 1; i < ps.length; i++) allGaps.push(ps[i]! - ps[i - 1]!);
  if (allGaps.length < 2) return [];
  const spacing = Math.max(4, median(allGaps));
  const tol = spacing * 0.35;
  const stripX = (s: number) => ((s + 0.5) * w) / STRIPS;

  const track = (start: number, seed: number) => {
    const points = [{ u: stripX(start), v: seed }];
    for (const dir of [1, -1]) {
      let prev = seed;
      let slope = 0;
      let misses = 0;
      for (let s = start + dir; s >= 0 && s < STRIPS; s += dir) {
        const pred = prev + slope;
        let best: number | null = null;
        for (const p of peaks[s]!) {
          if (
            Math.abs(p - pred) <= tol &&
            (best === null || Math.abs(p - pred) < Math.abs(best - pred))
          ) {
            best = p;
          }
        }
        if (best === null) {
          if (++misses > 3) break;
          prev = pred;
          continue;
        }
        misses = 0;
        slope = best - prev;
        prev = best;
        points.push({ u: stripX(s), v: best });
      }
    }
    return points.sort((a, b) => a.u - b.u);
  };

  const candidates: Line[] = [];
  for (let s = 0; s < STRIPS; s += 2) {
    for (const seed of peaks[s]!) {
      let points = track(s, seed);
      if (points.length < STRIPS * 0.6) continue;
      // 옆 줄로 건너뛴 점은 빼고 다시 맞춘다
      let coef = polyfit(points, w, Math.min(degree, points.length - 1));
      points = points.filter(
        (p) => Math.abs(p.v - evalLine(coef, p.u, w)) <= spacing * 0.2,
      );
      if (points.length < STRIPS * 0.6) continue;
      coef = polyfit(points, w, Math.min(degree, points.length - 1));
      candidates.push({ coef, points });
    }
  }
  const at = (l: Line) => evalLine(l.coef, w / 2, w);
  candidates.sort((a, b) => b.points.length - a.points.length);
  // 줄 간격: 거의 모든 띠에서 이어진 줄끼리의 간격 (글씨 봉우리가 섞인 spacing보다 정확하다)
  const strongCenters = candidates
    .filter((c) => c.points.length >= STRIPS * 0.85)
    .map(at)
    .sort((a, b) => a - b)
    .filter((c, i, arr) => i === 0 || c - arr[i - 1]! > 3);
  const strongGaps = strongCenters
    .slice(1)
    .map((c, i) => c - strongCenters[i]!);
  const lineSpacing = strongGaps.length >= 2 ? median(strongGaps) : spacing;
  const kept: Line[] = [];
  for (const line of candidates) {
    // 이미 고른 줄(점이 더 많은 줄)과 너무 가깝거나, 가로지르면(글씨 획을 따라 비스듬히 간 줄) 뺀다
    const conflict = kept.some((k) => {
      let sign = 0;
      for (let i = 0; i <= 8; i++) {
        const u = (w * i) / 8;
        const d = evalLine(line.coef, u, w) - evalLine(k.coef, u, w);
        if (Math.abs(d) < lineSpacing * 0.6) return true;
        const sd = Math.sign(d);
        if (sign !== 0 && sd !== sign) return true;
        sign = sd;
      }
      return false;
    });
    if (!conflict) kept.push(line);
  }
  kept.sort((a, b) => at(a) - at(b));
  return kept;
}

// ---------- 지표 ----------

export type LineMetrics = {
  count: number;
  // 줄이 곧은 직선에서 벗어난 정도 (점과 맞춘 직선 사이 거리의 제곱평균, 높이 1000px 기준)
  straightness: number;
  // 줄 간격이 고른 정도 (변동계수, 0에 가까울수록 고름)
  spacingCV: number;
  // 줄의 평균 기울기 (도)
  skewDeg: number;
};

// 줄 찾기와 지표를 한 번에. 찾기가 비싸므로 같은 그림은 다시 찾지 않고 이 결과를 돌려 쓴다
function analyzeLines(g: Gray) {
  const { gray } = downscaleGray(g, ANALYZE_EDGE);
  const lines = detectLines(inkMap(gray), gray.width, gray.height, 3);
  return { gray, lines, metrics: metricsOf(lines, gray.width, gray.height) };
}

function metricsOf(lines: Line[], w: number, h: number): LineMetrics {
  if (lines.length < 2)
    return {
      count: lines.length,
      straightness: NaN,
      spacingCV: NaN,
      skewDeg: NaN,
    };
  let sq = 0;
  let n = 0;
  let slopeSum = 0;
  for (const line of lines) {
    const fit = polyfit(line.points, w, 1);
    slopeSum += fit[1] ?? 0;
    for (const p of line.points) {
      const d = p.v - evalLine(fit, p.u, w);
      sq += d * d;
      n++;
    }
  }
  const per1000 = 1000 / h;
  return {
    count: lines.length,
    straightness: Math.sqrt(sq / n) * per1000,
    spacingCV: spacingCVOf(lines, w),
    skewDeg: (Math.atan(slopeSum / lines.length / w) * 180) / Math.PI,
  };
}

export function measureLines(g: Gray): LineMetrics {
  return analyzeLines(g).metrics;
}

// 선명도: 라플라시안 분산 (긴 변 1000px로 맞춘 뒤). 글자 가장자리가 또렷할수록 크다
export function sharpnessScore(g: Gray): number {
  const { gray } = downscaleGray(g, ANALYZE_EDGE);
  const { data, width: w, height: h } = gray;
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap =
        4 * data[i]! -
        data[i - 1]! -
        data[i + 1]! -
        data[i - w]! -
        data[i + w]!;
      sum += lap;
      sumSq += lap * lap;
      n++;
    }
  }
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

// 글자 대비: 잉크(오츠 기준 어두운 쪽)와 종이의 평균 밝기 차이 (0~1). 클수록 글자 인식이 쉽다
export function inkContrast(g: Gray): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of g.data) hist[v]!++;
  const total = g.data.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * hist[i]!;
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let t = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]!;
    if (!wB || wB === total) continue;
    sumB += i * hist[i]!;
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / (total - wB);
    const between = wB * (total - wB) * (mB - mF) ** 2;
    if (between > best) {
      best = between;
      t = i;
    }
  }
  let dark = 0;
  let nd = 0;
  let light = 0;
  let nl = 0;
  for (const v of g.data) {
    if (v <= t) {
      dark += v;
      nd++;
    } else {
      light += v;
      nl++;
    }
  }
  return nd && nl ? (light / nl - dark / nd) / 255 : 0;
}

// ---------- 펴기 ----------

// 휨 모양을 매끈한 곡면 하나로 맞춘다: 줄 위 점마다 "가운데 높이에서 얼마나 벗어났나"(offset)를
// x(4차)와 높이(2차) 다항식으로 맞춘다. 줄 하나를 잘못 찾아도 그 자리만 접히지 않도록,
// 많이 벗어난 점은 빼고 다시 맞춘다
const SURFACE_X = 4;
const SURFACE_Y = 2;

type Surface = {
  c: number[];
  aw: number;
  ah: number;
  tMin: number;
  tMax: number;
};

function surfaceTerms(x: number, t: number, aw: number, ah: number): number[] {
  const xn = x / aw - 0.5;
  const yn = t / ah - 0.5;
  const terms: number[] = [];
  for (let j = 0; j <= SURFACE_Y; j++) {
    for (let i = 0; i <= SURFACE_X; i++) terms.push(xn ** i * yn ** j);
  }
  return terms;
}

function solve(a: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) {
      if (Math.abs(m[r]![c]!) > Math.abs(m[pivot]![c]!)) pivot = r;
    }
    [m[c], m[pivot]] = [m[pivot]!, m[c]!];
    if (Math.abs(m[c]![c]!) < 1e-12) return null;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r]![c]! / m[c]![c]!;
      for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]!;
    }
  }
  return m.map((row, i) => row[n]! / row[i]!);
}

function fitSurface(lines: Line[], aw: number, ah: number): Surface | null {
  type P = { x: number; t: number; off: number };
  const pts: P[] = [];
  for (const line of lines) {
    const t = evalLine(line.coef, aw / 2, aw);
    for (const p of line.points) pts.push({ x: p.u, t, off: p.v - t });
  }
  const nTerms = (SURFACE_X + 1) * (SURFACE_Y + 1);
  if (pts.length < nTerms * 3) return null;
  let use = pts;
  let c: number[] | null = null;
  for (let round = 0; round < 3; round++) {
    const ata = Array.from({ length: nTerms }, () =>
      new Array<number>(nTerms).fill(0),
    );
    const atb = new Array<number>(nTerms).fill(0);
    for (const p of use) {
      const tm = surfaceTerms(p.x, p.t, aw, ah);
      for (let i = 0; i < nTerms; i++) {
        atb[i]! += tm[i]! * p.off;
        for (let j = 0; j < nTerms; j++) ata[i]![j]! += tm[i]! * tm[j]!;
      }
    }
    c = solve(ata, atb);
    if (!c) return null;
    const coef = c;
    const res = use.map((p) => {
      const tm = surfaceTerms(p.x, p.t, aw, ah);
      return Math.abs(p.off - tm.reduce((s, v, i) => s + v * coef[i]!, 0));
    });
    const limit = Math.max(1, median(res) * 3);
    const next = use.filter((_, i) => res[i]! <= limit);
    if (next.length === use.length || next.length < nTerms * 3) break;
    use = next;
  }
  const ts = lines.map((l) => evalLine(l.coef, aw / 2, aw));
  return { c: c!, aw, ah, tMin: Math.min(...ts), tMax: Math.max(...ts) };
}

// 곡면만큼 세로로 옮겨 가로줄을 곧게 편다 (출력 Y의 원래 자리 = Y + offset)
function remapRows(img: Rgba, sf: Surface): Rgba {
  const { width: W, height: H, data } = img;
  const kx = sf.aw / W;
  const ky = H / sf.ah;
  const out = new Uint8ClampedArray(data.length);
  // 열마다 같은 값(곡면의 가로 방향 계산)은 먼저 구해 두고, 화소는 메모리 순서(가로줄)대로 돈다
  const coefY = new Float64Array(W * (SURFACE_Y + 1));
  for (let X = 0; X < W; X++) {
    const xn = (X * kx) / sf.aw - 0.5;
    for (let j = 0; j <= SURFACE_Y; j++) {
      let v = 0;
      for (let i = SURFACE_X; i >= 0; i--) {
        v = v * xn + sf.c[j * (SURFACE_X + 1) + i]!;
      }
      coefY[X * (SURFACE_Y + 1) + j] = v;
    }
  }
  const w4 = [0, 0, 0, 0];
  const stride = W * 4;
  for (let Y = 0; Y < H; Y++) {
    // 줄이 없는 위, 아래 여백은 가장 가까운 줄의 휨을 그대로 쓴다 (다항식이 튀지 않게)
    const t = Math.min(Math.max(Y / ky, sf.tMin), sf.tMax);
    const yn = t / sf.ah - 0.5;
    for (let X = 0; X < W; X++) {
      let off = 0;
      for (let j = SURFACE_Y; j >= 0; j--) {
        off = off * yn + coefY[X * (SURFACE_Y + 1) + j]!;
      }
      let sy = Y + off * ky;
      sy = sy < 0 ? 0 : sy > H - 1 ? H - 1 : sy;
      // 세로 한 방향 Catmull-Rom 보간 (글자가 덜 뭉개지게)
      const y0 = sy | 0;
      cubicWeights(sy - y0, w4);
      const x4 = X * 4;
      const a = (y0 > 0 ? y0 - 1 : 0) * stride + x4;
      const b = y0 * stride + x4;
      const c = (y0 < H - 1 ? y0 + 1 : H - 1) * stride + x4;
      const d = (y0 < H - 2 ? y0 + 2 : H - 1) * stride + x4;
      const o = Y * stride + x4;
      for (let ch = 0; ch < 3; ch++) {
        out[o + ch] =
          data[a + ch]! * w4[0]! +
          data[b + ch]! * w4[1]! +
          data[c + ch]! * w4[2]! +
          data[d + ch]! * w4[3]!;
      }
      out[o + 3] = 255;
    }
  }
  return { data: out, width: W, height: H };
}

function transposeRgba(img: Rgba): Rgba {
  const { width: W, height: H, data } = img;
  const out = new Uint8ClampedArray(data.length);
  // 화소 하나(4바이트)를 한 번에 옮긴다
  const from = new Uint32Array(data.buffer, data.byteOffset, W * H);
  const to = new Uint32Array(out.buffer);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) to[x * H + y] = from[y * W + x]!;
  }
  return { data: out, width: H, height: W };
}

// 줄 간격이 고른 정도. 줄 하나를 못 찾아 간격이 두 배가 된 곳은 두 칸으로 나눠 센다 (줄 하나 놓쳤다고 크게 튀지 않게)
function spacingCVOf(lines: Line[], length: number): number {
  const c = lines.map((l) => evalLine(l.coef, length / 2, length));
  const gaps = c.slice(1).map((v, i) => v - c[i]!);
  if (gaps.length === 0) return NaN;
  const med = median(gaps);
  if (!(med > 0)) return NaN;
  const unit = gaps.map((g) => g / Math.max(1, Math.round(g / med)));
  const m = unit.reduce((s, x) => s + x, 0) / unit.length;
  return (
    Math.sqrt(unit.reduce((s, x) => s + (x - m) ** 2, 0) / unit.length) / m
  );
}

export type DewarpReport = {
  rows: number; // 찾은 가로줄 수
  cols: number; // 찾은 세로줄 수 (원고지 칸)
  rowsApplied: boolean;
  colsApplied: boolean;
  before: LineMetrics;
  after: LineMetrics;
};

// 펴기 한 방향: 찾아 둔 줄로 펴고, 곧음 지표가 나아졌을 때만 받아들인다
function dewarpAxis(
  img: Rgba,
  vertical: boolean,
  found: ReturnType<typeof analyzeLines>,
  minLines: number,
  requireRegular: boolean,
) {
  const { gray, lines, metrics } = found;
  const skip = { img, count: lines.length, flat: null };
  if (lines.length < minLines) return skip;
  if (requireRegular && !(spacingCVOf(lines, gray.width) < 0.25)) return skip;
  // 이미 곧으면(휨이 MIN_BEND 미만) 펴지 않는다: 다시 그리면 그만큼 흐려진다
  if (!(metrics.straightness >= MIN_BEND)) return skip;
  const surface = fitSurface(lines, gray.width, gray.height);
  if (!surface) return skip;
  const flat = remapRows(vertical ? transposeRgba(img) : img, surface);
  // 펴서 20% 넘게 곧아지지 않으면 받아들이지 않는다
  const flatGray = grayOf(flat);
  const after = analyzeLines(flatGray);
  if (!(after.metrics.straightness < metrics.straightness * 0.8)) return skip;
  return {
    img: vertical ? transposeRgba(flat) : flat,
    count: lines.length,
    flat: { gray: flatGray, found: after },
  };
}

// 원근 보정이 끝난 종이 그림을 편다. 가로줄(원고지 줄, 글줄) 다음 세로줄(원고지 칸, 고르게 놓였을 때만)
export function dewarp(img: Rgba): { image: Rgba; report: DewarpReport } {
  const gray = grayOf(img);
  const first = analyzeLines(gray);
  const rows = dewarpAxis(img, false, first, 3, false);
  // 세로줄은 흑백 그림을 뒤집어 찾는다 (색 그림은 실제로 펼 때만 뒤집는다)
  const side = analyzeLines(transpose(rows.flat?.gray ?? gray));
  const cols = dewarpAxis(rows.img, true, side, 6, true);
  return {
    image: cols.img,
    report: {
      rows: rows.count,
      cols: cols.count,
      rowsApplied: rows.flat !== null,
      colsApplied: cols.flat !== null,
      before: first.metrics,
      after: cols.flat
        ? measureLines(grayOf(cols.img))
        : (rows.flat?.found.metrics ?? first.metrics),
    },
  };
}
