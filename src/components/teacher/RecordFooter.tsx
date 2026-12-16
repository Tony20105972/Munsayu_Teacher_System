"use client";

import { useRouter } from "next/navigation";
import { useSaveStatus } from "./SaveStatusProvider";
import styles from "./record-screen.module.css";

export function RecordFooter({ weekId }: { weekId: string }) {
  const { run } = useSaveStatus();
  const router = useRouter();

  function handleSaveDraft() {
    run(() => Promise.resolve());
  }

  function handleGoToFeedback() {
    run(() => Promise.resolve());
    router.push(`/t/review/${weekId}`);
  }

  return (
    <div className={styles.footer}>
      <button
        type="button"
        className={styles.footerBtn}
        onClick={handleSaveDraft}
      >
        임시 저장
      </button>
      <button
        type="button"
        className={styles.footerBtnPrimary}
        onClick={handleGoToFeedback}
      >
        저장하고 피드백 쓰기
      </button>
    </div>
  );
}
