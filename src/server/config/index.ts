import messageFormatJson from "../../../config/cosmo/message-format.json";
import bannedPhrasesJson from "../../../config/cosmo/banned-phrases.json";
import phraseBankJson from "../../../config/cosmo/phrase-bank.json";
import rosterImportJson from "../../../config/cosmo/roster-import.json";
import classdayExportJson from "../../../config/cosmo/classday-export.json";
import shareJson from "../../../config/cosmo/share.json";
import reportSectionsJson from "../../../config/cosmo/report-sections.json";
import aiJson from "../../../config/cosmo/ai.json";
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

export const config = {
  messageFormat: messageFormatSchema.parse(messageFormatJson),
  bannedPhrases: bannedPhrasesSchema.parse(bannedPhrasesJson),
  phraseBank: phraseBankSchema.parse(phraseBankJson),
  rosterImport: rosterImportSchema.parse(rosterImportJson),
  classdayExport: classdayExportSchema.parse(classdayExportJson),
  share: shareSchema.parse(shareJson),
  reportSections: reportSectionsSchema.parse(reportSectionsJson),
  ai: aiSchema.parse(aiJson),
};
