// 규칙 5: 학부모에게 보이는 문장은 approved만 나간다.
import { describe, expect, it } from 'vitest';
import { isTest, read, walk } from './_scan';

describe('approved만 내보내기', () => {
  it('report, export 모듈에서 피드백, 월간 리포트를 읽는 파일은 approved 조건이 있다', () => {
    const files = [...walk('src/server/report'), ...walk('src/server/export')].filter((f) => !isTest(f));
    const bad = files.filter((f) => {
      const src = read(f);
      const touches = /feedback_?[dD]rafts|monthly_?[rR]eports/.test(src);
      return touches && !/['"]approved['"]/.test(src);
    });
    expect(bad).toEqual([]);
  });

  it('리포트 페이지가 draft_* 열을 화면에 쓰지 않는다', () => {
    const bad = [...walk('src/app/r'), ...walk('src/components/report')].filter((f) => /\bdraft(_|[A-Z])\w*/.test(read(f)));
    expect(bad).toEqual([]);
  });
});
