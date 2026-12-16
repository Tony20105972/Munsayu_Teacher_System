import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { processImage } from "./process";

async function makeExifJpeg(): Promise<Buffer> {
  return sharp({
    create: {
      width: 40,
      height: 20,
      channels: 3,
      background: { r: 255, g: 0, b: 0 },
    },
  })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
}

async function makeWideJpeg(): Promise<Buffer> {
  return sharp({
    create: {
      width: 3000,
      height: 1500,
      channels: 3,
      background: { r: 0, g: 0, b: 255 },
    },
  })
    .jpeg()
    .toBuffer();
}

describe("processImage", () => {
  it("EXIF 방향을 물리적으로 회전시키고 메타데이터를 남기지 않는다", async () => {
    const input = await makeExifJpeg();
    const result = await processImage(input);

    expect(result.original.width).toBe(20);
    expect(result.original.height).toBe(40);

    const meta = await sharp(result.original.buffer).metadata();
    expect(meta.orientation).toBeUndefined();
    expect(meta.exif).toBeUndefined();
  });

  it("display는 긴 변 1600, thumb는 긴 변 480으로 줄인다", async () => {
    const input = await makeWideJpeg();
    const result = await processImage(input);

    expect(Math.max(result.display.width, result.display.height)).toBe(1600);
    expect(Math.max(result.thumb.width, result.thumb.height)).toBe(480);
  });

  it("원본 bytes는 실제 버퍼 크기와 같다", async () => {
    const input = await makeWideJpeg();
    const result = await processImage(input);

    expect(result.original.bytes).toBe(result.original.buffer.byteLength);
  });
});
