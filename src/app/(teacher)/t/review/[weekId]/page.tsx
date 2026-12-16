import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { config } from "@/server/config";
import { getFeedbackBoard } from "@/server/feedback/board";
import { listReportMedia } from "@/server/report/media-selection";
import { FeedbackReviewScreen } from "@/components/teacher/FeedbackReviewScreen";

export default async function TeacherReviewWeekPage({
  params,
  searchParams,
}: {
  params: Promise<{ weekId: string }>;
  searchParams: Promise<{ student?: string }>;
}) {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  const { weekId } = await params;
  const { student } = await searchParams;

  const boardWithoutSelection = await getFeedbackBoard(scope, weekId);
  const selectedStudentId =
    student ??
    boardWithoutSelection.students.find(
      (s) => s.status !== "approved" && s.status !== "absent",
    )?.id ??
    boardWithoutSelection.students[0]?.id;

  const board = selectedStudentId
    ? await getFeedbackBoard(scope, weekId, selectedStudentId)
    : boardWithoutSelection;

  const reportMedia = board.selected?.draft.id
    ? await listReportMedia(scope, board.selected.draft.id)
    : [];

  return (
    <FeedbackReviewScreen
      weekId={weekId}
      students={board.students}
      selected={board.selected}
      selectedStudentId={selectedStudentId ?? null}
      phraseBank={config.phraseBank}
      reportMedia={reportMedia}
    />
  );
}
