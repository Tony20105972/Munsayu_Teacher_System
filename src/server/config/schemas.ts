import { z } from "zod";

export const messageFormatSchema = z.object({
  limits: z.object({
    strength: z.number(),
    improve: z.number(),
    comment: z.number(),
    monthlySummary: z.number(),
    monthlyNext: z.number(),
    lmsBytes: z.number(),
  }),
  weeklyLms: z.string(),
  monthlyLms: z.string(),
  empty: z.object({
    noVocabTest: z.string(),
    noHomework: z.string(),
    allHomeworkDone: z.string(),
    fewMonthlyRecords: z.string(),
  }),
  compare: z.object({
    up: z.string(),
    same: z.string(),
    down: z.string(),
    monthUp: z.string(),
    monthSame: z.string(),
    monthDown: z.string(),
  }),
  fixed: z.object({
    ogTitle: z.string(),
    ogDescription: z.string(),
    homeQuestionGuide: z.string(),
    writingIntro: z.string(),
    galleryIntro: z.string(),
    printFooter: z.string(),
    expiry: z.string(),
    expired: z.string(),
    unavailable: z.string(),
  }),
});

export const bannedPhrasesSchema = z.object({
  middleDot: z.array(z.string()),
  translationese: z.array(z.string()),
  comparison: z.array(z.string()),
  guarantee: z.array(z.string()),
  internalTerms: z.array(z.string()),
});

export const phraseBankSchema = z.object({
  strength: z.record(z.string(), z.array(z.string())),
  improve: z.record(z.string(), z.array(z.string())),
  monthlyNext: z.array(z.string()),
});

export const classdayImportSchema = z.object({
  headerSearchRows: z.number(),
  courses: z.object({
    detectColumns: z.array(z.string()),
    columns: z.object({
      courseName: z.string(),
      category: z.string(),
      grade: z.string(),
      attendanceClass: z.string(),
      startDate: z.string(),
      status: z.string(),
    }),
    attendanceClassPattern: z.string(),
    courseNamePattern: z.string(),
    trackKeywords: z.record(z.string(), z.string()),
    skipWhenEmpty: z.string(),
  }),
  roster: z.object({
    detectColumns: z.array(z.string()),
    optionalColumns: z.array(z.string()),
    columns: z.object({
      status: z.string(),
      name: z.string(),
      school: z.string(),
      baseClass: z.string(),
      guardianPhone: z.string(),
    }),
    ignoreColumns: z.array(z.string()),
    statusMap: z.record(z.string(), z.string()),
    fileNamePattern: z.string(),
  }),
});

export const classdayExportSchema = z.object({
  templateFile: z.string(),
  sheet: z.string(),
  headerRow: z.number(),
  startRow: z.number(),
  variableStartColumn: z.string(),
  maxVariables: z.number(),
  recipient: z.object({
    nameColumn: z.string(),
    phoneColumn: z.string(),
    nameFormat: z.string(),
    nameFormatStatus: z.string(),
  }),
  weekly: z.object({
    messageVariable: z.string(),
    variables: z.array(z.string()),
  }),
  monthly: z.object({
    variables: z.array(z.string()),
  }),
});

export const shareSchema = z.object({
  expiresInDays: z.number(),
  tokenBytes: z.number(),
  signedMediaUrlSeconds: z.number(),
  reportBaseUrl: z.string(),
});

export const reportSectionsSchema = z.object({
  weekly: z.array(
    z.object({
      id: z.string(),
      items: z.array(z.string()).optional(),
      hideWhen: z.string().optional(),
      defaultTab: z.string().optional(),
      kinds: z.array(z.string()).optional(),
    }),
  ),
  monthly: z.array(
    z.object({
      id: z.string(),
      items: z.array(z.string()).optional(),
      hideWhen: z.string().optional(),
      defaultTab: z.string().optional(),
    }),
  ),
  minRecordWeeksForTrend: z.number(),
});

export const aiSchema = z.object({
  promptVersions: z.object({
    weekly: z.string(),
    monthly: z.string(),
  }),
  maxOutputTokens: z.object({
    weekly: z.number(),
    monthly: z.number(),
  }),
  pricePerMTok: z.object({
    input: z.number(),
    output: z.number(),
    cacheRead: z.number(),
    cacheWrite: z.number(),
  }),
  dailyCostLimitEnv: z.string(),
});
