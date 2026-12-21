// 종이 스캔용 순수 함수: 종이 테두리 찾기, 비스듬한 종이 펴기(원근 보정), 흐림 재기, 손떨림 판정.
// 브라우저 카메라 화면(components/teacher/scan)에서 쓴다. 라이브러리 없이 픽셀 배열만 다룬다.

export type Pt = { x: number; y: number };
// 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래
export type Quad = [Pt, Pt, Pt, Pt];

export type Rgba = { data: Uint8ClampedArray; width: number; height: number };

export function toGray(img: Rgba): Uint8Array {
  const { data, width, height } = img;
  const gray = new Uint8Array(width * height);
  for (let i = 0, j = 0; j < gray.length; i += 4, j++) {
    gray[j] = (data[i]! * 77 + data[i + 1]! * 150 + data[i + 2]! * 29) >> 8;
  }
  return gray;
}

// 오츠 방법: 밝은 쪽(종이)과 어두운 쪽(책상)을 가장 잘 나누는 밝기
export function otsuThreshold(gray: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of gray) hist[v]!++;
  const total = gray.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * hist[i]!;
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let threshold = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]!;
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t]!;
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  return threshold;
}

function cross(o: Pt, a: Pt, b: Pt): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function convexHull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const lower: Pt[] = [];
  for (const p of pts) {
    while (
      lower.length >= 2 &&
      cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0
    ) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (
      upper.length >= 2 &&
      cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0
    ) {
      upper.pop();
    }
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

export function polygonArea(poly: Pt[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}

// 볼록 껍질 꼭짓점 중 넓이가 가장 큰 네 점을 고른다.
// 넓이를 가장 적게 잃는 꼭짓점부터 지워 네 개로 줄인 뒤, 각 모서리를 이웃 사이 꼭짓점으로 옮겨 보며 넓이를 키운다
function reduceToQuad(hull: Pt[]): Pt[] {
  const n = hull.length;
  const idx = hull.map((_, i) => i);
  while (idx.length > 4) {
    let minLoss = Infinity;
    let minAt = 0;
    for (let k = 0; k < idx.length; k++) {
      const prev = hull[idx[(k - 1 + idx.length) % idx.length]!]!;
      const next = hull[idx[(k + 1) % idx.length]!]!;
      const loss = Math.abs(cross(prev, hull[idx[k]!]!, next)) / 2;
      if (loss < minLoss) {
        minLoss = loss;
        minAt = k;
      }
    }
    idx.splice(minAt, 1);
  }
  const area = () => polygonArea(idx.map((i) => hull[i]!));
  let best = area();
  for (let round = 0; round < 10; round++) {
    let improved = false;
    for (let k = 0; k < 4; k++) {
      const lo = idx[(k + 3) % 4]!;
      const hi = idx[(k + 1) % 4]!;
      let bestCand = idx[k]!;
      for (let step = 1; step < n; step++) {
        const cand = (lo + step) % n;
        if (cand === hi) break;
        idx[k] = cand;
        const a = area();
        if (a > best + 1e-9) {
          best = a;
          bestCand = cand;
          improved = true;
        }
      }
      idx[k] = bestCand;
    }
    if (!improved) break;
  }
  return idx.map((i) => hull[i]!);
}

// 네 점을 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래 순서로
export function orderCorners(pts: Pt[]): Quad {
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const sorted = [...pts].sort(
    (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
  );
  // 화면 좌표(y가 아래로)에서 atan2 오름차순은 시계 방향. 왼쪽 위(x+y 최소)부터 시작
  let start = 0;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.x + sorted[i]!.y < sorted[start]!.x + sorted[start]!.y)
      start = i;
  }
  const out = [0, 1, 2, 3].map((k) => sorted[(start + k) % 4]!);
  return [out[0]!, out[1]!, out[2]!, out[3]!];
}

// 종이(밝은 사각형) 네 모서리를 찾는다. 못 찾으면 null (종이가 화면을 거의 다 채우거나, 배경과 구분이 안 될 때)
export function detectQuad(
  gray: Uint8Array,
  width: number,
  height: number,
): Quad | null {
  const total = width * height;
  const threshold = otsuThreshold(gray);
  const mask = new Uint8Array(total);
  for (let i = 0; i < total; i++) mask[i] = gray[i]! > threshold ? 1 : 0;

  // 가장 큰 밝은 덩어리
  const label = new Int32Array(total);
  const stack = new Int32Array(total);
  let bestLabel = 0;
  let bestSize = 0;
  let next = 1;
  for (let i = 0; i < total; i++) {
    if (!mask[i] || label[i]) continue;
    let top = 0;
    stack[top++] = i;
    label[i] = next;
    let size = 0;
    while (top > 0) {
      const p = stack[--top]!;
      size++;
      const x = p % width;
      const y = (p - x) / width;
      const visit = (q: number) => {
        if (mask[q] && !label[q]) {
          label[q] = next;
          stack[top++] = q;
        }
      };
      if (x > 0) visit(p - 1);
      if (x < width - 1) visit(p + 1);
      if (y > 0) visit(p - width);
      if (y < height - 1) visit(p + width);
    }
    if (size > bestSize) {
      bestSize = size;
      bestLabel = next;
    }
    next++;
  }
  if (bestSize < total * 0.12 || bestSize > total * 0.97) return null;

  // 줄마다 덩어리의 왼쪽 끝, 오른쪽 끝만 모아 볼록 껍질을 만든다
  const edge: Pt[] = [];
  for (let y = 0; y < height; y++) {
    let left = -1;
    let right = -1;
    for (let x = 0; x < width; x++) {
      if (label[y * width + x] === bestLabel) {
        if (left < 0) left = x;
        right = x;
      }
    }
    if (left >= 0) edge.push({ x: left, y }, { x: right + 1, y });
  }
  const hull = convexHull(edge);
  if (hull.length < 4) return null;
  const quad = reduceToQuad(hull);
  const area = polygonArea(quad);
  // 사각형에 가깝지 않으면(덩어리가 찌그러진 모양) 믿지 않는다
  if (area < total * 0.12 || bestSize / area < 0.85) return null;
  return orderCorners(quad);
}

// 직사각형(0..w, 0..h)의 점을 사각형 quad 위의 점으로 보내는 원근 변환 (3x3, 마지막 칸 1)
export function homography(quad: Quad, w: number, h: number): number[] {
  const src: Pt[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  const a: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i]!;
    const { x: u, y: v } = quad[i]!;
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  // 가우스 소거
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++)
      if (Math.abs(a[r]![c]!) > Math.abs(a[pivot]![c]!)) pivot = r;
    [a[c], a[pivot]] = [a[pivot]!, a[c]!];
    [b[c], b[pivot]] = [b[pivot]!, b[c]!];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = a[r]![c]! / a[c]![c]!;
      for (let k = c; k < 8; k++) a[r]![k]! -= f * a[c]![k]!;
      b[r]! -= f * b[c]!;
    }
  }
  return [...b.map((v, i) => v / a[i]![i]!), 1];
}

