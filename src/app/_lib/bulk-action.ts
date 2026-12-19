import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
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
  let key = "done";
  let message: string;
  try {
    message = done(await fn(ids));
  } catch (error) {
    unstable_rethrow(error);
    key = "error";
    message =
      error instanceof Error && !(error instanceof PostgresError)
        ? error.message
        : "오류가 발생했습니다.";
  }
  const url = new URL(back, "http://x");
  url.searchParams.delete("done");
  url.searchParams.delete("error");
  url.searchParams.set(key, message);
  revalidatePath(url.pathname);
  redirect(`${url.pathname}${url.search}`);
}
