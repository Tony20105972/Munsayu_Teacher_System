// toMobile: 숫자만 남은 문자열 하나를 010으로 시작하는 11자리로 바꿔 본다.
// +82/82로 시작하면 국가 코드를 떼고, 뗀 나머지가 10자리에 0이 빠진 모양이면
// 앞에 0을 되돌린다. 그래도 010 11자리가 아니면 휴대전화로 보지 않는다.
function toMobile(digits: string): string | null {
  let d = digits.startsWith("82") ? digits.slice(2) : digits;
  if (d.length === 10 && d.startsWith("10")) d = "0" + d;
  if (d.length === 11 && d.startsWith("010")) return d;
  return null;
}

// (+82 또는 82 또는 0)? + 10 + 구분자(공백·하이픈·점·괄호) + 3~4자리 + 구분자 + 4자리.
// 원문 전체에서 이 모양을 찾는다 — 번호 앞뒤에 다른 글자(이름표, 세미콜론,
// 다른 번호)가 섞여 있어도 번호만 집어낸다.
const PHONE_PATTERN =
  /(?:(?:\+?82|0)[-.\s()]*)?10[-.\s()]*\d{3,4}[-.\s()]*\d{4}/g;

// extractMobile: 엑셀 한 칸의 원문에서 휴대전화 번호 하나를 찾는다. 번호를
// 읽는 곳은 모두 이 함수 하나만 쓴다. 한 칸에 번호가 여럿이면 처음 나오는
// 010 번호를 쓴다.
export function extractMobile(text: string): string | null {
  if (!text) return null;
  for (const match of text.matchAll(PHONE_PATTERN)) {
    const mobile = toMobile(match[0].replace(/\D/g, ""));
    if (mobile) return mobile;
  }
  return null;
}

const MASK_CHAR = /[*●xX]/;
// 숫자 자리에 *, ●, x/X가 섞인 모양(010-****-1234 등). 클래스데이가 전화번호를
// 가려서 내보낸 파일을 구분해 사람에게 알리는 데만 쓴다 — 실제 번호로 읽지 않는다.
const MASKED_PHONE_PATTERN =
  /(?:(?:\+?82|0)[-.\s()]*)?10[-.\s()]*[\d*●xX]{3,4}[-.\s()]*[\d*●xX]{4}/;

export function looksMaskedPhone(value: string): boolean {
  return MASK_CHAR.test(value) && MASKED_PHONE_PATTERN.test(value);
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
