import { WeeklyReport } from "@/components/report/WeeklyReport";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { config } from "@/server/config";
import { getWeeklyPreview } from "@/server/report/weekly";

export default async function TeacherWeeklyPreviewPage({
  params,
}: {
  params: Promise<{ draftId: string }>;
}) {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  const { draftId } = await params;

  const { view, approved } = await getWeeklyPreview(scope, draftId);
  const bodySectionIds = config.reportSections.weekly
    .map((s) => s.id)
    .filter((id) => id !== "header" && id !== "footer");

  return (
    <WeeklyReport
      view={view}
      bodySectionIds={bodySectionIds}
      previewBanner={!approved}
    />
  );
}
