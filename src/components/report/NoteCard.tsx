import styles from "./weekly-report.module.css";

const TONE_CLASS = {
  strength: styles.noteStrength,
  improve: styles.noteImprove,
} as const;

export function NoteCard({
  tone,
  label,
  text,
}: {
  tone: "strength" | "improve";
  label: string;
  text: string;
}) {
  return (
    <div className={`${styles.note} ${TONE_CLASS[tone]}`}>
      <span className={styles.noteIcon} aria-hidden="true" />
      <div>
        <div className={styles.noteLabel}>{label}</div>
        <div className={styles.noteText}>{text}</div>
      </div>
    </div>
  );
}
