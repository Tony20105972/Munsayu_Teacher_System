#!/usr/bin/env node
// node fixtures/qa/generate.mjs — QA-S01(새 학기 시작), QA-D01(번호 모양),
// QA-S02(한 주 리포트) e2e에 쓰는 가짜 명단 파일과 사진을 fixtures/qa/*에 다시 만든다.
// 실제 이름, 번호, 사진을 쓰지 않는다 (가짜 이름과 010-0000-00xx, 생성한 단색 이미지).
import path from "node:path";
import ExcelJS from "exceljs";
import sharp from "sharp";

const DIR = path.join(process.cwd(), "fixtures", "qa");

async function writeRoster(fileName, { header, rows }) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("명단");
  ws.addRow(header);
  for (const row of rows) ws.addRow(row);
  await wb.xlsx.writeFile(path.join(DIR, fileName));
  console.log(`생성: fixtures/qa/${fileName}`);
}

async function main() {
  // 기본 모양: 강사가 올려 반을 만드는 happy path (QA-A03)
  await writeRoster("roster-basic.sample.xlsx", {
    header: ["이름", "학년", "보호자 전화"],
    rows: [
      ["점검학생01", "중1", "010-0000-0001"],
      ["점검학생02", "중1", "010-0000-0002"],
      ["점검학생03", "중2", "010-0000-0003"],
    ],
  });

  // 번호가 숫자 칸에 들어 있어 앞자리 0이 빠진 모양 (QA-D01)
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("명단");
  ws.addRow(["이름", "학년", "보호자 전화"]);
  const numericRows = [
    ["점검학생04", "중1", 10000000041],
    ["점검학생05", "중1", 10000000042],
  ];
  for (const [name, grade, phone] of numericRows) {
    const row = ws.addRow([name, grade, phone]);
    row.getCell(3).numFmt = "0";
  }
  await wb.xlsx.writeFile(path.join(DIR, "roster-numeric-phone.sample.xlsx"));
  console.log("생성: fixtures/qa/roster-numeric-phone.sample.xlsx");

  // 82-10 국가 코드 모양 (QA-D01, QA-S01)
  await writeRoster("roster-intl-phone.sample.xlsx", {
    header: ["이름", "학년", "보호자 전화"],
    rows: [
      ["점검학생06", "중2", "82-10-0000-0063"],
      ["점검학생07", "중2", "82-10-0000-0074"],
    ],
  });

  // 제목 행 + 머리글 행(머리글 2행) 위에서, 보호자 번호 열이 가려진 모양
  // (QA-D01, QA-D02, QA-S01). 가려진 칸은 번호로 읽지 않고 안내만 준다.
  const wbMasked = new ExcelJS.Workbook();
  const wsMasked = wbMasked.addWorksheet("명단");
  wsMasked.addRow(["2026년 2학기 명단"]);
  wsMasked.addRow(["이름", "보호자 HP"]);
  wsMasked.addRow(["점검학생08", "010-****-0085"]);
  wsMasked.addRow(["점검학생09", "010-****-0096"]);
  await wbMasked.xlsx.writeFile(
    path.join(DIR, "roster-masked-2row-header.sample.xlsx"),
  );
  console.log("생성: fixtures/qa/roster-masked-2row-header.sample.xlsx");

  // 첨삭본, 판서 사진 자리에 쓰는 가짜 사진(단색) (QA-S02)
  for (const [name, color] of [
    ["photo-correction.sample.jpg", { r: 235, g: 225, b: 200 }],
    ["photo-board.sample.jpg", { r: 210, g: 220, b: 235 }],
  ]) {
    await sharp({
      create: { width: 800, height: 600, channels: 3, background: color },
    })
      .jpeg()
      .toFile(path.join(DIR, name));
    console.log(`생성: fixtures/qa/${name}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
