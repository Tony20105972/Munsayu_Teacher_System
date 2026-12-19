import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { exportRoster } from "@/server/roster/actions";

// 서버 함수 최대 실행 시간 (초). 기본 300초면 멈춘 요청이 5분씩 자리를 잡는다. 이 앱의 요청은 1초 안팎이라 30초면 넉넉하다
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const classId = request.nextUrl.searchParams.get("classId") ?? undefined;
  const buffer = await exportRoster(scope, classId);

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent("명단.xlsx")}`,
    },
  });
}
