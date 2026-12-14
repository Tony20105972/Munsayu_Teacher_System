export function lmsBytes(text: string): number {
  let bytes = 0;
  for (const char of text) {
    bytes += char.charCodeAt(0) < 128 ? 1 : 2;
  }
  return bytes;
}
