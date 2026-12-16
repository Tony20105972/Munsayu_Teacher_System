export type FeedbackField = "strength" | "improve" | "comment";

export type FeedbackInput = {
  strength: string;
  improve: string;
  comment: string;
};

export type Issue = {
  code: "empty" | "too_long" | "banned_phrase" | "bad_placeholder";
  field: FeedbackField;
  detail: string;
};

export type FeedbackStatus =
  "not_started" | "absent" | "draft" | "needs_fix" | "approved";

export type FeedbackStudentSummary = {
  id: string;
  name: string;
  givenName: string;
  status: FeedbackStatus;
};

export type SelectedFeedback = {
  student: { id: string; name: string; givenName: string };
  source: {
    attendance: "present" | "late" | "absent" | null;
    memo: string;
    vocab: { score: number; maxScore: number; percent: number } | null;
    homework: { done: number; total: number };
  };
  draft: {
    id: string | null;
    status: FeedbackStatus;
    strength: string;
    improve: string;
    comment: string;
  };
  issues: Issue[];
  honorificPreview: { strength: string; improve: string; comment: string };
  message: { text: string; bytes: number; overLimit: boolean };
};
