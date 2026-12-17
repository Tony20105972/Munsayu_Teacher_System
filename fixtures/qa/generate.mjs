#!/usr/bin/env node
// node fixtures/qa/generate.mjs — QA-A03(명단 올리기), QA-D01(번호 모양) e2e에 쓰는
// 가짜 명단 파일을 fixtures/qa/*.xlsx에 다시 만든다. 실제 이름, 번호를 쓰지 않는다
// (가짜 이름과 010-0000-00xx).
import path from "node:path";
import ExcelJS from "exceljs";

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
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
