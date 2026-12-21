import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NoClassNotice } from "@/components/teacher/NoClassNotice";
import { classDatesAround, toDateOnly, todayInSeoul } from "@/lib/date";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { ensureWeek } from "@/server/lessons/queries";
import { listClasses } from "@/server/roster/queries";

export default async function TeacherSendPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  const { date } = await searchParams;

  const classRows = await listClasses(scope);
  const cookieStore = await cookies();
  const cookieClassId = cookieStore.get("cosmo_class")?.value;
  const currentClass =
    classRows.find((c) => c.id === cookieClassId) ?? classRows[0];
  if (!currentClass) {
    return <NoClassNotice title="내보내기와 발송" />;
  }

  const targetDate =
    date ??
    toDateOnly(
      classDatesAround(currentClass.weekday, todayInSeoul(), 0, 0)[0]!,
    );
  const weekId = await ensureWeek(scope, currentClass.id, targetDate);
  redirect(`/t/send/${weekId}`);
}
