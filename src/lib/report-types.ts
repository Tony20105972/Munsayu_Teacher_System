export type WritingStage = "draft" | "marked" | "final";

export type WeeklyReportView = {
  header: {
    studentName: string;
    branchName: string;
    className: string;
    dateLabel: string;
  };
  kpis: {
    vocab: { value: string; note: string | null };
    homework: { value: string; note: string | null };
  };
  lesson: { topic: string; note: string } | null;
  notes: { strength: string; improve: string };
  comment: { teacherName: string; paragraphs: string[] };
  writing: {
    title: string;
    defaultTab: WritingStage;
    stages: Partial<
      Record<WritingStage, { url: string; width: number; height: number }>
    >;
    correctionNotes: string[];
  }[];
  gallery: {
    kind: "worksheet" | "board" | "other";
    url: string;
    thumbUrl: string;
    caption: string | null;
  }[];
  homeQuestion: { text: string; guide: string } | null;
  footer: { phone: string | null; expiryText: string };
};
