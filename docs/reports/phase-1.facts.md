# Phase 1 사실 모음 (자동 생성, 2026-12-14)

- 설계: docs/plan/phases/phase-1-auth.md
- 브랜치: phase-1/auth | 기준: origin/main | 시작: 2026-12-14 02:09
- 커밋 40개, 바뀐 파일 84개

## 커밋
- f229d6a fix(e2e): 로컬 Supabase 메일 OTP max_frequency를 1ms로 낮춤
- c1cb924 chore(phase-1): 체크포인트
- 80aa87f test(auth): e2e 로그인, 역할별 메뉴, 404, 비활성 계정 확인 (작업 13)
- add2430 chore(phase-1): 체크포인트 - 작업 13 조사 완료
- 941ed85 feat(admin): 지점, 직원 화면 db 인자 정리 (작업 12)
- f4b6e2f chore(phase-1): 체크포인트 - 작업 12 진행 중 (지점/직원 화면)
- 37ee627 chore(phase-1): 체크포인트
- 396d452 chore(phase-1): 작업 10, 11 완료 기록
- ff4c749 feat(admin): 관리자 셸(사이드바, 상단 이름/로그아웃)
- 6e3a2c3 chore(phase-1): 체크포인트
- 87eb5d7 feat(teacher): 강사 셸(사이드바, 상단 이름/로그아웃)
- d4006a9 chore(phase-1): 체크포인트
- bc7077f chore(phase-1): 작업 9 완료 기록
- 367e6a5 feat(auth): 로그인 화면 추가
- 3a7b03b chore(harness): 조사만 하다 끝나는 세션 반복 막기, 작업 9를 셋으로 나눔
- 4e02863 chore(phase-1): 체크포인트
- ee180fb chore(phase-1): 체크포인트
- bd281c0 chore(phase-1): 체크포인트
- 5ffea22 chore(phase-1): 체크포인트
- 9726723 chore(phase-1): 체크포인트
- a4039f7 feat(org): 지점/직원 조회와 Server Actions
- 65faba7 chore(phase-1): 체크포인트
- d8447fe feat(auth): create-admin 스크립트
- 2fdaf90 feat(auth): Supabase 클라이언트, 세션, 로그인 액션, 콜백
- 052504a chore(phase-1): 체크포인트 - 세션 종료
- 223bbd0 chore(phase-1): 체크포인트 - 작업 6 WIP (Supabase 클라이언트, 세션, 로그인, 콜백)
- e31a42f chore(phase-1): 체크포인트
- 5508c40 chore(phase-1): 체크포인트
- 44d6166 chore(phase-1): 체크포인트
- ca53cd8 feat(config): config 스키마와 로더 추가
- 54c4e6e chore(phase-1): 체크포인트
- 303e457 chore(phase-1): 체크포인트
- 1bdde8c feat(audit): audit 모듈과 AuditAction 목록 추가
- 2708e81 chore(phase-1): 체크포인트
- f6d975b feat(auth): auth/types, scope.ts와 scope.test.ts 추가
- 316242b chore(phase-1): 체크포인트
- 7a8e7b3 feat(db): branches, staff, audit_logs 테이블 추가
- b7a2b2e feat(supabase): 로컬 Supabase 초기화
- 10eb84f chore(phase-1): 실행 시작
- 058898e chore(phase-0): PR #9 병합 반영, 상태 파일 갱신

## 바뀐 파일 (폴더별)
| 폴더 | 파일 수 |
|---|---|
| .claude/budget.json | 1 |
| .claude/hooks | 2 |
| .claude/rules | 1 |
| .env.example | 1 |
| .github/workflows | 1 |
| AGENTS.md | 1 |
| docs/plan | 1 |
| docs/progress.md | 1 |
| docs/runs | 3 |
| docs/spec | 1 |
| drizzle.config.ts | 1 |
| drizzle/0000_org.sql | 1 |
| drizzle/down | 1 |
| drizzle/meta | 2 |
| package.json | 1 |
| playwright.config.ts | 1 |
| pnpm-lock.yaml | 1 |
| pnpm-workspace.yaml | 1 |
| scripts/agent | 2 |
| scripts/create-admin.ts | 1 |
| src/app | 15 |
| src/components | 7 |
| src/proxy.ts | 1 |
| src/server | 26 |
| supabase/.gitignore | 1 |
| supabase/README.md | 1 |
| supabase/config.jsonc | 1 |
| tests/e2e | 5 |
| vitest.config.ts | 1 |
| vitest.server-only-stub.ts | 1 |

## 마이그레이션
- drizzle/0000_org.sql (down 있음)

## 마지막 verify
- typecheck: pass
- lint: pass
- test: pass (55 passed)
- test:guards: pass (13 passed | 2 skipped)
- check:copy: pass
- build: pass
- test:e2e: pass (7 passed)

## 완료 기준 (설계 문서에서, 결과는 에이전트가 채움)
- 역할 3종 계정이 로그인해 각자 다른 메뉴를 봄
- 강사가 `/admin` 주소로 들어가면 404, 지점장 직원 목록에는 자기 지점만
- 비활성 계정은 로그인 링크를 눌러도 들어오지 못함
- 역할 변경, 비활성이 audit_logs에 남음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 02:09 | 2026-12-14 02:17 | 한도 | 1, 2 |
| 2 | 2026-12-14 02:19 | 2026-12-14 02:24 | 한도 | 3 |
| 3 | 2026-12-14 02:30 | 2026-12-14 02:34 | 한도 | 4 |
| 4 | 2026-12-14 02:35 | 2026-12-14 02:38 | 한도 | 5 |
| 5 | 2026-12-14 02:41 | 2026-12-14 02:47 | 컨텍스트 한도 (약 149k/stop 140k) |  |
| 6 | 2026-12-14 02:48 | 2026-12-14 02:53 | 작업 완료 | 6, 7 |
| 7 | 2026-12-14 03:08 | 2026-12-14 03:14 | 한도 | 8 |
| 8 | 2026-12-14 03:16 | 2026-12-14 03:17 | 한도 |  |
| 9 | 2026-12-14 03:17 | 2026-12-14 03:19 | 한도 |  |
| 10 | 2026-12-14 03:21 | 2026-12-14 03:22 | 한도 |  |
| 11 | 2026-12-14 03:22 | 2026-12-14 03:24 | 한도 |  |
| 12 | 2026-12-14 04:39 | 2026-12-14 04:44 | 작업 완료 | 9 |
| 13 | 2026-12-14 04:45 | 2026-12-14 04:50 | 한도 |  |
| 14 | 2026-12-14 04:52 | 2026-12-14 04:57 | 한도 | 10, 11 |
| 15 | 2026-12-14 04:59 | 2026-12-14 05:13 | 한도 | 12 |
| 16 | 2026-12-14 05:14 | 2026-12-14 05:20 | 한도 | 13 |
| 17 | 2026-12-14 05:22 |  |  |  |

## 멈춤 항목 답
# Phase 1 멈춤 항목 답

- 운영 로그인 메일 발송: 외부 SMTP(Resend)를 Supabase Auth에 연결한다 (기본값 제안대로, 2026-12-14 사용자 답)
