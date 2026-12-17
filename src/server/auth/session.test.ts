import { describe, expect, it, vi } from "vitest";

const headersGetMock = vi.fn<(key: string) => string | null>();
const getUserMock = vi.fn();

vi.mock("next/headers", () => ({
  headers: async () => ({ get: headersGetMock }),
}));

vi.mock("@/server/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: getUserMock },
  }),
}));

vi.mock("@/server/db/client", () => ({ db: {} }));

const { getVerifiedEmail } = await import("./session");

describe("auth/session getVerifiedEmail", () => {
  it("미들웨어가 넘긴 헤더가 있으면 Supabase Auth API를 다시 부르지 않는다", async () => {
    headersGetMock.mockReturnValue("teacher@example.com");

    const email = await getVerifiedEmail();

    expect(email).toBe("teacher@example.com");
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it("헤더가 빈 문자열이면(미들웨어가 이메일 없는 사용자를 봄) null을 돌려주고 다시 확인하지 않는다", async () => {
    headersGetMock.mockReturnValue("");

    const email = await getVerifiedEmail();

    expect(email).toBeNull();
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it("헤더가 아예 없으면(보호 경로가 아님) Supabase Auth API로 직접 확인한다", async () => {
    headersGetMock.mockReturnValue(null);
    getUserMock.mockResolvedValue({
      data: { user: { email: "home@example.com" } },
    });

    const email = await getVerifiedEmail();

    expect(email).toBe("home@example.com");
    expect(getUserMock).toHaveBeenCalledTimes(1);
  });
});
