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
// 1. 배경 나누기: 사진을 1/8로 줄이고 중간값, 흐림을 걸면 글씨는 사라지고 조명과 종이 색만 남는다.
//    원본을 이 배경으로 나누면 그림자 진 곳과 밝은 곳, 누런 종이가 모두 같은 흰색이 된다
// 2. 대비: 배경에 가까운 밝기는 흰색으로, 연필처럼 옅은 글씨는 더 진하게 (감마)
// 3. 선명하게: 글자 가장자리 대비를 키운다
// 색 채널마다 따로 나누므로 빨간 펜은 빨간색으로 남는다 (흑백으로 바꾸지 않는다)
const BG_SCALE = 8;
const WHITE_AT = 0.9; // 배경 대비 90% 이상 밝으면 흰색
const INK_GAMMA = 2; // 1보다 크면 옅은 글씨가 진해진다
const LUT_SIZE = 1024;

const inkLut = (() => {
  const lut = new Uint8Array(LUT_SIZE + 1);
  for (let i = 0; i <= LUT_SIZE; i++) {
    lut[i] = Math.round(255 * Math.pow(i / LUT_SIZE, INK_GAMMA));
  }
  return lut;
})();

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
  // sharp는 한 파이프라인 안에서 resize를 median, blur보다 먼저 한다. 작은 크기에서 거르려면 나눠서 부른다
  const smallRaw = {
    raw: {
      width: small.info.width,
      height: small.info.height,
      channels: small.info.channels,
    },
  };
  const smoothed = await sharp(small.data, smallRaw)
    .median(5)
    .blur(2)
    .raw()
    .toBuffer();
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
