# 아키텍처

## 한 장 요약
```
[강사 브라우저] ──Server Actions──▶ src/app/(teacher)/t ──▶ src/server/<모듈> ──▶ src/server/db ──▶ Postgres
                                                              │
                    (Phase 9 선택) intelligence ──▶ llm ──▶ Anthropic API (이름 없는 입력만)
                                                              │
[학부모 휴대폰] ──토큰 링크──▶ src/app/r/[token] ──▶ server/report (approved만) ──▶ 서명 URL 사진
                                                              │
[클래스데이] ◀──엑셀 업로드(사람)── server/export
[스펙트럼 저장소] ──읽기 전용 API──▶ server/spectrum (Phase 7)
```

## 스택
TypeScript(strict), Next.js App Router, Vercel, Postgres(Supabase, 스펙트럼과 다른 프로젝트), Drizzle, Zod, Vitest, Playwright, Anthropic TypeScript SDK(Structured Outputs), pnpm. CSS Modules + `src/styles/tokens.css`.

## 의존 방향 (가드 테스트가 검사)
| 이 폴더는 | 가져다 쓸 수 있음 | 가져다 쓰면 안 됨 |
|---|---|---|
| `src/components/**` | `src/lib`, 다른 components, 타입 | `src/server/**` |
| `src/app/**` | `src/server/<모듈>` 공개 함수, components, lib | `src/server/db` 직접, `src/server/llm` 직접 |
| `src/server/<모듈>` | `src/server/db`, `src/server/auth`, `src/lib`, config 로더 | `src/app`, `src/components` |
| `src/server/intelligence` | `src/server/llm`, analytics(숫자 확인용) | `roster`의 이름 필드 (`toAiInput` 거쳐서만) |
| `src/server/llm` | SDK, `ai_runs` 기록 | 다른 업무 모듈 |
| `src/lib/**` | 없음 (순수 함수) | `src/server/**`, Node 전용 API |

## 모듈별 책임
| 모듈 | 책임 | Phase |
|---|---|---|
| `auth` | 세션, `requireRole`, `scopeFor(user)` → `{ branchIds, classIds }` | 1 |
| `org` | 지점, 직원, 담당 반 | 1 |
| `audit` | `audit(actor, action, target, summary)` | 1 |
| `roster` | 학생, 반, 수강, 보호자, 명단 엑셀 | 2 |
| `lessons` | 주차, 수업 기록 | 3 |
| `assessments`, `assignments` | 성적, 과제, 완료 체크 | 3 |
| `feedback` | 주간 피드백 작성, 검사, 호칭 치환, 승인 | 4 |
| `monthly` | 월간 리포트 준비(스냅숏), 작성, 승인 | 7 |
| `intelligence` | (선택) AI 입력 만들기(이름 가리기), 초안 생성, AI 검사 | 9 |
| `llm` | (선택) SDK 호출, 캐싱, 재사용, 비용 한도, `ai_runs` | 9 |
| `media` | 직접 업로드, sharp 처리(회전, 메타데이터 제거), 서명 URL. (선택) 손글씨 인식 | 5, 9 |
| `report` | 주간, 월간 리포트 데이터 조립, 토큰 링크 | 5, 7 |
| `export` | 클래스데이 엑셀, 발송 이력 | 5 |
| `quality` | 진행률, 수정률, 검증 실패 유형, 열람률, 비용 | 6 |
| `settings` | `app_settings` 읽기, 쓰기 (프롬프트 버전, 비용 한도, 기능 스위치) | 6 |
| `analytics` | 성취도, 완료율, 월간 집계 (순수 함수) | 3, 7 |
| `spectrum` | 스펙트럼 결과 요약 읽기 (HTTP, 읽기 전용) | 7 |

## 설정
- `config/cosmo/*.json`은 시작할 때 `src/server/config`가 Zod로 검증한다. 잘못되면 시작 실패
- 관리자가 화면에서 바꾸는 값(프롬프트 버전, 비용 한도, 기능 스위치)은 `app_settings`. 행이 없으면 config와 env 값
- 환경 변수는 `.env.example`에 모두 적고 `src/server/env.ts`에서 Zod로 검증한다

## 테스트 층
| 층 | 위치 | 무엇 |
|---|---|---|
| 단위 | `src/**/*.test.ts` | 계산, 호칭, 검증, 엑셀 행 만들기 |
| 가드 | `tests/guards/` | 개인정보, scope, approved만, 발송 API 없음, 의존 방향 |
| e2e | `tests/e2e/` | 강사 한 주 흐름, 리포트 열기, 인쇄 넘침 |
| eval | `eval/` | (Phase 9) AI 초안 품질 (비용 발생, 수동 실행) |
