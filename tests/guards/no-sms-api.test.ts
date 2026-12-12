// 규칙 8, ADR 0002: 문자 발송 API 코드와 의존성이 없다.
import { describe, expect, it } from 'vitest';
import { exists, read, walk } from './_scan';

const PKG = /solapi|coolsms|aligo|twilio|nhncloud|toast-sms|alimtalk|bizm|@vonage/i;
const URL = /api\.solapi\.com|api\.coolsms\.co\.kr|apis\.aligo\.in|api-alimtalk|sens\.apigw/i;

describe('문자 발송 API 없음', () => {
  it.skipIf(!exists('package.json'))('package.json에 문자 발송 패키지가 없다', () => {
    const pkg = JSON.parse(read('package.json'));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps.filter((d) => PKG.test(d))).toEqual([]);
  });
  it('소스에 문자 발송 API 주소가 없다', () => {
    expect(walk('src').filter((f) => URL.test(read(f)))).toEqual([]);
  });
});
