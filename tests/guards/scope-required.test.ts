// 규칙 2: 모든 데이터 조회는 scopeFor(user)를 거친다. 예외는 `// scope-exempt: 이유`.
import { describe, expect, it } from 'vitest';
import { isTest, read, walk } from './_scan';

const EXEMPT_DIRS = ['src/server/db/', 'src/server/auth/', 'src/server/audit/', 'src/server/llm/'];

describe('scope 검사', () => {
  it('src/server 모듈의 DB 조회 파일은 scope를 받거나 scope-exempt 이유가 있다', () => {
    const files = walk('src/server').filter((f) => !isTest(f) && !EXEMPT_DIRS.some((d) => f.startsWith(d)));
    const bad = files.filter((f) => {
      const src = read(f);
      const queries = /\bdb\s*\.\s*(select|query|update|delete)\b|\btx\s*\.\s*(select|query|update|delete)\b/.test(src);
      if (!queries) return false;
      return !/\bscope\b/.test(src) && !/scope-exempt:\s*\S+/.test(src);
    });
    expect(bad, '이 파일들은 scope 없이 DB를 조회한다').toEqual([]);
  });

  it('app 라우트는 DB를 직접 부르지 않는다', () => {
    const bad = walk('src/app').filter((f) => /from\s+['"]@\/server\/db/.test(read(f)) || /\bdb\s*\.\s*(select|query)\b/.test(read(f)));
    expect(bad).toEqual([]);
  });
});
