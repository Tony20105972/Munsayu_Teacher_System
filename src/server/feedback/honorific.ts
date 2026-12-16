import { callName, withJosa, type Josa } from "@/lib/josa";

const JOSA_CHARS = new Set(["은", "는", "이", "가", "을", "를", "와", "과"]);
const PLACEHOLDER = "{호칭}";

function isJosa(char: string): char is Josa {
  return JOSA_CHARS.has(char);
}

// {호칭} 뒤에 강사가 바로 붙여 쓴 조사를 이름 받침에 맞춰 고친다. 강사가 이름을 직접 쓴 자리는 건드리지 않는다
export function renderHonorific(text: string, givenName: string): string {
  const name = callName(givenName);
  let result = "";
  let i = 0;
  while (i < text.length) {
    if (text.startsWith(PLACEHOLDER, i)) {
      const next = text[i + PLACEHOLDER.length] ?? "";
      if (isJosa(next)) {
        result += withJosa(name, next);
        i += PLACEHOLDER.length + 1;
        continue;
      }
      result += name;
      i += PLACEHOLDER.length;
      continue;
    }
    result += text[i];
    i += 1;
  }
  return result;
}
