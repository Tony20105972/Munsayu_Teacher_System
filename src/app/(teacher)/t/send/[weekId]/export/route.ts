import { NextResponse } from "next/server";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { weekLabel } from "@/lib/date";
import { config } from "@/server/config";
import { exportWeekly } from "@/server/export/rows";
import { writeClassdayXlsx } from "@/server/export/xlsx";

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ weekId: string }> },
) {
  const { weekId } = await params;
  const staff = await requireStaff();
  const scope = await scopeFor(staff);

  const { className, weekDate, rows } = await exportWeekly(scope, weekId);

  const buffer = await writeClassdayXlsx(
    config.classdayExport,
    "weekly",
    rows.map((row) => ({
      name: row.recipientName,
      phone: row.phone,
      variables: row.variables,
    })),
  );

  const filename = `클래스데이_주간리포트_${className}_${weekLabel(parseDateOnly(weekDate))}.xlsx`;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
}
