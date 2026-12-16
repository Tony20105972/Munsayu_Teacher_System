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

// EXIF 회전 보정(rotate()) 후 인코딩 → 메타데이터(위치 정보 포함) 제거됨 (withMetadata 안 씀)
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const original = await buildVariant(input, (p) => p.jpeg({ quality: 90 }));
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
