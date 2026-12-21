import { NextResponse, type NextRequest } from "next/server";
import { resolveLoginCallback } from "@/server/auth/callback";
import { pickVerification } from "@/server/auth/callback-verification";
import { createClient } from "@/server/supabase/server";

// 서버 함수 최대 실행 시간 (초). 기본 300초면 멈춘 요청이 5분씩 자리를 잡는다. 이 앱의 요청은 1초 안팎이라 30초면 넉넉하다
export const maxDuration = 30;

export async function GET(request: NextRequest) {
  const verification = pickVerification({
    code: request.nextUrl.searchParams.get("code"),
    tokenHash: request.nextUrl.searchParams.get("token_hash"),
    type: request.nextUrl.searchParams.get("type"),
  });
  const supabase = await createClient();
  // 로그에 남길 링크 모양: 어떤 값이 왔는지만(값 자체는 남기지 않음), Supabase가 붙여 보낸 오류 코드(otp_expired 등)
  const params = request.nextUrl.searchParams;
  const linkShape = {
    has: ["code", "token_hash", "type", "error"]
      .filter((k) => params.has(k))
      .join(","),
    linkError: params.get("error_code"),
  };

  type VerifyError = {
    message: string;
    name?: string;
    status?: number;
    code?: string;
  };
  async function verify(): Promise<VerifyError | null> {
    if (verification?.kind === "code") {
      return (await supabase.auth.exchangeCodeForSession(verification.code))
        .error;
    }
    if (verification?.kind === "otp") {
      return (
        await supabase.auth.verifyOtp({
          type: verification.type,
          token_hash: verification.tokenHash,
        })
      ).error;
    }
    return null;
  }

  // Supabase까지 네트워크가 잠깐 끊긴 경우(AuthRetryableFetchError)는 한 번 더 해 본다
  let verifyError = await verify();
  if (verifyError?.name === "AuthRetryableFetchError") {
    verifyError = await verify();
  }

  // 검증이 실패하면(만료된 링크, 이미 쓴 링크, 요청한 브라우저가 아닌 곳에서 연 링크 등) 그대로 두지 않고
  // 로그아웃한다. 아니면 브라우저에 이미 다른 사람의 세션이 남아 있을 때 실패를
  // 성공처럼 보이게 해 그 사람 화면으로 들어간다 (BUG-S01-001)
  if (verifyError) {
    logFailure("verify", linkShape, verifyError);
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=link", request.url));
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    logFailure("no-user", linkShape);
    return NextResponse.redirect(new URL("/login?error=link", request.url));
  }

  const result = await resolveLoginCallback(user.email, user.id);

  if (!result.ok) {
    logFailure(result.reason, linkShape);
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=inactive", request.url));
  }

  return NextResponse.redirect(new URL(result.destination, request.url));
}

// 로그인이 왜 막혔는지 로그에 남긴다. 메일 주소는 남기지 않는다
function logFailure(
  reason: string,
  link: { has: string; linkError: string | null },
  error?: { name?: string; status?: number; code?: string },
) {
  console.error(
    JSON.stringify({
      evt: "login-callback-failed",
      reason,
      linkHas: link.has,
      linkError: link.linkError,
      name: error?.name ?? null,
      code: error?.code ?? null,
      status: error?.status ?? null,
    }),
  );
}
