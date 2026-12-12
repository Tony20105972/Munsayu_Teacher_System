# Phase 카드

- 기준: COSMO 플랫폼 개발계획서 v2.0 (2026-12-03). 원문은 `docs/plan/source/`에 넣는다
- 새 저장소로 분리(ADR 0001)하면서 바뀐 점: **Phase 0 추가**, Phase 1 인증을 새로 구축, Phase 7 스펙트럼 연동을 API 읽기로 변경
- 일정은 1인 개발과 코딩 에이전트 기준 추정치다. 실제 진행은 `docs/progress.md`에 적는다
- Phase 1~5가 끝나면 학생 관리 → AI 피드백 → 강사 검토 → 엑셀 발송 → 학부모 리포트가 한 바퀴 돈다
- **함수, 테이블, 라우트 단위 상세 설계는 `phases/phase-N-*.md`** (이 카드와 다르면 상세 설계가 최신)

## 모든 Phase 공통 완료 조건
- `pnpm verify` 통과 (typecheck, lint, test, guards, copy, build, e2e)
- 이 Phase의 마이그레이션 적용과 되돌리기 확인
- 바뀐 화면을 `/ui-check`로 시안과 비교
- `/phase-close` 실행, `docs/progress.md` 갱신

---

## Phase 0: 저장소 기반 (0.5일)
**만드는 것**
- `pnpm create next-app` (TypeScript strict, App Router, ESLint, `src/`), Tailwind는 쓰지 않고 CSS Modules + `src/styles/tokens.css` (시안의 색, 글자 크기 토큰)
- 의존성: drizzle-orm, drizzle-kit, postgres, zod, @anthropic-ai/sdk, server-only, vitest, @playwright/test, prettier
- `package.json` scripts: AGENTS.md 명령표의 모든 명령 (`verify`는 `node scripts/verify.mjs`, `check:copy`는 `node scripts/check-copy.mjs`, `screens`는 `node scripts/screens.mjs`)
- `vitest.config.ts`: `src/**/*.test.ts`. `test:guards`는 `vitest run tests/guards`, `test`는 가드를 뺀 단위 테스트
- `db:seed`: `fixtures/classday/`의 가짜 과정 현황, 학생명부로 지점 1, 반 4개, 학생 8명 (로컬 DB만, Phase 2부터)
- `src/server/llm/` 골격: `client.ts`(실제), `mock.ts`(테스트용), `cost.ts`(한도), `index.ts`(환경에 따라 선택)
- `.github/workflows/ci.yml`이 초록색

**완료 기준**
- `pnpm verify` 통과 (가드 테스트는 대상 파일이 없으면 건너뜀으로 통과)
- `pnpm screens`가 빈 홈 화면을 캡처함

## Phase 1: 기반, 인증, 권한, 조직 (3일)
**만드는 것**
- 데이터: `branches`, `staff`, `audit_logs` (`staff_class_assignments`는 반이 생기는 Phase 2)
- 인증: 직원 이메일 매직 링크 (ADR 0006, 임시), 세션, 비활성 계정 차단
- 권한: 역할 3종, `scopeFor(user)`, `requireRole()`, 라우트 미들웨어
- 화면: 강사 셸(왼쪽 메뉴, 상단 반과 주차 선택), 관리자 셸, 지점 관리, 직원 관리(초대, 역할, 담당 반, 비활성)
- 공통: `config/cosmo/` 로더(Zod 검증, 잘못되면 시작 실패), 오류 화면

**완료 기준**
- 역할 3종 계정이 각각 다른 메뉴와 데이터를 봄
- 강사가 관리자 주소로 들어가면 404 (다른 반 접근 차단은 Phase 2)
- 역할 변경이 audit 로그에 남음

**테스트:** `scopeFor` 역할별 결과, 미들웨어 차단, 비활성 계정 거부

## Phase 2: 학생, 반 관리 (3일)
**만드는 것**
- 데이터: `classes`, `staff_class_assignments`, `students`(`given_name` 포함), `enrollments`, `guardians`, `roster_imports`
- 클래스데이 명단 엑셀 가져오기: 열 매핑 → 미리보기(추가, 변경, 그대로, 오류) → 반영. 내보내기
- 화면: 반과 학생 목록, 학생 상세 서랍 (시안 '반과 학생')

**완료 기준**
- 강사가 다른 반 학생 주소로 들어가면 404
- 가짜 명단 30명 파일을 올려 미리보기와 반영이 됨, 같은 파일을 다시 올리면 '그대로'
- 이름에서 `given_name` 자동 분리, 강사가 고칠 수 있음

