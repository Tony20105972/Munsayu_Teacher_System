import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { env } from "@/server/env";

const PROTECTED_PREFIXES = ["/t", "/admin"];

export async function proxy(request: NextRequest) {
  const reqId = crypto.randomUUID().slice(0, 8);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", reqId);
  // 클라이언트가 이 이름으로 헤더를 보내 위조하는 것을 막는다. 보호 경로가
  // 아니면(예: "/") 아래에서 다시 설정하지 않으므로 항상 비어 있는 채로
  // 전달된다 — getVerifiedEmail()이 그 경우 직접 확인으로 돌아가게 한다
  requestHeaders.delete("x-verified-staff-email");
  request = new NextRequest(request, { headers: requestHeaders });

  let response = NextResponse.next({ request });
  let refreshedCookies: {
    name: string;
    value: string;
    options: CookieOptions;
  }[] = [];
  let noCacheHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
          refreshedCookies = cookiesToSet;
          noCacheHeaders = headers;
        },
      },
    },
  );

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    request.nextUrl.pathname.startsWith(prefix),
  );
  let authMs = 0;
  if (isProtected) {
    const authStart = performance.now();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    authMs = Math.round(performance.now() - authStart);
    console.log(
      JSON.stringify({
        evt: "perf-summary",
        reqId,
        scope: "proxy:auth",
        totalMs: authMs,
      }),
    );
    console.log(
      JSON.stringify({
        evt: "debug-bug004-middleware",
        reqId,
        method: request.method,
        hasUser: !!user,
        nextAction: request.headers.get("next-action"),
        contentType: request.headers.get("content-type"),
      }),
    );
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }

    // 미들웨어가 이미 검증한 이메일을 요청 헤더로 넘겨 레이아웃의
    // getCurrentStaff가 Supabase Auth API를 다시 부르지 않게 한다
    // (요청마다 인증 확인 2번 → 1번). request를 다시 만들어야 이 헤더가
    // 반영되므로, 그 전에 쿠키 갱신(setAll)이 만들어 둔 response를 버리지
    // 않고 그대로 옮겨 담는다
    request.headers.set("x-verified-staff-email", user.email ?? "");
    response = NextResponse.next({ request });
    refreshedCookies.forEach(({ name, value, options }) =>
      response.cookies.set(name, value, options),
    );
    for (const key in noCacheHeaders) {
      const value = noCacheHeaders[key];
      if (value !== undefined) response.headers.set(key, value);
    }
  }

  response.headers.set("Server-Timing", `auth;dur=${authMs}`);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
