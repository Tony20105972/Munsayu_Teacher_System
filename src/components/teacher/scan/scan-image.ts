// 스캔 화면에서 쓰는 브라우저 쪽 도우미: 캔버스로 프레임을 읽고, src/lib/scan의 순수 함수로 찾고 편다
import {
  detectQuad,
  insetQuad,
  fullQuad,
  scaleQuad,
  sharpness,
  toGray,
  type Quad,
} from "@/lib/scan";
import { processScan, type ScanMetrics } from "@/lib/scan-pipeline";

const ANALYZE_EDGE = 360; // 테두리 찾기는 작은 크기에서
const FRAME_EDGE = 3000; // 나중에 모서리를 고칠 때 쓰는 원본 프레임

export type ScanPage = {
  id: string;
  frame: Blob; // 자르기 전 사진 (모서리 고치기용)
  frameWidth: number;
  frameHeight: number;
  quad: Quad; // frame 좌표
  detected: boolean; // 자동으로 찾았는지 (아니면 사진 전체)
  result: Blob; // 펴서 자른 사진 (이걸 올린다)
  preview: string; // result의 object URL
  metrics: ScanMetrics; // 펴기, 선명도 지표 (확인 화면에 보임)
};

function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("이 브라우저에서는 사진을 처리할 수 없습니다");
  return { c, ctx };
}

function toBlob(c: HTMLCanvasElement, quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("사진을 만들지 못했습니다"))),
      "image/jpeg",
      quality,
    ),
  );
}

// 카메라 프레임(또는 사진)에서 종이 테두리와 선명도를 잰다. 좌표는 원본(source) 기준
export function analyze(
  source: CanvasImageSource,
  width: number,
  height: number,
  work?: { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D },
): { quad: Quad | null; sharp: number } {
  const scale = Math.min(1, ANALYZE_EDGE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const target = work ?? canvas(w, h);
  if (target.c.width !== w || target.c.height !== h) {
    target.c.width = w;
    target.c.height = h;
  }
  target.ctx.drawImage(source, 0, 0, w, h);
  const img = target.ctx.getImageData(0, 0, w, h);
  const gray = toGray(img);
  const quad = detectQuad(gray, w, h);
  const box = quad
    ? {
        x0: Math.min(...quad.map((p) => p.x)),
        y0: Math.min(...quad.map((p) => p.y)),
        x1: Math.max(...quad.map((p) => p.x)),
        y1: Math.max(...quad.map((p) => p.y)),
      }
    : undefined;
  return {
    quad: quad ? scaleQuad(quad, width / w, height / h) : null,
    sharp: sharpness(gray, w, h, box),
  };
}

export function makeWorkCanvas() {
  return canvas(1, 1);
}

// 원근 보정과 휜 종이 펴기를 해서 JPEG로 (src/lib/scan-pipeline). 지표도 함께.
// quad: 자동으로 찾은 테두리(안쪽으로 조금 줄여 씀), exact: 강사가 맞춘 모서리(그대로 씀)
async function flatten(
  frameCanvas: HTMLCanvasElement,
  quad: Quad | null,
  exact?: Quad,
): Promise<{ blob: Blob; metrics: ScanMetrics }> {
  const ctx = frameCanvas.getContext("2d", { willReadFrequently: true })!;
  const src = ctx.getImageData(0, 0, frameCanvas.width, frameCanvas.height);
  const { image, metrics } = processScan(src, quad, undefined, exact);
  const out = canvas(image.width, image.height);
  const data = out.ctx.createImageData(image.width, image.height);
  data.data.set(image.data);
  out.ctx.putImageData(data, 0, 0);
  return { blob: await toBlob(out.c), metrics };
}

async function pageFromCanvas(
  frameCanvas: HTMLCanvasElement,
  quad: Quad | null,
): Promise<ScanPage> {
  const { blob, metrics } = await flatten(frameCanvas, quad);
  return {
    id: crypto.randomUUID(),
    frame: await toBlob(frameCanvas, 0.92),
    frameWidth: frameCanvas.width,
    frameHeight: frameCanvas.height,
    quad: quad
      ? insetQuad(quad)
      : fullQuad(frameCanvas.width, frameCanvas.height),
    detected: quad !== null,
    result: blob,
    preview: URL.createObjectURL(blob),
    metrics,
  };
}

function drawFrame(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, FRAME_EDGE / Math.max(width, height));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const frame = canvas(w, h);
  frame.ctx.drawImage(source, 0, 0, w, h);
  return { frame, scale };
}

// 카메라에서 찍은 한 장. quad는 비디오 좌표
export async function pageFromVideo(
  video: HTMLVideoElement,
  quad: Quad | null,
) {
  const { frame, scale } = drawFrame(
    video,
    video.videoWidth,
    video.videoHeight,
  );
  return pageFromCanvas(frame.c, quad ? scaleQuad(quad, scale) : null);
}

// 파일로 고른 사진: 테두리를 자동으로 찾아 펴고, 못 찾으면 전체를 쓴다
export async function pageFromFile(file: Blob): Promise<ScanPage> {
  const bitmap = await createImageBitmap(file);
  try {
    const { frame } = drawFrame(bitmap, bitmap.width, bitmap.height);
    const { quad } = analyze(frame.c, frame.c.width, frame.c.height);
    return await pageFromCanvas(frame.c, quad);
  } finally {
    bitmap.close();
  }
}

// 강사가 모서리를 고친 뒤 다시 편다
export async function rewarp(page: ScanPage, quad: Quad): Promise<ScanPage> {
  const bitmap = await createImageBitmap(page.frame);
  try {
    const frame = canvas(page.frameWidth, page.frameHeight);
    frame.ctx.drawImage(bitmap, 0, 0, page.frameWidth, page.frameHeight);
    const { blob, metrics } = await flatten(frame.c, null, quad);
    URL.revokeObjectURL(page.preview);
    return {
      ...page,
      quad,
      detected: true,
      result: blob,
      preview: URL.createObjectURL(blob),
      metrics,
    };
  } finally {
    bitmap.close();
  }
}

export function releasePages(pages: ScanPage[]) {
  for (const p of pages) URL.revokeObjectURL(p.preview);
}