## Phase 3: 수업 기록, 성적, 과제 (4일)
**만드는 것**
- 데이터: `class_weeks`(주제, 설명, 함께 나눌 질문), `lesson_records`(출결, 관찰 메모), `assessments`, `assessment_results`(어휘, 독해, 논술), `assignments`(반 공통, 개별), `assignment_status`
- 화면: 수업 기록, 과제 관리 (시안 그대로). 음성 입력 버튼은 자리만 (Phase 8)

**완료 기준**
- 한 주 수업 기록을 휴대폰 390px에서 끝까지 입력할 수 있음
- 어휘 점수, 과제 완료 수가 테이블에서 계산됨 (수업 기록에 숫자를 따로 적지 않음)

## Phase 4: AI 주간 피드백 엔진 (5일)
**만드는 것**
- `src/server/intelligence/` 전체 (하위 AGENTS.md), `prompts/feedback_v1.md`
- 데이터: `feedback_drafts`(draft_*, final_*, status, issues), `ai_runs`
- 화면: AI 피드백 검토 (시안: 학생 목록, 원문 메모, 초안 편집, 호칭 미리보기, 자동 검증, 문자 미리보기)

**완료 기준**
- 반 6명 일괄 생성, 검증 실패는 승인 버튼이 꺼짐
- `pnpm eval -- --cases eval/cases/feedback.sample.jsonl` 결과: 한도 초과 0, 다른 숫자 0, 금지 표현 0, 실명 0
- 같은 입력으로 다시 생성하면 API를 부르지 않음 (캐시)

## Phase 5: 리포트 출력과 발송 연동 (4일)
**만드는 것**
- 데이터: `share_links`, `export_batches`, `export_rows`, `report_media`(리포트에 넣을 사진 선택)
- `/r/[token]` 주간 페이지 (하위 AGENTS.md, 시안 주간): 숫자 칸, 수업, 강점과 보완점, 코멘트, **이번 주 글쓰기(초고, 첨삭, 고쳐 쓴 글)**, **수업 자료 갤러리**, 함께 나눌 질문, 확대 보기
- 클래스데이 엑셀: 원본 양식 복사 방식, 열 매핑은 `config/cosmo/classday-export.json`
- 화면: 내보내기와 발송 (승인 수, 제외 대상, 내려받기, 체크리스트, 발송 완료, 중복 경고, 이력)
- 사진은 Phase 5에서 **업로드만** 먼저 만든다 (화면 '원고와 사진', 저장소는 비공개 버킷 + 서명 URL)

**완료 기준**
- 엑셀 → 클래스데이 업로드 → 내 휴대폰 LMS 수신 → 링크로 리포트 열림 → 열람 기록 확인
- 카카오톡 인앱 브라우저에서 사진 확대 보기가 됨
- 링크 미리보기에 이름과 점수가 없음

## Phase 6: 관리자: 피드백, 품질, AI 설정, 통계 (5일)
- 지점별 피드백 진행 현황, 승인까지 걸린 시간, 강사 수정률(draft와 final 차이), 검증 실패 유형
- AI 설정: 사용 프롬프트 버전 선택, 일일 비용 한도, 금지 표현 목록 보기
- 주간 열람률

**완료 기준:** 본사 계정으로 두 지점 비교, 지점장 계정은 자기 지점만

## Phase 7: 성장 분석, 월간 리포트, 스펙트럼 연동 (8일)
- 월간 집계(`monthly_reports.stats` 스냅숏), 월간 총평 AI(`prompts/monthly_v1.md`), 월간 검토 화면(이달의 글 고르기 포함)
- 월간 페이지 + A4 인쇄 2쪽 (시안 월간, A4 PDF)
- 스펙트럼 연동: **스펙트럼 저장소에 읽기 전용 API를 요청**해서 결과 요약을 읽는다 (ADR 0005). 학생 연결은 강사가 후보에서 확정

**완료 기준:** 4주 기록으로 월간 페이지와 PDF 2쪽이 넘침 없이 나옴, 기록 1주 이하면 그래프 숨김

## Phase 8: 입력 고도화 (10일 이상)
- 음성 메모 → 글 (STT), 손글씨 인식(VLM, 별도 진행 중인 손글씨 작업 결과를 보고 붙임), 글쓰기 포트폴리오 누적 화면

**완료 기준:** 각 기능을 끄고 켤 수 있고, 꺼도 Phase 1~7이 그대로 동작

## 이후 (만들지 않음, `backlog.md`)
다중 학원, 브랜드 바꾸기, 구독 과금, 알림톡과 직접 발송(SOLAPI), 분기 성장 책자
