# Phase 6: 관리자: 진행 현황, 품질, 설정, 감사 로그 (3~4일)

## 목표
본사와 지점장이 반별 진행 현황, 피드백 작성 현황, 열람률을 보고, 기능 스위치를 화면에서 바꾼다. (AI 설정과 비용은 Phase 9)

## 하지 않는 것
지점 간 학생 비교 화면, 강사 평가 점수. 다중 학원 (이후).

## 1. 테이블
```ts
app_settings: key text primary key, value jsonb not null, updated_by → staff, updated_at
```
| key | value | 기본값 (행이 없을 때) |
|---|---|---|
| `features` | `{ voice: boolean }` (Phase 9에서 `ai` 추가) | false (Phase 8) |

- `src/server/settings/`: `getSetting(key)`(요청당 캐시), `setSetting(scope, key, value)` hq_admin만, audit `settings.change`
- 마이그레이션 `0006_settings` + down

## 2. 집계 (`src/server/quality/`, 순수 함수 + 조회)
| 지표 | 계산 |
|---|---|
| 주간 진행률 | 반, 주차별: 기록 입력 학생 / 출석 학생, 승인 / 초안 대상, 내보냄 여부, 발송 완료 여부 |
| 작성에서 승인까지 | `approved_at - created_at` 중앙값 (시간 단위), 수업일에서 승인까지 걸린 날 |
| 작성 분량 | 코멘트 평균 글자 수, 문장 모음 문장을 거의 그대로 쓴 비율(편집 거리 기준) |
| 검사 경고 유형 | issues의 code별 개수 |
| 열람률 | 내보낸 행 중 열람된 링크 비율, 처음 열람까지 걸린 시간 중앙값 |
| 반 학습 통계 | 반별 어휘 평균 추이, 과제 완료율 추이 (**관리자 화면 전용, 학부모 화면에 쓰지 않음**) |
- `editDistance(a, b)`는 `src/lib/text-diff.ts` (단위 테스트). Phase 9의 AI 초안 수정률에도 쓴다
- 모든 조회는 scope (지점장은 자기 지점)

## 3. 화면
| 라우트 | 권한 | 내용 |
|---|---|---|
| `/admin` | hq, branch_manager | 이번 주 반별 진행 표 (기록, 승인, 내보냄, 발송, 열람률), 경고(검증 경고 남은 반, 발송 안 된 반) |
| `/admin/quality` | hq, branch_manager | 강사별 작성에서 승인까지 시간, 작성 분량, 문장 모음 사용률, 검사 경고 유형 막대(SVG) |
| `/admin/stats` | hq, branch_manager | 반별 어휘 평균, 과제 완료율 추이 그래프 |
| `/admin/settings` | hq (지점장은 보기만) | 기능 스위치(음성 메모), 금지 표현 목록과 문장 모음(읽기 전용) |
| `/admin/audit` | hq | 감사 로그 표 (기간, 행위, 대상 종류 필터). summary만 보임 |
- 관리자 메뉴: 현황, 품질, 통계, 설정, 감사 로그 추가
- 그래프는 서버에서 그린 SVG (라이브러리 없이, 시안 월간 그래프와 같은 방식)

## 4. 테스트
| 테스트 | 확인 |
|---|---|
| `src/lib/text-diff.test.ts` | 같음 0, 전부 다름, 한글 |
| `src/server/quality/metrics.test.ts` (PGlite) | 지표 계산값, 지점장 범위 |
| `src/server/settings/settings.test.ts` | 지점장 변경 거부, 모르는 키 거부, audit |
| `tests/e2e/admin.spec.ts` | 본사가 음성 메모 스위치를 켜면 수업 기록 화면에 버튼이 생김 |

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | `/db-change`: app_settings | 적용, 되돌리기 |
| 2 | settings 모듈 + 테스트 | `settings.test.ts` |
| 3 | text-diff, quality 지표 + 테스트 | `metrics.test.ts` |
| 4 | 현황, 품질, 통계 화면 | `/ui-check` (PC 1366px) |
| 5 | 설정, 감사 로그 화면 | `/ui-check` |
| 6 | e2e, 점검 에이전트(scope) | `/phase-close` |

## 완료 기준
- 본사 계정으로 두 지점 진행 현황 비교, 지점장 계정은 자기 지점만
- 기능 스위치 변경이 화면에 바로 반영되고 audit에 남음

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 강사별 지표를 지점장도 보나 | 본다 (자기 지점 강사만) | 기본값, 원장 확인 권장 |
