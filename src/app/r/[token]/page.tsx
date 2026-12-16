import type { Metadata } from "next";
import { WeeklyReport } from "@/components/report/WeeklyReport";
import { config } from "@/server/config";
import { getWeeklyByToken } from "@/server/report/weekly";
import styles from "./token-screen.module.css";

export const metadata: Metadata = {
  title: config.messageFormat.fixed.ogTitle,
  description: config.messageFormat.fixed.ogDescription,
  openGraph: {
    title: config.messageFormat.fixed.ogTitle,
    description: config.messageFormat.fixed.ogDescription,
  },
  robots: { index: false, follow: false },
};

export default async function ParentReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await getWeeklyByToken(token);

  if ("expired" in result) {
    return (
      <div className={styles.notice}>
        <p>{config.messageFormat.fixed.expired}</p>
      </div>
    );
  }
  if ("unavailable" in result) {
    return (
      <div className={styles.notice}>
        <p>{config.messageFormat.fixed.unavailable}</p>
      </div>
    );
  }

  const bodySectionIds = config.reportSections.weekly
    .map((s) => s.id)
    .filter((id) => id !== "header" && id !== "footer");

  return <WeeklyReport view={result} bodySectionIds={bodySectionIds} />;
}
