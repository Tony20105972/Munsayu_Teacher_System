import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NoClassNotice } from "@/components/teacher/NoClassNotice";
import { classDatesAround, toDateOnly, todayInSeoul } from "@/lib/date";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { ensureWeek } from "@/server/lessons/queries";
import { listClasses } from "@/server/roster/queries";
import { newRequestId, runWithTiming, time } from "@/server/perf/timing";

export default async function TeacherReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const reqId = (await headers()).get("x-request-id") ?? newRequestId();
  const { date } = await searchParams;

  const weekId = await runWithTiming(
    reqId,
    "page:t/review(redirect)",
    async () => {
      const staff = await time("db:requireStaff", () => requireStaff());
      const scope = await time("db:scopeFor", () => scopeFor(staff));
      const classRows = await time("db:listClasses", () => listClasses(scope));
      const cookieStore = await cookies();
      const cookieClassId = cookieStore.get("cosmo_class")?.value;
      const currentClass =
        classRows.find((c) => c.id === cookieClassId) ?? classRows[0];
      if (!currentClass) {
        return null;
      }

      const targetDate =
        date ??
        toDateOnly(
          classDatesAround(currentClass.weekday, todayInSeoul(), 0, 0)[0]!,
        );
      return time("db:ensureWeek", () =>
        ensureWeek(scope, currentClass.id, targetDate),
      );
    },
  );
  if (!weekId) {
    return <NoClassNotice title="주간 피드백" />;
  }
  redirect(`/t/review/${weekId}`);
}
