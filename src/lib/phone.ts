// toMobile: 숫자만 남은 문자열 하나를 010으로 시작하는 11자리로 바꿔 본다.
// +82/82로 시작하면 국가 코드를 떼고, 뗀 나머지가 10자리에 0이 빠진 모양이면
// 앞에 0을 되돌린다. 그래도 010 11자리가 아니면 휴대전화로 보지 않는다.
function toMobile(digits: string): string | null {
  let d = digits.startsWith("82") ? digits.slice(2) : digits;
  if (d.length === 10 && d.startsWith("10")) d = "0" + d;
  if (d.length === 11 && d.startsWith("010")) return d;
  return null;
}

// extractMobile: 엑셀 한 칸의 원문에서 휴대전화 번호 하나를 찾는다. 번호를
// 읽는 곳은 모두 이 함수 하나만 쓴다. 쉼표/슬래시/줄바꿈으로 번호가 여럿이면
// 첫 번째로 성공하는 010 번호를 쓴다(공백·하이픈·점·괄호는 한 번호 안에서 무시).
export function extractMobile(text: string): string | null {
  for (const segment of text.split(/[,/\n]+/)) {
    const digits = segment.replace(/\D/g, "");
    if (!digits) continue;
    const mobile = toMobile(digits);
    if (mobile) return mobile;
  }
  return null;
}

export function maskPhone(s: string): string {
  const digits = extractMobile(s);
  if (!digits) return s;
  const prefix = digits.slice(0, 3);
  const middle = digits.slice(3, 7);
  const last4 = digits.slice(7);
  return `${prefix}-${middle.slice(0, 2)}**-**${last4.slice(2)}`;
}

export function formatPhone(s: string): string {
  const digits = extractMobile(s);
  if (!digits) return s;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}
