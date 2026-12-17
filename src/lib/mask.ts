export function maskExample(value: string): string {
  const chars = [...value.trim()];
  if (chars.length === 0) return "";
  if (chars.length <= 2) return "*".repeat(chars.length);
  return `${chars[0]}${"*".repeat(chars.length - 2)}${chars[chars.length - 1]}`;
}
