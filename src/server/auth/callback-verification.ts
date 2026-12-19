import type { EmailOtpType } from "@supabase/supabase-js";

export type CallbackVerification =
  | { kind: "code"; code: string }
  | { kind: "otp"; type: EmailOtpType; tokenHash: string };

// pickVerification: 메일 링크(code, 기존)와 token_hash + type(메일함 없는 점검 로그인,
// docs/plan/phases/phase-5.5-qa.md 1절) 중 요청에 있는 쪽을 고른다. 다른 브라우저에서
// 메일 링크를 열 때 code가 비는 문제(QA-A02)도 token_hash 경로로 함께 고친다.
export function pickVerification(params: {
  code?: string | null;
  tokenHash?: string | null;
  type?: string | null;
}): CallbackVerification | null {
  if (params.code) return { kind: "code", code: params.code };
  if (params.tokenHash && params.type) {
    return {
      kind: "otp",
      type: params.type as EmailOtpType,
      tokenHash: params.tokenHash,
    };
  }
  return null;
}
