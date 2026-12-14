export function normalizePhone(s: string): string | null {
  const digits = s.replace(/\D/g, "");
  if (!digits.startsWith("010")) return null;
  if (digits.length !== 10 && digits.length !== 11) return null;
  return digits;
}

export function maskPhone(s: string): string {
  const digits = normalizePhone(s);
  if (!digits) return s;
  const prefix = digits.slice(0, 3);
  const rest = digits.slice(3);
  const last4 = rest.slice(-4);
  const middle = rest.slice(0, rest.length - 4);
  const maskedMiddle =
    middle.slice(0, Math.max(middle.length - 2, 0)) +
    "*".repeat(Math.min(2, middle.length));
  const maskedLast4 = "*".repeat(Math.min(2, last4.length)) + last4.slice(2);
  return `${prefix}-${maskedMiddle}-${maskedLast4}`;
}

export function formatPhone(s: string): string {
  const digits = normalizePhone(s);
  if (!digits) return s;
  const prefix = digits.slice(0, 3);
  const rest = digits.slice(3);
  const last4 = rest.slice(-4);
  const middle = rest.slice(0, rest.length - 4);
  return `${prefix}-${middle}-${last4}`;
}
