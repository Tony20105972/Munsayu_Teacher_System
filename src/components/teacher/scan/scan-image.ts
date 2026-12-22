// 스캔 화면에서 쓰는 브라우저 쪽 도우미: 캔버스로 프레임을 읽고, src/lib/scan의 순수 함수로 찾고 편다
import {
  insetQuad,
  fullQuad,
  scaleQuad,
  sharpness,
  type Quad,
} from "@/lib/scan";
import { shrink, type PagePick } from "@/lib/scan-content";
import { readPages } from "@/lib/scan-form";
import {
  processForm,
  processScan,
  type ScanMetrics,
} from "@/lib/scan-pipeline";

const ANALYZE_EDGE = 1200; // 원고지 칸이 보이는 크기
const SHARP_EDGE = 640; // 선명도는 이 크기에서 잰다 (ScanCamera의 기준값)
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

// 카메라 프레임(또는 사진)에서 읽을 쪽과 선명도를 잰다. 좌표는 원본(source) 기준
export function analyze(
  source: CanvasImageSource,
  width: number,
  height: number,
  work?: { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D },
): PagePick & { sharp: number } {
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
  const pick = readPages(img);
  const small = shrink(img, SHARP_EDGE);
  const points = pick.quads
    .flat()
    .map((p) => ({ x: p.x * small.scale, y: p.y * small.scale }));
  const box = points.length
    ? {
        x0: Math.min(...points.map((p) => p.x)),
        y0: Math.min(...points.map((p) => p.y)),
        x1: Math.max(...points.map((p) => p.x)),
        y1: Math.max(...points.map((p) => p.y)),
      }
    : undefined;
  return {
    kind: pick.kind,
    quads: pick.quads.map((q) => scaleQuad(q, width / w, height / h)),
    sharp: sharpness(small.gray, small.width, small.height, box),
  };
}

export function makeWorkCanvas() {
  return canvas(1, 1);
}

function frameData(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  return ctx.getImageData(0, 0, c.width, c.height);
}

async function encode({
  image,
  metrics,
}: ReturnType<typeof processScan>): Promise<{
  blob: Blob;
  metrics: ScanMetrics;
}> {
  const out = canvas(image.width, image.height);
  const data = out.ctx.createImageData(image.width, image.height);
  data.data.set(image.data);
  out.ctx.putImageData(data, 0, 0);
  return { blob: await toBlob(out.c), metrics };
}

// 사진 한 장에서 쪽마다 한 장씩 만든다 (펼친 책이면 두 장). 못 찾으면 사진 전체.
// 화면에서 본 것보다 큰 원본 프레임에서 다시 읽는다
async function pagesFromCanvas(
  frameCanvas: HTMLCanvasElement,
): Promise<ScanPage[]> {
  const frame = await toBlob(frameCanvas, 0.92);
  const src = frameData(frameCanvas);
  const pick = readPages(src);
  const quads = pick.quads.length ? pick.quads : [null];
  const pages: ScanPage[] = [];
  for (const [i, quad] of quads.entries()) {
    const form = pick.forms[i];
    // 종이 테두리는 안쪽으로 조금 줄이고, 글 영역은 여백이 있어 그대로 쓴다
    const used = !quad
      ? fullQuad(frameCanvas.width, frameCanvas.height)
      : pick.kind === "paper"
        ? insetQuad(quad)
        : quad;
    const { blob, metrics } = await encode(
      form ? processForm(src, form) : processScan(src, null, undefined, used),
    );
    pages.push({
      id: crypto.randomUUID(),
      frame,
      frameWidth: frameCanvas.width,
      frameHeight: frameCanvas.height,
      quad: used,
      detected: quad !== null,
      result: blob,
      preview: URL.createObjectURL(blob),
      metrics,
    });
  }
  return pages;
}

function drawFrame(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, FRAME_EDGE / Math.max(width, height));
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const frame = canvas(w, h);
  frame.ctx.drawImage(source, 0, 0, w, h);
  return frame;
}

// 카메라에서 찍기
export async function pagesFromVideo(video: HTMLVideoElement) {
  const frame = drawFrame(video, video.videoWidth, video.videoHeight);
  return pagesFromCanvas(frame.c);
}

// 파일로 고른 사진: 읽을 쪽을 자동으로 찾아 편다
export async function pagesFromFile(file: Blob): Promise<ScanPage[]> {
  const bitmap = await createImageBitmap(file);
  try {
    const frame = drawFrame(bitmap, bitmap.width, bitmap.height);
    return await pagesFromCanvas(frame.c);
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
    const { blob, metrics } = await encode(
      processScan(frameData(frame.c), null, undefined, quad),
    );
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
