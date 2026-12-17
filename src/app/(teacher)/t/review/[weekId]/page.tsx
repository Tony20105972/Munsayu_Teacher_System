import { headers } from "next/headers";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { config } from "@/server/config";
import { getFeedbackBoard } from "@/server/feedback/board";
import { listReportMedia } from "@/server/report/media-selection";
import { newRequestId, runWithTiming, time } from "@/server/perf/timing";
import { FeedbackReviewScreen } from "@/components/teacher/FeedbackReviewScreen";

export default async function TeacherReviewWeekPage({
  params,
  searchParams,
}: {
  params: Promise<{ weekId: string }>;
  searchParams: Promise<{ student?: string }>;
}) {
  const reqId = (await headers()).get("x-request-id") ?? newRequestId();
  const { weekId } = await params;
  const { student } = await searchParams;

  const { board, reportMedia, selectedStudentId } = await runWithTiming(
    reqId,
    "page:t/review/[weekId]",
    async () => {
      const staff = await time("db:requireStaff", () => requireStaff());
      const scope = await time("db:scopeFor", () => scopeFor(staff));

      const boardWithoutSelection = await time(
        "db:getFeedbackBoard(noSelection)",
        () => getFeedbackBoard(scope, weekId),
      );
      const selectedStudentId =
        student ??
        boardWithoutSelection.students.find(
          (s) => s.status !== "approved" && s.status !== "absent",
        )?.id ??
        boardWithoutSelection.students[0]?.id;

      const board = selectedStudentId
        ? await time("db:getFeedbackBoard(selected)", () =>
            getFeedbackBoard(scope, weekId, selectedStudentId),
          )
        : boardWithoutSelection;

      const reportMedia = board.selected?.draft.id
        ? await time("db:listReportMedia", () =>
            listReportMedia(scope, board.selected!.draft.id!),
          )
        : [];

      return { board, reportMedia, selectedStudentId };
    },
  );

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
