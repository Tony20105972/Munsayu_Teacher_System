# 0015. DB 연결: postgres.js 파이프라이닝을 끈다

- 상태: 확정 (2026-12-19)
- 관련: `src/server/db/client.ts`, `src/server/db/serverless-limits.test.ts`, `src/app/api/db-ping/route.ts`, `src/server/perf/db-ping.ts`

## 배경

2026-12-18부터 운영과 미리보기에서 화면 요청이 함수 제한 시간까지 응답 없이 멈췄다 (처음 300초, maxDuration 30 뒤로는 30초 504).
- 멈춘 요청은 미들웨어 로그인 확인은 통과하고, 첫 DB 쿼리에서 결과를 못 받았다
- Supabase는 CPU 2~7%, 연결 9/60, 잠금과 긴 쿼리 없음. DB가 느린 게 아니었다
- 사용자 1명이 화면을 쓸 때도 났다. 화면 하나가 쿼리 여러 개를 동시에 보내고, 링크 미리 불러오기 요청이 몰리고, Vercel Fluid compute가 여러 요청을 한 인스턴스에서 처리한다
- `max: 1`로 바꿨더니 모든 요청이 멈췄다 (되돌림)

## 가설과 측정

미리보기(fix/db-hang)에 `/api/db-ping`을 두고 `select pg_backend_pid()`를 한 인스턴스에서 동시에 n개 보냈다. 연결 수는 postgres.js 기본 `max` 10.

| 실험 | 조건 | 결과 |
|---|---|---|
| E0 | 지금 설정, 동시 8개 이하 | 9/9 정상 (6~75ms) |
| E0 | 지금 설정, 동시 12~20개 (쉰 뒤와 쉬지 않고 모두) | **5/5 멈춤 (504)** |
| E1 | `max_pipeline: 1`, 동시 12~20개 (쉬지 않고 6회, 90초 쉰 뒤 2회) | **8/8 정상 (7~91ms)**, 서버 오류 0 |

- 원인: postgres.js 4.3.0은 연결이 모두 바쁘면 쿼리를 바쁜 연결 뒤에 겹쳐 보낸다(`max_pipeline` 기본 100). Supabase Transaction 풀러(Supavisor)를 거치면 겹쳐 보낸 쿼리가 응답을 받지 못한다. 동시 쿼리가 연결 수를 넘는 순간 멈춤이 재현되고, 파이프라이닝을 끄면 사라진다
- `max: 1`이 전부를 멈춘 것도 같은 원인이다 (두 번째 쿼리부터 모두 겹쳐 보냄)
- 쉬고 난 인스턴스가 죽은 연결을 다시 써서 멈추는 문제(Fluid 정지 뒤 재사용)는 이번 측정에서 따로 재현하지 못했다 (미리보기가 매번 새 인스턴스를 줌). 남은 위험으로 두고 감시한다

## 결정

- `postgres(..., { prepare: false, max_pipeline: 1, idle_timeout: 20, connect_timeout: 10 })`. 넘치는 쿼리는 빈 연결을 기다린다. `max`는 기본 10 그대로 (1로 줄이지 않는다)
- 함수 `maxDuration` 30 유지 (0014 뒤 추가, 멈춰도 30초 안에 드러난다)
- 감시: `runWithTiming`이 8초 넘게 안 끝난 요청의 진행 중 단계를 `slow-request`로 한 번 찍는다. `/api/db-ping`은 운영에서 404 (진단은 미리보기에서만)
- `src/server/db/serverless-limits.test.ts`가 `max_pipeline: 1`, `max`를 1로 줄이지 않음, 타임아웃, maxDuration을 고정한다

## 검토했지만 하지 않은 것

- `pg` + `@vercel/functions`의 `attachDatabasePool`로 교체: Fluid 정지 문제까지 공식 대응이지만 의존성 추가와 오류 형식 변경이 필요하다. 위 설정으로 재현된 원인이 해결돼 보류. `slow-request`가 다시 찍히면 이것부터 한다
- Fluid compute 끄기: 원인이 파이프라이닝으로 확인돼 필요 없음
- Session 풀러(5432): 서버리스에서 연결 수가 빨리 찬다

## 다음

- 운영 DB 분리(서울, Pro), 앱 전용 DB 역할과 서버 쪽 제한(`statement_timeout`, `lock_timeout`, `idle_in_transaction_session_timeout`)은 `docs/plan/backlog.md`
