// 규칙 11: 저장소에는 가짜 데이터만. 전화번호는 010-0000-00xx 형식만 허용.
import { describe, expect, it } from 'vitest';
import { read, walk } from './_scan';

const PHONE = /01[016789][-\s]?\d{3,4}[-\s]?\d{4}/g;
const ALLOWED = /^010[-\s]?0000[-\s]?00\d\d$/;
const EXTS = ['.ts', '.tsx', '.json', '.jsonl', '.csv', '.md', '.mjs'];

describe('가짜 데이터만', () => {
  it('fixtures, tests, eval 사례, config, src에 실제처럼 보이는 전화번호가 없다', () => {
    const files = ['fixtures', 'tests', 'eval/cases', 'config', 'src', 'prompts'].flatMap((d) => walk(d, EXTS));
    const hits = files.flatMap((f) => [...read(f).matchAll(PHONE)].map((m) => m[0]).filter((p) => !ALLOWED.test(p)).map((p) => `${f}: ${p}`));
    expect(hits).toEqual([]);
  });
});
