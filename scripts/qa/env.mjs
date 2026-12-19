// 점검(QA) 스크립트 공용: .env.qa.local 읽기 + 안전장치 (docs/plan/phases/phase-5.5-qa.md 1절)
// 이 파일은 .env.qa.local의 값을 출력하지 않는다.
import { existsSync } from "node:fs";
import path from "node:path";
import { config } from "dotenv";

const envPath = path.resolve(process.cwd(), ".env.qa.local");
if (existsSync(envPath)) config({ path: envPath });

export const qaEnv = {
  baseUrl: process.env.QA_BASE_URL,
  databaseUrl: process.env.QA_DATABASE_URL,
  supabaseUrl: process.env.QA_SUPABASE_URL,
  serviceRoleKey: process.env.QA_SUPABASE_SERVICE_ROLE_KEY,
  projectRef: process.env.QA_PROJECT_REF,
  bypassSecret: process.env.VERCEL_AUTOMATION_BYPASS_SECRET,
};

// 맥에서 같은 점검 DB로 띄운 개발 서버(pnpm qa:dev)를 대상으로 돌리는 중인가. 이 결과는 점검 목록에 기록하지 않는다
export const isLocalQa = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(
  process.env.QA_BASE_URL || "",
);

// assertQaSafe: 점검 DB 주소를 못 믿거나 운영으로 보이는 주소면 시작하지 않는다.
export function assertQaSafe() {
  if (!qaEnv.projectRef) {
    throw new Error(
      "QA_PROJECT_REF가 없습니다 (.env.qa.local). 점검 DB 주소를 확인할 수 없어 시작하지 않습니다.",
    );
  }
  if (!qaEnv.databaseUrl || !qaEnv.databaseUrl.includes(qaEnv.projectRef)) {
    throw new Error(
      "QA_DATABASE_URL에 QA_PROJECT_REF가 들어 있지 않습니다. 점검 DB 주소가 맞는지 확인하세요.",
    );
  }
  if (!qaEnv.baseUrl) {
    throw new Error("QA_BASE_URL이 없습니다 (.env.qa.local).");
  }
  // Vercel 프로젝트 합치기 이후 자동 git 브랜치 별칭(…-git-…)이 안 붙어, phase-5.5/qa
  // 브랜치에 고정한 커스텀 별칭(예: munsayu-teacher-qa.vercel.app, Vercel 프로젝트
  // 설정에서 gitBranch로 묶음)을 함께 인정한다. 둘 다 아니면 운영 주소로 보고 막는다.
  if (!isLocalQa && !/-git-|-qa\./.test(qaEnv.baseUrl)) {
    throw new Error(
      "QA_BASE_URL이 미리보기 브랜치 주소(…-git-… 또는 …-qa.…)로 보이지 않습니다. 운영 주소에서는 점검하지 않습니다.",
    );
  }
}

// qaBypassHeaders: 미리보기 보호가 켜져 있을 때만 우회 머리글을 보낸다. 비어 있으면 머리글을 붙이지 않는다.
export function qaBypassHeaders() {
  /** @type {Record<string, string>} */
  const headers = {};
  if (qaEnv.bypassSecret) {
    headers["x-vercel-protection-bypass"] = qaEnv.bypassSecret;
    headers["x-vercel-set-bypass-cookie"] = "true";
  }
  return headers;
}
