const CORRECTION_STAGES = ["draft", "marked", "final"] as const;
export type CorrectionStage = (typeof CORRECTION_STAGES)[number];

type CorrectionAsset = {
  studentId: string | null;
  kind: string;
  stage: string | null;
};

// 학생별 첨삭본 현황: 그 주 첨삭본(kind=correction)에서 올라온 단계만 모은다
export function correctionStagesByStudent(
  assets: CorrectionAsset[],
  studentIds: string[],
): Map<string, CorrectionStage[]> {
  const result = new Map<string, CorrectionStage[]>();
  for (const studentId of studentIds) {
    const stages = CORRECTION_STAGES.filter((stage) =>
      assets.some(
        (asset) =>
          asset.kind === "correction" &&
          asset.studentId === studentId &&
          asset.stage === stage,
      ),
    );
    result.set(studentId, stages);
  }
  return result;
}
