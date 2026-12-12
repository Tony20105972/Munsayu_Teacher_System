# Phase 6: 관리자: 진행 현황, 품질, AI 설정, 감사 로그 (4~5일)

## 목표
본사와 지점장이 반별 진행 현황, AI 초안 품질, 비용을 보고, 프롬프트 버전과 하루 비용 한도를 화면에서 바꾼다.

## 하지 않는 것
지점 간 학생 비교 화면, 강사 평가 점수. 다중 학원 (이후).

## 1. 테이블
```ts
app_settings: key text primary key, value jsonb not null, updated_by → staff, updated_at
```
| key | value | 기본값 (행이 없을 때) |
|---|---|---|
| `ai.promptVersions` | `{ weekly, monthly }` | `config/cosmo/ai.json` |
| `ai.dailyCostLimitUsd` | number | env `DAILY_COST_LIMIT_USD` (**env 값을 넘을 수 없음**, 화면에서는 낮추기만) |
| `features` | `{ voice: boolean, handwriting: boolean }` | 둘 다 false (Phase 8) |

- `src/server/settings/`: `getSetting(key)`(요청당 캐시), `setSetting(scope, key, value)` hq_admin만, audit `settings.change`
- Phase 4의 `buildFeedbackRequest`, `callStructured`는 이제 config 대신 `getSetting`을 거쳐 읽는다 (설정 행이 없으면 config 값)
- 마이그레이션 `0006_settings` + down

## 2. 집계 (`src/server/quality/`, 순수 함수 + 조회)
| 지표 | 계산 |
|---|---|
| 주간 진행률 | 반, 주차별: 기록 입력 학생 / 출석 학생, 승인 / 초안 대상, 내보냄 여부, 발송 완료 여부 |
| 승인까지 걸린 시간 | `approved_at - generated_at` 중앙값 (시간 단위) |
| 수정률 | 승인된 초안 중 final이 draft와 다른 비율 + 바뀐 정도(문자 단위 편집 거리 / 원래 길이) 평균 |
| 검증 실패 유형 | issues의 code별 개수 (생성 시점 기준) |
| AI 비용 | ai_runs `cost_usd` 일, 주, 월 합계, purpose별 |
| 열람률 | 내보낸 행 중 열람된 링크 비율, 처음 열람까지 걸린 시간 중앙값 |
| 반 학습 통계 | 반별 어휘 평균 추이, 과제 완료율 추이 (**관리자 화면 전용, 학부모 화면에 쓰지 않음**) |
- `editDistance(a, b)`는 `src/lib/text-diff.ts` (단위 테스트)
- 모든 조회는 scope (지점장은 자기 지점)

## 3. 화면
| 라우트 | 권한 | 내용 |
|---|---|---|
| `/admin` | hq, branch_manager | 이번 주 반별 진행 표 (기록, 승인, 내보냄, 발송, 열람률), 경고(검증 경고 남은 반, 발송 안 된 반) |
| `/admin/quality` | hq, branch_manager | 강사별 수정률, 승인 시간, 검증 실패 유형 막대(SVG), **수정이 많았던 초안 목록**(draft와 final을 나란히, 프롬프트 개선용) |
| `/admin/stats` | hq, branch_manager | 반별 어휘 평균, 과제 완료율 추이 그래프 |
| `/admin/ai` | hq (지점장은 보기만) | 사용 중인 프롬프트 버전 선택(`prompts/` 폴더에 있는 버전만), 오늘과 이번 달 비용, 하루 한도(낮추기만), 최근 오류 실행, 금지 표현 목록(읽기 전용, `banned-phrases.json`) |
| `/admin/audit` | hq | 감사 로그 표 (기간, 행위, 대상 종류 필터). summary만 보임 |
- 관리자 메뉴: 현황, 품질, 통계, AI 설정, 감사 로그 추가
- 그래프는 서버에서 그린 SVG (라이브러리 없이, 시안 월간 그래프와 같은 방식)

## 4. 테스트
| 테스트 | 확인 |
|---|---|
| `src/lib/text-diff.test.ts` | 같음 0, 전부 다름, 한글 |
| `src/server/quality/metrics.test.ts` (PGlite) | 지표 계산값, 지점장 범위 |
| `src/server/settings/settings.test.ts` | 지점장 변경 거부, 없는 프롬프트 버전 거부, 한도가 env보다 크면 거부, audit |
| `tests/e2e/admin.spec.ts` | 본사가 프롬프트 버전을 바꾸면 다음 생성의 ai_runs.prompt_version이 바뀜 (mock LLM) |

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | `/db-change`: app_settings | 적용, 되돌리기 |
| 2 | settings 모듈 + 테스트, Phase 4 코드가 설정을 읽게 | `settings.test.ts` |
| 3 | text-diff, quality 지표 + 테스트 | `metrics.test.ts` |
| 4 | 현황, 품질, 통계 화면 | `/ui-check` (PC 1366px) |
| 5 | AI 설정, 감사 로그 화면 | `/ui-check` |
| 6 | e2e, 점검 에이전트(scope) | `/phase-close` |

## 완료 기준
- 본사 계정으로 두 지점 진행 현황 비교, 지점장 계정은 자기 지점만
- 프롬프트 버전, 하루 한도 변경이 다음 생성에 반영되고 audit에 남음

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 강사별 지표를 지점장도 보나 | 본다 (자기 지점 강사만) | 기본값, 원장 확인 권장 |
| 수정이 많았던 초안 목록에 학생 이름 표시 | 이름 대신 "학생 A"처럼 가림 | 기본값 |
