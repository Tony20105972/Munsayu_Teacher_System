import { describe, expect, it } from "vitest";
import { config } from "@/server/config";
import type { Scope } from "@/server/auth/types";
import { classifyRows, detectColumns, extractRows } from "./roster";
import type { ExtractedRow, StudentExisting } from "./roster";
import type { SheetGrid } from "./parse";

const cfg = config.rosterImport;

function grid(name: string, rows: string[][]): SheetGrid {
  return { name, rows };
}

describe("detectColumns", () => {
  it("머리글 키워드로 이름/전화 열을 바로 찾는다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["이름", "전화번호"],
          ["김철수", "010-0000-0011"],
          ["박영희", "010-0000-0022"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("auto");
    expect(result!.headerRowIndex).toBe(0);
    expect(result!.nameColumn).toBe(0);
    expect(result!.phoneColumn).toBe(1);
  });

  it("위에 제목 행이 있어도 헤더 행을 찾는다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["2026년 2학기 명단"],
          ["이름", "보호자 전화번호"],
          ["김철수", "010-0000-0011"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("auto");
    expect(result!.headerRowIndex).toBe(1);
    expect(result!.nameColumn).toBe(0);
    expect(result!.phoneColumn).toBe(1);
  });

  it("'학생 HP'처럼 전화 느낌 단어가 섞인 열은 이름 열로 안 본다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["이름", "학생 HP", "보호자 번호"],
          ["김철수", "010-0000-0098", "010-0000-0011"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("auto");
    expect(result!.nameColumn).toBe(0);
    expect(result!.phoneColumn).toBe(2); // 보호자 우선
  });

  it("헤더에 이름 열이 없으면 한글 2~4자 비율로 찾는다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["김철수", "010-0000-0011"],
          ["박영희", "010-0000-0022"],
          ["이도현", "010-0000-0033"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("auto");
    expect(result!.headerRowIndex).toBe(-1);
    expect(result!.nameColumn).toBe(0);
    expect(result!.phoneColumn).toBe(1);
  });

  it("이름 열을 전혀 못 찾는 시트는 건너뛴다(skip)", () => {
    const [result] = detectColumns(
      [grid("메모", [["메모1"], ["메모2"], ["123"]])],
      cfg,
    );
    expect(result!.status).toBe("skip");
    expect(result!.nameColumn).toBeNull();
  });

  it("이름 열 후보가 둘 이상이면 모호(ambiguous)로 사람에게 묻는다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["학생", "성명", "전화번호"],
          ["김철수", "김철수", "010-0000-0011"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("ambiguous");
    expect(result!.nameCandidates.sort()).toEqual([0, 1]);
    expect(result!.columnPreview.map((c) => c.index).sort()).toContain(0);
  });

  it("전화 열이 둘인데 보호자 우선 열이 있으면 자동으로 고른다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["이름", "학생 연락처", "보호자 연락처"],
          ["김철수", "010-0000-0098", "010-0000-0011"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("auto");
    expect(result!.phoneColumn).toBe(2);
  });

  it("전화 열이 둘인데 우선순위로 못 가르면 모호 처리한다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["이름", "연락처1", "연락처2"],
          ["김철수", "010-0000-0098", "010-0000-0011"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("ambiguous");
    expect(result!.phoneCandidates.sort()).toEqual([1, 2]);
  });

  it("전화 열이 전혀 없어도 모호가 아니라 '전화 없음'으로 본다", () => {
    const [result] = detectColumns(
      [grid("Sheet1", [["이름"], ["김철수"], ["박영희"]])],
      cfg,
    );
    expect(result!.status).toBe("auto");
    expect(result!.phoneColumn).toBeNull();
  });

  it("열 이름 없이 모양(한글 2~4자, extractMobile 성공)만으로도 찾는다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["김철수", "010 0000 0091"],
          ["박영희", "+82 10-0000-0092"],
          ["이도현", "010.0000.0093"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("auto");
    expect(result!.nameColumn).toBe(0);
    expect(result!.phoneColumn).toBe(1);
  });

  it("빈칸이 60%여도 extractMobile 성공 비율이 기준(0.5)을 넘으면 전화 열로 본다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["이름", "전화번호"],
          ["김철수", "010-0000-0011"],
          ["박영희", ""],
          ["이도현", ""],
          ["최민수", "010-0000-0022"],
          ["정하늘", ""],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("auto");
    expect(result!.phoneColumn).toBe(1);
  });

  it("보호자 HP 열이 가려진 값뿐이면 모든 열을 고를 수 있게 하고 가림 안내를 담는다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["이름", "보호자 HP"],
          ["김철수", "010-****-0011"],
          ["박영희", "010-****-0022"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("ambiguous");
    expect(result!.phoneColumn).toBeNull();
    expect(result!.phoneCandidates).toEqual([0, 1]); // 자동 후보가 없어 모든 열
    expect(result!.phoneDiagnostic).toEqual({
      masked: true,
      message:
        "이 파일은 전화번호가 가려져 있습니다. 클래스데이에서 번호 전체가 보이게 내려받아 주세요.",
    });
  });

  it("전화 느낌 열(HP)이 있는데 못 읽으면(가림 아님) 이유를 '열 이름: 값 N개 중 M개'로 알려준다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["이름", "보호자 HP"],
          ["김철수", "알 수 없음"],
          ["박영희", "알 수 없음"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("ambiguous");
    expect(result!.phoneColumn).toBeNull();
    expect(result!.phoneCandidates).toEqual([0, 1]);
    expect(result!.phoneDiagnostic).toEqual({
      masked: false,
      message: "보호자 HP 열: 값 2개 중 휴대전화로 읽힌 것 0개",
    });
  });

  it("전화 느낌이 전혀 없는 파일은 자동 후보가 없어도 모든 열 선택을 강제하지 않는다", () => {
    const [result] = detectColumns(
      [
        grid("Sheet1", [
          ["이름", "학교"],
          ["김철수", "대치초"],
          ["박영희", "분당초"],
        ]),
      ],
      cfg,
    );
    expect(result!.status).toBe("auto");
    expect(result!.phoneColumn).toBeNull();
    expect(result!.phoneCandidates).toEqual([]);
    expect(result!.phoneDiagnostic).toBeNull();
  });
});