export function applyHomography(m: number[], x: number, y: number): Pt {
  const d = m[6]! * x + m[7]! * y + m[8]!;
  return {
    x: (m[0]! * x + m[1]! * y + m[2]!) / d,
    y: (m[3]! * x + m[4]! * y + m[5]!) / d,
  };
}

const dist = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y);

// 펼친 종이 크기: 마주 보는 변 중 긴 쪽, 긴 변이 maxEdge를 넘지 않게
export function outputSize(
  quad: Quad,
  maxEdge: number,
): { width: number; height: number } {
  const w = Math.max(dist(quad[0], quad[1]), dist(quad[3], quad[2]));
  const h = Math.max(dist(quad[0], quad[3]), dist(quad[1], quad[2]));
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

// 펼친 종이의 실제 가로세로 비율을 원근에서 되찾는다 (Zhang, He 2007 화이트보드 스캔 방법).
// 사진 가운데를 렌즈 중심으로 보고 초점거리를 구해, 비스듬히 찍혀 짧아 보이는 변을 바로잡는다.
// 정면에 가까워 초점거리를 못 구하면(또는 값이 이상하면) 마주 보는 변 길이로 정하는 outputSize와 같다
export function rectifiedSize(
  quad: Quad,
  frameWidth: number,
  frameHeight: number,
  maxEdge: number,
): { width: number; height: number } {
  const naive = outputSize(quad, maxEdge);
  const u0 = frameWidth / 2;
  const v0 = frameHeight / 2;
  const [tl, tr, br, bl] = quad;
  const h = (p: Pt) => [p.x, p.y, 1] as const;
  const crossV = (a: readonly number[], b: readonly number[]) => [
    a[1]! * b[2]! - a[2]! * b[1]!,
    a[2]! * b[0]! - a[0]! * b[2]!,
    a[0]! * b[1]! - a[1]! * b[0]!,
  ];
  const dot = (a: readonly number[], b: readonly number[]) =>
    a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const m1 = h(tl);
  const m2 = h(tr);
  const m3 = h(bl);
  const m4 = h(br);
  const k2 = dot(crossV(m1, m4), m3) / dot(crossV(m2, m4), m3);
  const k3 = dot(crossV(m1, m4), m2) / dot(crossV(m3, m4), m2);
  const n2 = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 * m2[2] - m1[2]];
  const n3 = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 * m3[2] - m1[2]];
  const zz = n2[2]! * n3[2]!;
  if (Math.abs(zz) < 1e-9) return naive;
  const f2 =
    -(
      n2[0]! * n3[0]! -
      (n2[0]! * n3[2]! + n2[2]! * n3[0]!) * u0 +
      zz * u0 * u0 +
      (n2[1]! * n3[1]! -
        (n2[1]! * n3[2]! + n2[2]! * n3[1]!) * v0 +
        zz * v0 * v0)
    ) / zz;
  if (!(f2 > 0)) return naive;
  const norm = (n: number[]) =>
    ((n[0]! - u0 * n[2]!) ** 2 + (n[1]! - v0 * n[2]!) ** 2) / f2 + n[2]! ** 2;
  const ratio = Math.sqrt(norm(n2) / norm(n3)); // 가로 / 세로
  const naiveRatio = naive.width / naive.height;
  if (
    !Number.isFinite(ratio) ||
    ratio < naiveRatio / 2 ||
    ratio > naiveRatio * 2
  ) {
    return naive;
  }
  // 긴 변을 원래 크기(마주 보는 변 중 긴 쪽)에 맞추고, 짧은 변은 비율로 정한다
  const long = Math.max(naive.width, naive.height);
  return ratio >= 1
    ? { width: long, height: Math.max(1, Math.round(long / ratio)) }
    : { width: Math.max(1, Math.round(long * ratio)), height: long };
}

