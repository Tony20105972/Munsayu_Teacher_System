// Phase 9에서 draft_* (AI 초안) 열이 생기면 final || draft로 바뀐다. Phase 4는 final_*뿐
export type EffectiveSource = {
  finalStrength: string;
  finalImprove: string;
  finalComment: string;
};

export type EffectiveText = {
  strength: string;
  improve: string;
  comment: string;
};

export function effectiveText(draft: EffectiveSource): EffectiveText {
  return {
    strength: draft.finalStrength,
    improve: draft.finalImprove,
    comment: draft.finalComment,
  };
}
