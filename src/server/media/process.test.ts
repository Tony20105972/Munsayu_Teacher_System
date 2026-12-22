import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { enhanceDocument, processImage } from "./process";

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

// 그림자 진 누런 종이 위 검은 글씨와 빨간 펜: 왼쪽은 밝고 오른쪽으로 갈수록 어두워진다
async function makePaperPhoto() {
  const width = 800;
  const height = 400;
  const data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const light = 1 - 0.5 * (x / width); // 오른쪽 끝은 절반 밝기
      let [r, g, b] = [250, 240, 215]; // 누런 종이
      if (y >= 100 && y < 112 && x >= 40 && x < 760) [r, g, b] = [40, 40, 45]; // 검은 글씨
      if (y >= 200 && y < 212 && x >= 40 && x < 760) [r, g, b] = [200, 30, 35]; // 빨간 펜
      if (y >= 300 && y < 306 && x >= 40 && x < 760)
        [r, g, b] = [150, 145, 140]; // 옅은 연필
      const i = (y * width + x) * 3;
      data[i] = r * light;
      data[i + 1] = g * light;
      data[i + 2] = b * light;
    }
  }
  return sharp(data, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 92 })
    .toBuffer();
}

describe("문서 보정", () => {
  it("그림자와 종이 색을 지워 배경을 고르게 하얗게 만든다", async () => {
    const doc = await enhanceDocument(await makePaperPhoto(), 1600);
    const px = (x: number, y: number) => {
      const i = (y * doc.width + x) * 3;
      return [doc.data[i]!, doc.data[i + 1]!, doc.data[i + 2]!];
    };
    for (const x of [60, 400, 740]) {
      for (const c of px(x, 160)) expect(c).toBeGreaterThan(235);
    }
    // 검은 글씨는 밝은 곳이든 그림자 속이든 진하게
    for (const x of [60, 740]) {
      for (const c of px(x, 106)) expect(c).toBeLessThan(70);
    }
    // 빨간 펜은 빨간색으로 남는다
    const [r, g, b] = px(400, 206);
    expect(r).toBeGreaterThan(170);
    expect(g).toBeLessThan(80);
    expect(b).toBeLessThan(80);
    // 옅은 연필은 원본보다 진해진다 (원본은 배경의 약 60% 밝기)
    expect(px(400, 303)[0]).toBeLessThan(150);
  });

  it("색 상자, 진한 배경의 흰 글씨, 연한 글씨를 지우지 않는다", async () => {
    const width = 800;
    const height = 800;
    const data = Buffer.alloc(width * height * 3);
    const paint = (
      x0: number,
      y0: number,
      w: number,
      h: number,
      c: number[],
    ) => {
      for (let y = y0; y < y0 + h; y++) {
        for (let x = x0; x < x0 + w; x++) data.set(c, (y * width + x) * 3);
      }
    };
    paint(0, 0, width, height, [225, 218, 205]); // 조명 아래 종이
    paint(80, 80, 640, 200, [150, 75, 55]); // 갈색 제목 상자
    paint(160, 160, 300, 30, [235, 230, 225]); // 상자 안 흰 글씨
    paint(80, 360, 640, 160, [220, 180, 170]); // 분홍 표 칸
    paint(80, 640, 640, 8, [170, 165, 155]); // 연한 글씨
    const input = await sharp(data, { raw: { width, height, channels: 3 } })
      .jpeg({ quality: 95 })
      .toBuffer();
    const doc = await enhanceDocument(input, 1600);
    const px = (x: number, y: number) => {
      const i = (y * doc.width + x) * 3;
      return [doc.data[i]!, doc.data[i + 1]!, doc.data[i + 2]!];
    };
    // 상자 가운데도 갈색 그대로, 글씨는 희게
    const [r, g, b] = px(600, 180);
    expect(r).toBeLessThan(180);
    expect(r).toBeGreaterThan(g! + 30);
    expect(g).toBeGreaterThanOrEqual(b!);
    expect(px(300, 175)[1]).toBeGreaterThan(230);
    // 분홍 칸은 흰색이 되지 않는다
    expect(px(400, 440)[1]).toBeLessThan(220);
    expect(px(400, 440)[0]).toBeGreaterThan(230);
    // 종이는 하얗게, 연한 글씨는 보이게
    for (const c of px(400, 580)) expect(c).toBeGreaterThan(240);
    expect(px(400, 644)[0]).toBeLessThan(180);
  });

  it("document 옵션이면 화면용과 미리보기에 보정을 걸고 원본은 그대로 둔다", async () => {
    const input = await makePaperPhoto();
    const plain = await processImage(input);
    const doc = await processImage(input, { document: true });
    expect(doc.original.bytes).toBe(plain.original.bytes);
    expect(doc.display.width).toBe(800);
    expect(doc.thumb.width).toBe(480);
    const stats = await sharp(doc.display.buffer).stats();
    const plainStats = await sharp(plain.display.buffer).stats();
    expect(stats.channels[2]!.mean).toBeGreaterThan(
      plainStats.channels[2]!.mean + 40,
    );
  });
});