// 사각형 quad 안쪽을 width x height 직사각형으로 편다 (양선형 보간)
export function warpQuad(
  src: Rgba,
  quad: Quad,
  width: number,
  height: number,
): Rgba {
  const m = homography(quad, width, height);
  const out = new Uint8ClampedArray(width * height * 4);
  const sw = src.width;
  const sh = src.height;
  const s = src.data;
  const wx = [0, 0, 0, 0];
  const wy = [0, 0, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const d = m[6]! * (x + 0.5) + m[7]! * (y + 0.5) + m[8]!;
      let u = (m[0]! * (x + 0.5) + m[1]! * (y + 0.5) + m[2]!) / d - 0.5;
      let v = (m[3]! * (x + 0.5) + m[4]! * (y + 0.5) + m[5]!) / d - 0.5;
      u = Math.min(Math.max(u, 0), sw - 1);
      v = Math.min(Math.max(v, 0), sh - 1);
      // 글자가 덜 뭉개지도록 쌍삼차(Catmull-Rom) 보간
      const x0 = Math.floor(u);
      const y0 = Math.floor(v);
      cubicWeights(u - x0, wx);
      cubicWeights(v - y0, wy);
      const o = (y * width + x) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let j = 0; j < 4; j++) {
        const yy = Math.min(Math.max(y0 + j - 1, 0), sh - 1);
        let rr = 0;
        let gg = 0;
        let bb = 0;
        for (let i = 0; i < 4; i++) {
          const xx = Math.min(Math.max(x0 + i - 1, 0), sw - 1);
          const k = (yy * sw + xx) * 4;
          rr += s[k]! * wx[i]!;
          gg += s[k + 1]! * wx[i]!;
          bb += s[k + 2]! * wx[i]!;
        }
        r += rr * wy[j]!;
        g += gg * wy[j]!;
        b += bb * wy[j]!;
      }
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = 255;
    }
  }
  return { data: out, width, height };
}

// Catmull-Rom 가중치: 점 -1, 0, 1, 2 (t는 0~1)
export function cubicWeights(t: number, w: number[]): void {
  const t2 = t * t;
  const t3 = t2 * t;
  w[0] = (-t3 + 2 * t2 - t) / 2;
  w[1] = (3 * t3 - 5 * t2 + 2) / 2;
  w[2] = (-3 * t3 + 4 * t2 + t) / 2;
  w[3] = (t3 - t2) / 2;
}

// 선명도: 라플라시안 분산. 흔들리거나 초점이 나가면 작아진다. 사각형 영역만 보려면 box를 준다
export function sharpness(
  gray: Uint8Array,
  width: number,
  height: number,
  box?: { x0: number; y0: number; x1: number; y1: number },
): number {
  const x0 = Math.max(1, Math.floor(box?.x0 ?? 1));
  const y0 = Math.max(1, Math.floor(box?.y0 ?? 1));
  const x1 = Math.min(width - 1, Math.ceil(box?.x1 ?? width - 1));
  const y1 = Math.min(height - 1, Math.ceil(box?.y1 ?? height - 1));
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = y * width + x;
      const lap =
        4 * gray[i]! -
        gray[i - 1]! -
        gray[i + 1]! -
        gray[i - width]! -
        gray[i + width]!;
      sum += lap;
      sumSq += lap * lap;
      n++;
    }
  }
  if (n === 0) return 0;
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

// 두 사각형의 모서리가 크기 대비 tolerance 안으로만 움직였으면 손이 멈춘 것
export function isSteady(a: Quad, b: Quad, tolerance = 0.02): boolean {
  const size = Math.max(dist(a[0], a[2]), dist(a[1], a[3]));
  return a.every((p, i) => dist(p, b[i]!) <= size * tolerance);
}

export function scaleQuad(q: Quad, sx: number, sy: number = sx): Quad {
  return q.map((p) => ({ x: p.x * sx, y: p.y * sy })) as Quad;
}

export function fullQuad(width: number, height: number): Quad {
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
}

// 찾은 테두리를 중심 쪽으로 조금 줄인다. 종이 가장자리에 걸친 책상 한 줄이 남지 않게
export function insetQuad(q: Quad, ratio = 0.005): Quad {
  const cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4;
  const cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
  return q.map((p) => ({
    x: p.x + (cx - p.x) * ratio * 2,
    y: p.y + (cy - p.y) * ratio * 2,
  })) as Quad;
}
