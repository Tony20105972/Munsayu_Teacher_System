import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/server/auth/session";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  if (params.code) {
    redirect(`/auth/callback?code=${encodeURIComponent(params.code)}`);
  }

  const staff = await getCurrentStaff();
  if (!staff) {
    redirect("/login");
  }

  redirect(staff.role === "teacher" ? "/t" : "/admin");
}
