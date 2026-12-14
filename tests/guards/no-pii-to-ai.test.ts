// 규칙 3, ADR 0004: AI 요청에 학생 이름, 보호자 이름, 전화번호, 학교명을 넣지 않는다.
// 이 테스트를 지우거나 약화하지 않는다.
import { describe, expect, it } from "vitest";
import { code, exists, isTest, read, walk } from "./_scan";

const AI_INPUT = "src/server/intelligence/ai-input.ts";
const BUILD = "src/server/intelligence/build-request.ts";
const PII_KEY =
  /\b(name|givenName|given_name|fullName|phone|phoneNumber|school|schoolName|guardian\w*|photoUrl|imageUrl)\s*\??\s*:/;

describe("AI 입력에 개인정보 없음", () => {
  it.skipIf(!exists(AI_INPUT))(
    "AiStudentInput 타입에 이름, 전화번호, 학교명 필드가 없다",
    () => {
      const src = read(AI_INPUT);
      const m = src.match(
        /(type|interface)\s+AiStudentInput\b[^{]*\{([\s\S]*?)\n\}/,
      );
      expect(m, "ai-input.ts에 AiStudentInput 타입이 있어야 한다").toBeTruthy();
      expect(m![2]).not.toMatch(PII_KEY);
    },
  );

  it("intelligence, llm 코드가 학생, 보호자의 이름과 연락처를 직접 읽지 않는다 (ai-input.ts 제외)", () => {
    const files = [
      ...walk("src/server/intelligence"),
      ...walk("src/server/llm"),
    ].filter((f) => !isTest(f) && f !== AI_INPUT);
    const bad = files.filter(
      (f) =>
        /\b(student|guardian|students|guardians|record\.student)\??\.(name|givenName|given_name|phone|school)\b/.test(
          code(f),
        ) || /\.(phone|givenName|given_name)\b/.test(code(f)),
    );
    expect(bad).toEqual([]);
  });

  it.skipIf(!exists(AI_INPUT) || !exists(BUILD))(
    "이름, 전화번호, 학교가 든 기록으로 만든 요청에 그 값이 없다",
    async () => {
      const fixture = JSON.parse(read("fixtures/guard-student-record.json"));
      const aiInputPath = "../../" + AI_INPUT.replace(/\.ts$/, "");
      const buildPath = "../../" + BUILD.replace(/\.ts$/, "");
      const { toAiInput } = await import(aiInputPath);
      const { buildFeedbackRequest } = await import(buildPath);
      const request = JSON.stringify(
        await buildFeedbackRequest(toAiInput(fixture)),
      );
      for (const v of [
        fixture.student.name,
        fixture.student.givenName,
        fixture.student.school,
        fixture.guardian.name,
        fixture.guardian.phone,
      ]) {
        expect(request).not.toContain(v);
      }
    },
  );
});
