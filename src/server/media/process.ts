import "server-only";
import sharp, { type Sharp } from "sharp";

export type ProcessedVariant = {
  buffer: Buffer;
  width: number;
  height: number;
};

export type ProcessedImage = {
  original: ProcessedVariant & { bytes: number };
  display: ProcessedVariant;
  thumb: ProcessedVariant;
};

async function buildVariant(
  input: Buffer,
  build: (pipeline: Sharp) => Sharp,
): Promise<ProcessedVariant> {
  const { data, info } = await build(sharp(input).rotate()).toBuffer({
    resolveWithObject: true,
  });
  return { buffer: data, width: info.width, height: info.height };
}

const DISPLAY_EDGE = 1600;
const THUMB_EDGE = 480;

// EXIF 회전 보정(rotate()) 후 인코딩 → 메타데이터(위치 정보 포함) 제거됨 (withMetadata 안 씀)
// document: 첨삭본, 활동지처럼 종이를 찍은 사진. 화면용과 미리보기에 문서 보정을 건다. 원본은 그대로 둔다
export async function processImage(
  input: Buffer,
  options: { document?: boolean } = {},
): Promise<ProcessedImage> {
  const original = await buildVariant(input, (p) => p.jpeg({ quality: 90 }));
  if (options.document) {
    const doc = await enhanceDocument(input, DISPLAY_EDGE);
    const raw = {
      raw: { width: doc.width, height: doc.height, channels: 3 as const },
    };
    const display = await buildVariant(doc.data, () =>
      sharp(doc.data, raw).webp({ quality: 82 }),
    );
    const thumb = await buildVariant(doc.data, () =>
      sharp(doc.data, raw)
        .resize({
          width: THUMB_EDGE,
          height: THUMB_EDGE,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 72 }),
    );
    return {
      original: { ...original, bytes: original.buffer.byteLength },
      display,
      thumb,
    };
  }
  const display = await buildVariant(input, (p) =>
    p
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 80 }),
  );
  const thumb = await buildVariant(input, (p) =>
    p
      .resize({
        width: 480,
        height: 480,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 70 }),
  );
  return {
    original: { ...original, bytes: original.buffer.byteLength },
    display,
    thumb,
  };
}

// ---------- 문서 보정 ----------
// 1. 종이색 점만 골라(paperBackground) 조명과 종이 색을 잰다. 색 상자나 진한 배경은 그림자로 보지 않는다
// 2. 원본을 이 배경으로 나누면 그림자 진 곳과 밝은 곳, 누런 종이가 모두 같은 흰색이 되고, 색 상자는 색이 남는다
// 3. 대비: 배경에 가까운 밝기는 흰색으로, 옅은 글씨는 조금 진하게 (감마)
// 4. 선명하게: 글자 가장자리 대비를 키운다
// 색 채널마다 따로 나누므로 빨간 펜은 빨간색으로 남는다 (흑백으로 바꾸지 않는다)
const BG_SCALE = 8;
const WHITE_AT = 0.96; // 배경 대비 96% 이상 밝으면 흰색 (연한 밑줄과 원고지 칸선은 남긴다)
const INK_GAMMA = 1.5; // 1보다 크면 옅은 글씨가 진해진다
const PAPER_CHROMA = 0.028; // 종이 색에서 이만큼 벗어나면 색칠된 곳
const PAPER_LEVEL = 0.85; // 주변 종이 밝기의 85%보다 어두우면 종이가 아니다
const LUT_SIZE = 1024;

const inkLut = (() => {
  const lut = new Uint8Array(LUT_SIZE + 1);
  for (let i = 0; i <= LUT_SIZE; i++) {
    lut[i] = Math.round(255 * Math.pow(i / LUT_SIZE, INK_GAMMA));
  }
  return lut;
})();

// 반지름 r 정사각형 안의 합 (적분 이미지)
function boxSum(src: Float32Array, w: number, h: number, r: number) {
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
      out[y * w + x] =
        sat[y1 * (w + 1) + x1]! -
        sat[y0 * (w + 1) + x1]! -
        sat[y1 * (w + 1) + x0]! +
        sat[y0 * (w + 1) + x0]!;
    }
  }
  return out;
}

