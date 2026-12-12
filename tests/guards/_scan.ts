// 가드 테스트 공용: 저장소 파일을 읽어 규칙 위반을 찾는다. 대상 폴더가 아직 없으면 빈 목록.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(__dirname, '..', '..');

export function walk(dir: string, exts = ['.ts', '.tsx', '.mjs', '.js']): string[] {
  const abs = path.join(ROOT, dir);
  if (!existsSync(abs)) return [];
  const out: string[] = [];
  for (const name of readdirSync(abs)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = path.join(abs, name);
    if (statSync(p).isDirectory()) out.push(...walk(path.join(dir, name), exts));
    else if (exts.some((e) => name.endsWith(e))) out.push(path.join(dir, name).split(path.sep).join('/'));
  }
  return out;
}

export const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');
export const exists = (rel: string) => existsSync(path.join(ROOT, rel));
export const isTest = (rel: string) => /\.(test|spec)\.tsx?$/.test(rel);

/** 주석을 지운 코드 (간단한 수준: 줄 주석, 블록 주석) */
export function code(rel: string): string {
  return read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}
