"use client";

import styles from "./bulk.module.css";

// 목록 체크박스(name="ids")를 한꺼번에 고르는 칸과, 고른 것에 동작을 거는 버튼.
// 서버 동작은 같은 form 안의 ids를 받는다. 되돌릴 수 없는 동작은 confirmText로 한 번 더 묻는다.

function checkboxes(el: HTMLElement): HTMLInputElement[] {
  const form = el.closest("form");
  return form
    ? Array.from(
        form.querySelectorAll<HTMLInputElement>(
          'input[type="checkbox"][name="ids"]:not(:disabled)',
        ),
      )
    : [];
}

export function SelectAll({ label = "전체 선택" }: { label?: string }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      onChange={(e) => {
        for (const box of checkboxes(e.currentTarget)) {
          box.checked = e.currentTarget.checked;
        }
      }}
    />
  );
}

export function BulkSubmit({
  action,
  children,
  confirmText,
  danger = false,
}: {
  action: (formData: FormData) => Promise<void>;
  children: React.ReactNode;
  // {n}은 고른 개수로 바뀐다
  confirmText?: string;
  danger?: boolean;
}) {
  return (
    <button
      type="submit"
      formAction={action}
      className={danger ? styles.danger : styles.plain}
      onClick={(e) => {
        const n = checkboxes(e.currentTarget).filter((b) => b.checked).length;
        if (n === 0) {
          e.preventDefault();
          window.alert("먼저 목록에서 고르세요.");
          return;
        }
        if (
          confirmText &&
          !window.confirm(confirmText.replace("{n}", String(n)))
        ) {
          e.preventDefault();
        }
      }}
    >
      {children}
    </button>
  );
}

export function BulkBar({ children }: { children: React.ReactNode }) {
  return <div className={styles.bar}>{children}</div>;
}
