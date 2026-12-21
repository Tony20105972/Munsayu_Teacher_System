import { NextRequest } from "next/server";
import { describe, expect, it, vi, beforeEach } from "vitest";

const exchangeCodeForSessionMock = vi.fn();
const signOutMock = vi.fn();
const getUserMock = vi.fn();
const resolveLoginCallbackMock = vi.fn();

vi.mock("@/server/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      exchangeCodeForSession: exchangeCodeForSessionMock,
      verifyOtp: vi.fn(),
      signOut: signOutMock,
      getUser: getUserMock,
    },
  }),
}));

vi.mock("@/server/auth/callback", () => ({
  resolveLoginCallback: resolveLoginCallbackMock,
}));

const { GET } = await import("./route");

describe("/auth/callback: 검증 실패 시 남은 세션으로 넘어가지 않는다 (BUG-007)", () => {
  beforeEach(() => {
    exchangeCodeForSessionMock.mockReset();
    signOutMock.mockReset();
    getUserMock.mockReset();
    resolveLoginCallbackMock.mockReset();
  });

  it("검증이 실패하면 브라우저에 다른 사람의 세션이 남아 있어도 로그아웃하고 /login?error=link로 보낸다", async () => {
    exchangeCodeForSessionMock.mockResolvedValue({
      error: { message: "invalid code" },
    });
    // 브라우저에 남아 있던 다른 사람의 세션 쿠키 (BUG-007 재현 조건)
    getUserMock.mockResolvedValue({
      data: { user: { email: "other-staff@test.com", id: "other-user-id" } },
    });

    const request = new NextRequest(
      "http://localhost/auth/callback?code=expired-or-invalid",
    );
    const response = await GET(request);

    expect(signOutMock).toHaveBeenCalled();
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/login?error=link",
    );
    // 남은 세션으로 로그인 확정 절차를 타면 안 된다
    expect(getUserMock).not.toHaveBeenCalled();
    expect(resolveLoginCallbackMock).not.toHaveBeenCalled();
  });

  it("검증이 성공하면 평소대로 getUser를 불러 로그인을 확정한다", async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: null });
    getUserMock.mockResolvedValue({
      data: { user: { email: "teacher@test.com", id: "user-id" } },
    });
    resolveLoginCallbackMock.mockResolvedValue({ ok: true, destination: "/t" });

    const request = new NextRequest(
      "http://localhost/auth/callback?code=valid-code",
    );
    const response = await GET(request);

    expect(signOutMock).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe("http://localhost/t");
  });

  it("Supabase 연결이 잠깐 끊겨 검증이 실패하면 한 번 더 해 본다", async () => {
    exchangeCodeForSessionMock
      .mockResolvedValueOnce({
        error: { message: "fetch failed", name: "AuthRetryableFetchError" },
      })
      .mockResolvedValueOnce({ error: null });
    getUserMock.mockResolvedValue({
      data: { user: { email: "teacher@test.com", id: "user-id" } },
    });
    resolveLoginCallbackMock.mockResolvedValue({ ok: true, destination: "/t" });

    const response = await GET(
      new NextRequest("http://localhost/auth/callback?code=valid-code"),
    );

    expect(exchangeCodeForSessionMock).toHaveBeenCalledTimes(2);
    expect(response.headers.get("location")).toBe("http://localhost/t");
  });

  it("등록이 없거나 비활성인 계정은 /login?error=inactive로 보낸다", async () => {
    exchangeCodeForSessionMock.mockResolvedValue({ error: null });
    getUserMock.mockResolvedValue({
      data: { user: { email: "gone@test.com", id: "user-id" } },
    });
    resolveLoginCallbackMock.mockResolvedValue({
      ok: false,
      reason: "inactive",
    });

    const response = await GET(
      new NextRequest("http://localhost/auth/callback?code=valid-code"),
    );

    expect(signOutMock).toHaveBeenCalled();
    expect(response.headers.get("location")).toBe(
      "http://localhost/login?error=inactive",
    );
  });
});
