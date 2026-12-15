import { config } from "@/server/config";

export type Slot = {
  day: string;
  start: string;
  end: string;
};

export function slotFromFileName(fileName: string): Slot | null {
  const pattern = new RegExp(config.classdayImport.roster.fileNamePattern);
  const match = pattern.exec(fileName);
  if (!match?.groups) return null;

  const { day, startH, startM, endH, endM } = match.groups;
  return {
    day: day!,
    start: `${startH!.padStart(2, "0")}:${startM}`,
    end: `${endH!.padStart(2, "0")}:${endM}`,
  };
}
