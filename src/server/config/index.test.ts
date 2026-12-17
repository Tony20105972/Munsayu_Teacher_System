import { describe, expect, it } from "vitest";
import { config } from "./index";
import {
  aiSchema,
  bannedPhrasesSchema,
  classdayExportSchema,
  rosterImportSchema,
  messageFormatSchema,
  phraseBankSchema,
  reportSectionsSchema,
  shareSchema,
} from "./schemas";

describe("config", () => {
  it("8개 config를 모두 읽고 검증한다", () => {
    expect(config.messageFormat.limits.comment).toBe(400);
    expect(config.bannedPhrases.middleDot).toContain("·");
    expect(config.phraseBank.monthlyNext.length).toBeGreaterThan(0);
    expect(config.rosterImport.nameHeaderKeywords).toContain("이름");
    expect(config.classdayExport.weekly.messageVariable).toBe("문자");
    expect(config.share.tokenBytes).toBe(32);
    expect(config.reportSections.weekly[0]).toMatchObject({ id: "header" });
    expect(config.ai.promptVersions.weekly).toBe("feedback_v1");
  });

  it("messageFormat에 필수 키가 없으면 실패한다", () => {
    const broken = structuredClone(config.messageFormat) as Record<
      string,
      unknown
    >;
    delete broken.weeklyLms;
    expect(messageFormatSchema.safeParse(broken).success).toBe(false);
  });

  it("bannedPhrases의 배열 항목이 문자열이 아니면 실패한다", () => {
    const broken = { ...config.bannedPhrases, middleDot: [1, 2, 3] };
    expect(bannedPhrasesSchema.safeParse(broken).success).toBe(false);
  });

  it("phraseBank의 값이 배열이 아니면 실패한다", () => {
    const broken = { ...config.phraseBank, monthlyNext: "문장" };
    expect(phraseBankSchema.safeParse(broken).success).toBe(false);
  });

  it("rosterImport에 headerSearchRows가 없으면 실패한다", () => {
    const broken = structuredClone(config.rosterImport) as Record<
      string,
      unknown
    >;
    delete broken.headerSearchRows;
    expect(rosterImportSchema.safeParse(broken).success).toBe(false);
  });

  it("classdayExport의 maxVariables가 숫자가 아니면 실패한다", () => {
    const broken = { ...config.classdayExport, maxVariables: "15" };
    expect(classdayExportSchema.safeParse(broken).success).toBe(false);
  });

  it("share의 expiresInDays가 없으면 실패한다", () => {
    const broken = structuredClone(config.share) as Record<string, unknown>;
    delete broken.expiresInDays;
    expect(shareSchema.safeParse(broken).success).toBe(false);
  });

  it("reportSections의 weekly 항목에 id가 없으면 실패한다", () => {
    const broken = {
      ...config.reportSections,
      weekly: [{ items: ["vocab"] }],
    };
    expect(reportSectionsSchema.safeParse(broken).success).toBe(false);
  });

  it("ai의 pricePerMTok이 숫자가 아니면 실패한다", () => {
    const broken = {
      ...config.ai,
      pricePerMTok: { ...config.ai.pricePerMTok, input: "0" },
    };
    expect(aiSchema.safeParse(broken).success).toBe(false);
  });
});
