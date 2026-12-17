import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { env } from "@/server/env";

const PROTECTED_PREFIXES = ["/t", "/admin"];

export async function proxy(request: NextRequest) {
  const reqId = crypto.randomUUID().slice(0, 8);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", reqId);
  request = new NextRequest(request, { headers: requestHeaders });

  let response = NextResponse.next({ request });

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
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }
  }

  response.headers.set("Server-Timing", `auth;dur=${authMs}`);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
