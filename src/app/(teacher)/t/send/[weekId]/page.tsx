import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { EXCLUDE_REASON_LABEL, getSendBoard } from "@/server/export/rows";
import { listRecipients, listWeekHandoffs } from "@/server/export/handoff";
import { SendScreen } from "@/components/teacher/SendScreen";

export default async function TeacherSendWeekPage({
  params,
}: {
  params: Promise<{ weekId: string }>;
}) {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  const { weekId } = await params;

  const board = await getSendBoard(scope, weekId);
  const [recipients, handoffs] = await Promise.all([
    listRecipients(scope, weekId),
    listWeekHandoffs(scope, weekId),
  ]);

  return (
    <SendScreen
      weekId={weekId}
      recipients={recipients}
      handoffs={handoffs}
      eligible={board.eligible}
      excluded={board.excluded.map((e) => ({
        ...e,
        reasonLabel: EXCLUDE_REASON_LABEL[e.reason],
      }))}
      duplicateWarning={board.duplicateWarning}
      batch={board.batch}
      linkExpiry={board.linkExpiry}
      history={board.history.filter((h) => h.rowCount !== null)}
    />
  );
}
