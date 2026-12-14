import { describe, expect, it, vi, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import { branches, staff } from "@/server/db/schema";
import { requestMagicLinkFor } from "./login";

describe("requestMagicLinkFor", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const [branch] = await db
      .insert(branches)
      .values({ name: "대치본원" })
      .returning({ id: branches.id });

    await db.insert(staff).values([
      {
        email: "active@test.com",
        name: "활성 강사",
        role: "teacher",
        branchId: branch!.id,
      },
      {
        email: "inactive@test.com",
        name: "비활성 강사",
        role: "teacher",
        branchId: branch!.id,
        active: false,
      },
    ]);
  });

  afterAll(async () => {
    await close();
  });

  function mockSignInWithOtp() {
    return vi.fn(
      async (_email: string, _options: { emailRedirectTo: string }) => {},
    );
  }

  const deps = (signInWithOtp: ReturnType<typeof mockSignInWithOtp>) => ({
    db,
    signInWithOtp,
    emailRedirectTo: "http://localhost:3000/auth/callback",
  });

  it("등록된 활성 이메일이면 같은 문구를 돌려주고 signInWithOtp를 부른다", async () => {
    const signInWithOtp = mockSignInWithOtp();
    const result = await requestMagicLinkFor(
      "ACTIVE@test.com",
      deps(signInWithOtp),
    );
    expect(result.message).toBe("등록된 이메일이면 로그인 링크를 보냈습니다.");
    expect(signInWithOtp).toHaveBeenCalledWith("active@test.com", {
      emailRedirectTo: "http://localhost:3000/auth/callback",
    });
  });

  it("비활성 이메일이면 같은 문구를 돌려주되 signInWithOtp를 부르지 않는다", async () => {
    const signInWithOtp = mockSignInWithOtp();
    const result = await requestMagicLinkFor(
      "inactive@test.com",
      deps(signInWithOtp),
    );
    expect(result.message).toBe("등록된 이메일이면 로그인 링크를 보냈습니다.");
    expect(signInWithOtp).not.toHaveBeenCalled();
  });

  it("등록 안 된 이메일이면 같은 문구를 돌려주되 signInWithOtp를 부르지 않는다", async () => {
    const signInWithOtp = mockSignInWithOtp();
    const result = await requestMagicLinkFor(
      "nobody@test.com",
      deps(signInWithOtp),
    );
    expect(result.message).toBe("등록된 이메일이면 로그인 링크를 보냈습니다.");
    expect(signInWithOtp).not.toHaveBeenCalled();
  });
});
