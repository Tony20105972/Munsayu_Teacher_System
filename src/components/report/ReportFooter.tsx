import type { WeeklyReportView } from "@/lib/report-types";
import styles from "./weekly-report.module.css";

export function ReportFooter({
  footer,
}: {
  footer: WeeklyReportView["footer"];
}) {
  return (
    <footer className={styles.ft}>
      <b className={styles.ftBrand}>문해와 사유</b>
      <br />
      {footer.phone ? (
        <>
          문의 {footer.phone}
          <br />
        </>
      ) : null}
      {footer.expiryText}
    </footer>
  );
}
