import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

// 리허설 공용 도우미
// - uniq: 실행마다 다른 이름. 시나리오가 매번 새 반, 학생, 지점을 만들어 이전 실행의 데이터에 영향받지 않게 한다
//   (점검 데이터를 매번 지우고 다시 넣지 않아도 되고, 시나리오끼리 병렬로 돈다. 남은 데이터는 Phase 끝 DB 비우기에서 정리)
// - saveArtifact: 결과물 묶음(엑셀, 리포트 캡처, 문자 문구)을 artifacts/qa-rehearsal/<날짜>/에 남긴다 (사람 확인 QA-H01)
const RUN =
  process.env.QA_RUN_ID ||
  new Date().toISOString().slice(5, 16).replace(/[-T:]/g, "");

export const runId = () => RUN;
export const uniq = (prefix: string) => `${prefix} ${RUN}`;

export function rehearsalDir() {
  return path.join(
    "artifacts",
    "qa-rehearsal",
    new Date().toISOString().slice(0, 10),
  );
}

export function saveArtifact(
  scenario: string,
  file: string,
  data: string | Buffer,
) {
  const p = path.join(rehearsalDir(), scenario, file);
  mkdirSync(path.dirname(p), { recursive: true });
  writeFileSync(p, data);
  return p;
}
