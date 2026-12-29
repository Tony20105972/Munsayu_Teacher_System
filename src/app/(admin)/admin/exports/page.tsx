import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { listReceived } from "@/server/export/handoff";
import styles from "@/components/admin/admin-table.module.css";
import { markReceivedSentAction } from "./actions";

const formatTime = (iso: string) =>
  new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));

export default async function ReceivedExportsPage() {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const rows = await listReceived(scope);

  return (
    <section>
      <h1 className={styles.title}>받은 엑셀</h1>
      <p className={styles.hint}>
        내려받은 파일을 클래스데이에 올려 보냅니다. 파일은 내려받는 때의 승인된
        기록으로 만듭니다. 보낸 뒤 화면을 새로고침해 발송 완료를 눌러 주세요.
      </p>
      {rows.length === 0 ? (
        <p className={styles.hint}>받은 엑셀이 없습니다.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>반</th>
              <th>주차</th>
              <th>보낸 강사</th>
              <th>받은 때</th>
              <th>엑셀</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.weekId}>
                <td>{r.className}</td>
                <td>{r.label}</td>
                <td>{r.senderName ?? "-"}</td>
                <td>{formatTime(r.sentAt)}</td>
                <td>
                  <a href={`/t/send/${r.weekId}/export`}>내려받기</a>
                </td>
                <td>
                  {r.batch?.sentMarkedAt ? (
                    "발송 완료"
                  ) : r.batch ? (
                    <form action={markReceivedSentAction}>
                      <input type="hidden" name="batchId" value={r.batch.id} />
                      <button type="submit" className={styles.button}>
                        발송 완료로 표시
                      </button>
                    </form>
                  ) : (
                    "내려받기 전"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
