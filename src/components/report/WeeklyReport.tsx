import type { WeeklyReportView } from "@/lib/report-types";
import { Gallery } from "./Gallery";
import { HomeQuestionCard } from "./HomeQuestionCard";
import { KpiTiles } from "./KpiTiles";
import { Lightbox } from "./Lightbox";
import { LessonTopic } from "./LessonTopic";
import { NoteCard } from "./NoteCard";
import { ReportFooter } from "./ReportFooter";
import { ReportHeader } from "./ReportHeader";
import { TeacherComment } from "./TeacherComment";
import { WritingSection } from "./WritingSection";
import styles from "./weekly-report.module.css";

function renderSection(id: string, view: WeeklyReportView) {
  switch (id) {
    case "kpis":
      return <KpiTiles key={id} kpis={view.kpis} />;
    case "lesson":
      return view.lesson ? <LessonTopic key={id} lesson={view.lesson} /> : null;
    case "notes":
      return (
        <section key={id} className={styles.sec}>
          <h2 className={styles.h}>이번 주 모습</h2>
          <NoteCard tone="strength" label="강점" text={view.notes.strength} />
          <NoteCard tone="improve" label="보완점" text={view.notes.improve} />
        </section>
      );
    case "comment":
      return <TeacherComment key={id} comment={view.comment} />;
    case "writing":
      return view.writing.length ? (
        <WritingSection key={id} writing={view.writing} />
      ) : null;
    case "gallery":
      return view.gallery.length ? (
        <Gallery key={id} gallery={view.gallery} />
      ) : null;
    case "homeQuestion":
      return view.homeQuestion ? (
        <HomeQuestionCard key={id} homeQuestion={view.homeQuestion} />
      ) : null;
    default:
      return null;
  }
}

// bodySectionIds는 config.reportSections.weekly에서 header, footer를 뺀 순서 (호출하는 페이지가 넘김).
// 숨김은 값이 비어 있으면(null, 빈 배열) 자동으로 된다
export function WeeklyReport({
  view,
  bodySectionIds,
  previewBanner = false,
}: {
  view: WeeklyReportView;
  bodySectionIds: string[];
  previewBanner?: boolean;
}) {
  return (
    <div className={styles.shell}>
      <div className={styles.page}>
        {previewBanner ? (
          <div className={styles.previewBand}>미리보기 (승인 전)</div>
        ) : null}
        <ReportHeader header={view.header} />
        <div className={styles.body}>
          {bodySectionIds.map((id) => renderSection(id, view))}
        </div>
        <ReportFooter footer={view.footer} />
      </div>
      <Lightbox />
    </div>
  );
}
