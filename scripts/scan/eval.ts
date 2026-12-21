// pnpm scan:eval                 가짜 원고지 장면들로 스캔 지표 표를 낸다 (휨, 기울임, 그림자)
// pnpm scan:eval -- a.jpg b.jpg  실제 사진으로 같은 표를 내고, 단계별 결과 그림을 artifacts/scan/에 쓴다
// 순서는 강사 휴대폰과 같다: 테두리 찾기(360px) → 원근 보정 → 휜 종이 펴기 → (서버) 문서 보정
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import sharp from "sharp";
import {
  grayOf,
  inkContrast,
  measureLines,
  sharpnessScore,
} from "@/lib/dewarp";
import { detectQuad, scaleQuad, toGray, type Rgba } from "@/lib/scan";
import { processScan } from "@/lib/scan-pipeline";
import {
  DESK_CORNERS,
  bendPage,
  manuscriptPage,
  placeOnDesk,
  structureMatch,
} from "@/lib/scan-synthetic";
import { enhanceDocument } from "@/server/media/process";

const OUT = "artifacts/scan";
const f1 = (v: number) => (Number.isFinite(v) ? v.toFixed(1) : "-");
const f2 = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : "-");

async function decode(file: string): Promise<Rgba> {
  const { data, info } = await sharp(file)
    .rotate()
    .resize({
      width: 3000,
      height: 3000,
      fit: "inside",
      withoutEnlargement: true,
    })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return {
    data: new Uint8ClampedArray(data),
    width: info.width,
    height: info.height,
  };
}

function toJpeg(img: Rgba) {
  return sharp(Buffer.from(img.data), {
    raw: { width: img.width, height: img.height, channels: 4 },
  })
    .removeAlpha()
    .jpeg({ quality: 90 })
    .toBuffer();
}

function findQuad(photo: Rgba) {
  const scale = Math.min(1, 360 / Math.max(photo.width, photo.height));
  const w = Math.round(photo.width * scale);
  const h = Math.round(photo.height * scale);
  const small = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i =
        (Math.floor(y / scale) * photo.width + Math.floor(x / scale)) * 4;
      small.set(photo.data.subarray(i, i + 4), (y * w + x) * 4);
    }
  }
  const q = detectQuad(toGray({ data: small, width: w, height: h }), w, h);
  return q ? scaleQuad(q, photo.width / w, photo.height / h) : null;
}

type Row = Record<string, string>;

async function run(name: string, photo: Rgba, truth?: Rgba): Promise<Row> {
  const quad = findQuad(photo);
  const { image, metrics: m } = processScan(photo, quad);
  const finalDoc = await enhanceDocument(await toJpeg(image), 2400);
  const finalGray = {
    data: (() => {
      const g = new Uint8Array(finalDoc.width * finalDoc.height);
      for (let i = 0; i < g.length; i++) {
        g[i] =
          (finalDoc.data[i * 3]! * 77 +
            finalDoc.data[i * 3 + 1]! * 150 +
            finalDoc.data[i * 3 + 2]! * 29) >>
          8;
      }
      return g;
    })(),
    width: finalDoc.width,
    height: finalDoc.height,
  };
  const safe = name.replace(/[^\w가-힣-]+/g, "_");
  writeFileSync(join(OUT, `${safe}-1-flat.jpg`), await toJpeg(image));
  writeFileSync(
    join(OUT, `${safe}-2-final.jpg`),
    await sharp(finalDoc.data, {
      raw: { width: finalDoc.width, height: finalDoc.height, channels: 3 },
    })
      .jpeg({ quality: 90 })
      .toBuffer(),
  );
  const row: Row = {
    장면: name,
    테두리: quad ? "찾음" : "못 찾음",
    "줄/칸": `${m.rows}/${m.cols}`,
    펴기: m.flattened ? "적용" : "안 함",
    "곧음 전→후": `${f1(m.cropped.straightness)}→${f1(m.flat.straightness)}`,
    "간격CV 전→후": `${f2(m.cropped.spacingCV)}→${f2(m.flat.spacingCV)}`,
    기울기: `${f1(m.flat.skewDeg)}°`,
    "선명도(펴기 뒤→최종)": `${Math.round(m.sharpness)}→${Math.round(sharpnessScore(finalGray))}`,
    "글자 대비(펴기 뒤→최종)": `${f2(m.contrast)}→${f2(inkContrast(finalGray))}`,
    처리ms: String(m.ms),
  };
  if (truth) row["원본 일치도"] = f2(structureMatch(truth, image));
  return row;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const files = process.argv.slice(2).filter((a) => a !== "--");
  const rows: Row[] = [];
  if (files.length === 0) {
    const flat = manuscriptPage();
    const scenes: [string, Rgba][] = [
      ["평평한 원고지", flat],
      ["가로 휨 약", bendPage(flat, 18)],
      ["가로 휨 강", bendPage(flat, 45)],
      ["가로+세로 휨", bendPage(flat, 35, 25)],
      [
        "책상 위 기울어진 휜 원고지",
        placeOnDesk(bendPage(flat, 35), DESK_CORNERS, 1280, 1240),
      ],
    ];
    for (const [name, photo] of scenes) rows.push(await run(name, photo, flat));
    const base = measureLines(grayOf(flat));
    console.log(
      `기준(평평한 원고지 원본): 줄 ${base.count}개, 곧음 ${f1(base.straightness)}, 간격CV ${f2(base.spacingCV)}`,
    );
  } else {
    for (const file of files)
      rows.push(await run(basename(file, extname(file)), await decode(file)));
  }
  console.table(rows);
  console.log(
    [
      "곧음: 줄이 곧은 직선에서 벗어난 정도(높이 1000px 기준 px). 1 아래면 곧다",
      "간격CV: 줄 간격이 들쭉날쭉한 정도. 0에 가까울수록 고르다",
      "선명도: 라플라시안 분산(긴 변 1000px). 클수록 글자 가장자리가 또렷하다",
      "글자 대비: 글자와 종이 밝기 차이(0~1). 클수록 읽기 쉽다",
      "원본 일치도: 가짜 장면에서만. 원래 원고지의 줄과 글씨 자리와 얼마나 겹치는지(1이 완전)",
      `결과 그림: ${OUT}/`,
    ].join("\n"),
  );
}

void main();
