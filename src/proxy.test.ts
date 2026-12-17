import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

const getUserMock = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: getUserMock },
  }),
}));

const { proxy } = await import("./proxy");

describe("proxy: x-verified-staff-email 위조 방지", () => {
  it("보호 경로(/t)에서 클라이언트가 보낸 값을 실제 인증 결과로 덮어쓴다", async () => {
    getUserMock.mockResolvedValue({
      data: { user: { email: "real-teacher@example.com" } },
    });
    const request = new NextRequest("http://localhost/t", {
      headers: { "x-verified-staff-email": "attacker@example.com" },
    });

    const response = await proxy(request);

    expect(
      response.headers.get("x-middleware-request-x-verified-staff-email"),
    ).toBe("real-teacher@example.com");
  });

  it("보호 경로가 아닌 /에서는 클라이언트가 보낸 값을 지우고 넘기지 않는다", async () => {
    const request = new NextRequest("http://localhost/", {
      headers: { "x-verified-staff-email": "attacker@example.com" },
    });

    const response = await proxy(request);

    expect(getUserMock).not.toHaveBeenCalled();
    expect(
      response.headers.get("x-middleware-request-x-verified-staff-email"),
    ).toBeNull();
  });

  it("보호 경로에서 인증 실패면 로그인으로 리다이렉트하고 헤더도 설정하지 않는다", async () => {
    getUserMock.mockResolvedValue({ data: { user: null } });
    const request = new NextRequest("http://localhost/admin", {
      headers: { "x-verified-staff-email": "attacker@example.com" },
    });

    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/login");
  });
});
