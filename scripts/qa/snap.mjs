#!/usr/bin/env node
// pnpm qa:snap <경로> [계정]   예) pnpm qa:snap /t/record qa-teacher   (계정: qa-hq, qa-manager, qa-teacher, qa-teacher2, qa-empty, anon)
// 미리보기(또는 QA_BASE_URL=http://localhost:3100이면 맥 개발 서버) 화면의 버튼, 입력칸, 제목 이름을 보여 준다.
import { spawnSync } from "node:child_process";

const [target = "/t", who = "qa-teacher"] = process.argv
  .slice(2)
  .filter((a) => a !== "--");
const r = spawnSync(
  "pnpm",
  [
    "exec",
    "playwright",
    "test",
    "-c",
    "playwright.qa.config.ts",
    "tests/qa/tools/snapshot.spec.ts",
    "--project=desktop",
    "--retries=0",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      QA_TOOL: "1",
      QA_SNAP_PATH: target,
      QA_SNAP_AS: who,
    },
  },
);
process.exit(r.status ?? 1);
