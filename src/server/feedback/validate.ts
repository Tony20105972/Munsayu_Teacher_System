import { config } from "@/server/config";

export type FeedbackField = "strength" | "improve" | "comment";

export type Issue = {
  code: "empty" | "too_long" | "banned_phrase" | "bad_placeholder";
  field: FeedbackField;
  detail: string;
};

export type FeedbackInput = {
  strength: string;
  improve: string;
  comment: string;
};

const LIMIT_BY_FIELD: Record<FeedbackField, number> = {
  strength: config.messageFormat.limits.strength,
  improve: config.messageFormat.limits.improve,
  comment: config.messageFormat.limits.comment,
};

const BANNED_GROUPS = [
  "middleDot",
  "translationese",
  "comparison",
  "guarantee",
  "internalTerms",
] as const;

// 숫자, 이름 검사는 하지 않는다 (강사가 직접 쓰는 문장이라서)
export function validateFeedback(
  text: string,
  ctx: { field: FeedbackField },
): { ok: boolean; issues: Issue[] } {
  const { field } = ctx;
  const issues: Issue[] = [];

  if (text.trim() === "") {
    issues.push({ code: "empty", field, detail: "빈 칸" });
    return { ok: false, issues };
  }

  const limit = LIMIT_BY_FIELD[field];
  if (text.length > limit) {
    issues.push({
      code: "too_long",
      field,
      detail: `${text.length}자 (${limit}자 넘음)`,
    });
  }

  for (const group of BANNED_GROUPS) {
    for (const phrase of config.bannedPhrases[group]) {
      if (text.includes(phrase)) {
        issues.push({ code: "banned_phrase", field, detail: phrase });
      }
    }
  }

  for (const match of text.matchAll(/\{[^{}]*\}/g)) {
    if (match[0] !== "{호칭}") {
      issues.push({ code: "bad_placeholder", field, detail: match[0] });
    }
  }

  return { ok: issues.length === 0, issues };
}

export function validateFeedbackDraft(input: FeedbackInput): {
  ok: boolean;
  issues: Issue[];
} {
  const issues = (["strength", "improve", "comment"] as const).flatMap(
    (field) => validateFeedback(input[field], { field }).issues,
  );
  return { ok: issues.length === 0, issues };
}
