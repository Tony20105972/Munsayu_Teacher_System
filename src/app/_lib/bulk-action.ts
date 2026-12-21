import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { PostgresError } from "postgres";

// 목록에서 고른 항목(ids)에 동작을 걸고 같은 화면으로 돌아간다. 결과는 ?done= 또는 ?error=로 보인다.
// back은 폼의 숨은 칸. 다른 사이트로 돌아가지 않도록 /admin/, /t/만 받는다
export async function runBulk(
  formData: FormData,
  fallback: string,
  fn: (ids: string[]) => Promise<number>,
  done: (n: number) => string,
): Promise<never> {
  const raw = String(formData.get("back") ?? "");
  const back = /^\/(admin|t)(\/|$|\?)/.test(raw) ? raw : fallback;
  const ids = formData.getAll("ids").map(String);
  return runForm(back, async () => done(await fn(ids)));
}

// 폼 하나를 처리하고 back으로 돌아간다. fn이 돌려준 문장은 ?done=, 오류는 ?error=로 보인다.
// fn이 { back, message }를 돌려주면 그 주소로 간다 (새로 만든 반으로 옮길 때)
export async function runForm(
  back: string,
  fn: () => Promise<string | { back: string; message: string }>,
): Promise<never> {
  let key = "done";
  let message: string;
  let target = back;
  try {
    const result = await fn();
    if (typeof result === "string") {
      message = result;
    } else {
      message = result.message;
      target = result.back;
    }
  } catch (error) {
    unstable_rethrow(error);
    key = "error";
    message = bulkErrorMessage(error);
  }
  const url = new URL(target, "http://x");
  url.searchParams.delete("done");
  url.searchParams.delete("error");
  url.searchParams.set(key, message);
  revalidatePath(url.pathname);
  redirect(`${url.pathname}${url.search}`);
}

// DB 오류는 쿼리 원문(고른 id가 다 들어 있음)을 화면에 내지 않고 이유만 짧게. 로그에는 오류 코드와 제약 이름만
function bulkErrorMessage(error: unknown): string {
  const pg =
    error instanceof PostgresError
      ? error
      : error instanceof DrizzleQueryError &&
          error.cause instanceof PostgresError
        ? error.cause
        : null;
  if (pg) {
    console.error(
      JSON.stringify({
        evt: "bulk-failed",
        code: pg.code,
        constraint: pg.constraint_name,
      }),
    );
    if (pg.code === "23503") {
      return "다른 기록이 아직 연결되어 있어 지우지 못했습니다. DB 구조 변경(0007)이 이 DB에 적용됐는지 확인하세요.";
    }
    return "DB 오류로 처리하지 못했습니다.";
  }
  if (error instanceof DrizzleQueryError) {
    console.error(JSON.stringify({ evt: "bulk-failed", code: "drizzle" }));
    return "DB 오류로 처리하지 못했습니다.";
  }
  return error instanceof Error ? error.message : "오류가 발생했습니다.";
}
