import { GENERIC_MESSAGE, requestMagicLink } from "@/server/auth/login";
import styles from "./login.module.css";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string }>;
}) {
  const params = await searchParams;
  const isInactive = params.error === "inactive";
  const isBadLink = params.error === "link";
  const isSent = params.sent === "1";

  return (
    <main className={styles.wrap}>
      <div className={styles.card}>
        <p className={styles.brand}>COSMO</p>
        <h1 className={styles.title}>강사 로그인</h1>

        {isInactive && (
          <p className={styles.errorNotice} role="alert">
            로그인할 수 없는 계정입니다. 관리자에게 문의해 주세요.
          </p>
        )}
        {isBadLink && (
          <p className={styles.errorNotice} role="alert">
            로그인 링크를 확인하지 못했습니다. 링크가 만료됐거나, 이미 썼거나,
            링크를 요청한 브라우저가 아닌 곳에서 열었을 수 있습니다. 이 화면에서
            링크를 다시 받아, 이 브라우저에서 열어 주세요.
          </p>
        )}
        {isSent && (
          <p className={styles.sentNotice} aria-live="polite">
            {GENERIC_MESSAGE}
          </p>
        )}

        <form action={requestMagicLink} className={styles.form}>
          <label htmlFor="email" className={styles.label}>
            이메일
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className={styles.input}
          />
          <button type="submit" className={styles.button}>
            로그인 링크 받기
          </button>
        </form>
      </div>
    </main>
  );
}
