const HANGUL_SYLLABLE_START = 0xac00;
const HANGUL_SYLLABLE_END = 0xd7a3;

const JOSA_PAIRS = {
  은: ["은", "는"],
  는: ["은", "는"],
  이: ["이", "가"],
  가: ["이", "가"],
  을: ["을", "를"],
  를: ["을", "를"],
  와: ["과", "와"],
  과: ["과", "와"],
} as const;

export type Josa = keyof typeof JOSA_PAIRS;

function isKoreanSyllable(char: string): boolean {
  const code = char.charCodeAt(0);
  return code >= HANGUL_SYLLABLE_START && code <= HANGUL_SYLLABLE_END;
}

export function hasBatchim(word: string): boolean {
  const lastChar = word.at(-1) ?? "";
  if (!isKoreanSyllable(lastChar)) return false;
  return (lastChar.charCodeAt(0) - HANGUL_SYLLABLE_START) % 28 !== 0;
}

export function withJosa(word: string, josa: Josa): string {
  const [withBatchim, withoutBatchim] = JOSA_PAIRS[josa];
  const lastChar = word.at(-1) ?? "";
  if (!isKoreanSyllable(lastChar)) {
    return `${word}(${withBatchim})${withoutBatchim}`;
  }
  return word + (hasBatchim(word) ? withBatchim : withoutBatchim);
}

export function callName(givenName: string): string {
  const lastChar = givenName.at(-1) ?? "";
  if (!isKoreanSyllable(lastChar)) return givenName;
  return hasBatchim(givenName) ? `${givenName}이` : givenName;
}