describe("extractRows", () => {
  it("이름과 전화를 뽑고, 전화가 010 형식이 아니면 null로 둔다", () => {
    const grids = [
      grid("Sheet1", [
        ["이름", "전화번호"],
        ["김철수", "010-0000-0011"],
        ["박영희", "012-0000-0022"],
        ["", "010-0000-0033"],
      ]),
    ];
    const detections = detectColumns(grids, cfg);
    const rows = extractRows(grids, detections);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      name: "김철수",
      guardianPhone: "01000000011",
    });
    expect(rows[1]).toMatchObject({ name: "박영희", guardianPhone: null });
  });

  it("전화번호 형식이 달라도(공백/점/국가코드/숫자저장/여러개) 모두 읽는다", () => {
    const grids = [
      grid("Sheet1", [
        ["이름", "전화번호"],
        ["공백형", "010 0000 0091"],
        ["점형", "010.0000.0091"],
        ["국가코드형", "+82 10-0000-0091"],
        ["숫자저장형", "1000000091"],
        ["여러개형", "010-0000-0091 / 010-0000-0099"],
      ]),
    ];
    const detections = detectColumns(grids, cfg);
    const rows = extractRows(grids, detections);
    expect(rows.map((r) => r.guardianPhone)).toEqual([
      "01000000091",
      "01000000091",
      "01000000091",
      "01000000091",
      "01000000091",
    ]);
  });

  it("skip된 시트는 결과에서 빠진다", () => {
    const grids = [
      grid("메모", [["메모 내용"], ["버릴 시트 메모"]]),
      grid("명단", [
        ["이름", "전화번호"],
        ["김철수", "010-0000-0011"],
      ]),
    ];
    const detections = detectColumns(grids, cfg);
    const rows = extractRows(grids, detections);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.sheetName).toBe("명단");
  });
});

describe("classifyRows", () => {
  function row(overrides: Partial<ExtractedRow>): ExtractedRow {
    return {
      sheetName: "Sheet1",
      name: "",
      guardianPhoneRaw: "",
      guardianPhone: null,
      ...overrides,
    };
  }

  const branchScope: Scope = {
    kind: "branch",
    staffId: "staff-1",
    branchId: "branch-1",
  };

  it("강사가 담당 반이 아닌 반 소속 기존 학생과 매칭되면 blocked로 가린다", () => {
    const existing: StudentExisting[] = [
      {
        id: "student-1",
        name: "김철수",
        guardianPhone: "01000000011",
        classId: "other-class",
      },
    ];
    const teacherScope: Scope = {
      kind: "teacher",
      staffId: "staff-1",
      branchId: "branch-1",
      classIds: ["my-class"],
    };
    const [result] = classifyRows(
      existing,
      [row({ name: "김철수", guardianPhone: "01000000011" })],
      "my-class",
      teacherScope,
    );
    expect(result).toEqual({
      kind: "blocked",
      row: row({ name: "김철수", guardianPhone: "01000000011" }),
    });
  });

  it("강사가 담당하는 다른 반 소속 기존 학생과 매칭되면 그대로 add로 본다", () => {
    const existing: StudentExisting[] = [
      {
        id: "student-1",
        name: "김철수",
        guardianPhone: "01000000011",
        classId: "my-other-class",
      },
    ];
    const teacherScope: Scope = {
      kind: "teacher",
      staffId: "staff-1",
      branchId: "branch-1",
      classIds: ["my-class", "my-other-class"],
    };
    const [result] = classifyRows(
      existing,
      [row({ name: "김철수", guardianPhone: "01000000011" })],
      "my-class",
      teacherScope,
    );
    expect(result).toEqual({
      kind: "add",
      row: row({ name: "김철수", guardianPhone: "01000000011" }),
      existingStudentId: "student-1",
    });
  });

  it("지점/본사 scope는 다른 반 소속이어도 blocked로 가리지 않는다", () => {
    const existing: StudentExisting[] = [
      {
        id: "student-1",
        name: "김철수",
        guardianPhone: "01000000011",
        classId: "other-class",
      },
    ];
    const [result] = classifyRows(
      existing,
      [row({ name: "김철수", guardianPhone: "01000000011" })],
      "my-class",
      branchScope,
    );
    expect(result).toEqual({
      kind: "add",
      row: row({ name: "김철수", guardianPhone: "01000000011" }),
      existingStudentId: "student-1",
    });
  });
});