// 작은 그림에서 종이색 점만 평균 내어 배경을 만든다. 종이가 없는 넓은 곳(색 상자)은 더 넓은 주변에서 빌려 온다
function paperBackground(rgb: Buffer, w: number, h: number): Buffer {
  const n = w * h;
  const luma = new Float32Array(n);
  const cr = new Float32Array(n);
  const cg = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = rgb[i * 3]!;
    const g = rgb[i * 3 + 1]!;
    const b = rgb[i * 3 + 2]!;
    const sum = r + g + b || 1;
    luma[i] = sum / 3;
    cr[i] = r / sum;
    cg[i] = g / sum;
  }
  // 종이 색: 밝은 절반의 중간값
  const sorted = Float32Array.from(luma).sort();
  const half = sorted[n >> 1]!;
  const top = sorted[Math.floor(n * 0.95)]!;
  const median = (v: Float32Array) => {
    const picked = v.filter((_, i) => luma[i]! >= half).sort();
    return picked[picked.length >> 1]!;
  };
  const paperR = median(cr);
  const paperG = median(cg);
  const neutral = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    neutral[i] =
      Math.hypot(cr[i]! - paperR, cg[i]! - paperG) < PAPER_CHROMA ? 1 : 0;
  }

  const near = Math.max(2, Math.round(Math.max(w, h) / 24));
  const far = near * 5;
  const mask = new Float32Array(n);
  for (let i = 0; i < n; i++)
    mask[i] = neutral[i]! && luma[i]! > top * 0.35 ? 1 : 0;
  const channels = [0, 1, 2].map((c) => {
    const v = new Float32Array(n);
    for (let i = 0; i < n; i++) v[i] = rgb[i * 3 + c]!;
    return v;
  });

  const estimate = (values: Float32Array) => {
    const v = new Float32Array(n);
    for (let i = 0; i < n; i++) v[i] = values[i]! * mask[i]!;
    const sumNear = boxSum(v, w, h, near);
    const countNear = boxSum(mask, w, h, near);
    const sumFar = boxSum(v, w, h, far);
    const countFar = boxSum(mask, w, h, far);
    let all = 0;
    let allCount = 0;
    for (let i = 0; i < n; i++) {
      all += v[i]!;
      allCount += mask[i]!;
    }
    const global = allCount > 0 ? all / allCount : 255;
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const wide = (sumFar[i]! + global) / (countFar[i]! + 1);
      // 주변에 종이가 적을수록 넓은 주변의 값을 더 믿는다
      out[i] = (sumNear[i]! + 8 * wide) / (countNear[i]! + 8);
    }
    return out;
  };

  // 두 번 걸러, 배경보다 뚜렷이 어두운 점(글씨, 회색 상자)을 뺀다
  for (let pass = 0; pass < 2; pass++) {
    const level = estimate(luma);
    for (let i = 0; i < n; i++)
      mask[i] = neutral[i]! && luma[i]! > level[i]! * PAPER_LEVEL ? 1 : 0;
  }

  const out = Buffer.alloc(n * 3);
  channels.forEach((values, c) => {
    const bg = estimate(values);
    for (let i = 0; i < n; i++) out[i * 3 + c] = Math.round(bg[i]!);
  });
  return out;
}

export async function enhanceDocument(
  input: Buffer,
  maxEdge: number,
): Promise<{ data: Buffer; width: number; height: number }> {
  const base = await sharp(input)
    .rotate()
    .resize({
      width: maxEdge,
      height: maxEdge,
      fit: "inside",
      withoutEnlargement: true,
    })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = base.info;
  const raw = { raw: { width, height, channels } };

  const small = await sharp(base.data, raw)
    .resize(
      Math.max(1, Math.round(width / BG_SCALE)),
      Math.max(1, Math.round(height / BG_SCALE)),
      {
        fit: "fill",
      },
    )
    .raw()
    .toBuffer({ resolveWithObject: true });
  const sw = small.info.width;
  const sh = small.info.height;
  const smallRaw = {
    raw: { width: sw, height: sh, channels: 3 as const },
  };
  const smoothed = paperBackground(small.data, sw, sh);
  const background = await sharp(smoothed, smallRaw)
    .resize(width, height, { fit: "fill", kernel: "cubic" })
    .raw()
    .toBuffer();

  const out = Buffer.alloc(base.data.length);
  for (let i = 0; i < out.length; i++) {
    const ratio = base.data[i]! / Math.max(background[i]!, 1) / WHITE_AT;
    out[i] = inkLut[ratio >= 1 ? LUT_SIZE : Math.round(ratio * LUT_SIZE)]!;
  }

  const data = await sharp(out, raw).sharpen({ sigma: 1 }).raw().toBuffer();
  return { data, width, height };
}
