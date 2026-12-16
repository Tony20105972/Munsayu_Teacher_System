import { describe, expect, it } from "vitest";
import { correctionStagesByStudent } from "./matrix";

describe("media: correctionStagesByStudent", () => {
  it("collects only correction-kind stages for each student", () => {
    const result = correctionStagesByStudent(
      [
        { studentId: "s1", kind: "correction", stage: "draft" },
        { studentId: "s1", kind: "correction", stage: "marked" },
        { studentId: "s1", kind: "worksheet", stage: null },
        { studentId: "s2", kind: "correction", stage: "final" },
        { studentId: null, kind: "board", stage: null },
      ],
      ["s1", "s2", "s3"],
    );

    expect(result.get("s1")).toEqual(["draft", "marked"]);
    expect(result.get("s2")).toEqual(["final"]);
    expect(result.get("s3")).toEqual([]);
  });

  it("ignores duplicate uploads of the same stage", () => {
    const result = correctionStagesByStudent(
      [
        { studentId: "s1", kind: "correction", stage: "draft" },
        { studentId: "s1", kind: "correction", stage: "draft" },
      ],
      ["s1"],
    );

    expect(result.get("s1")).toEqual(["draft"]);
  });
});
