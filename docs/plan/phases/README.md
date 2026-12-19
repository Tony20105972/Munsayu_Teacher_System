# Phase 상세 설계

`../phases.md`(카드)를 함수, 테이블, 라우트 단위로 풀어 쓴 문서다. `/phase`는 카드와 이 문서를 함께 읽는다.

| Phase | 문서 | 끝나면 되는 것 |
|---|---|---|
| 0 | `phase-0-foundation.md` | 빈 앱이 뜨고 verify, CI가 초록색 |
| 1 | `phase-1-auth.md` | 역할별 로그인, scopeFor, 감사 로그, 직원과 지점 관리 |
| 2 | `phase-2-roster.md` | 학생, 반, 보호자, 명단 엑셀 가져오기 |
| 3 | `phase-3-lessons.md` | 수업 기록, 어휘 점수, 과제 체크 |
| 4 | `phase-4-feedback.md` | 주간 피드백 작성(문장 모음), 검사, 승인 |
| 5 | `phase-5-report-export.md` | 첨삭본 사진, 주간 리포트 링크, 클래스데이 엑셀 |
| 5.5 | `phase-5.5-qa.md` | 미리보기에서 시나리오 리허설, 안 되는 곳은 작게 고쳐 다시 돌림 (`docs/qa/`) |
| 6 | `phase-6-admin.md` | 관리자 진행 현황, 품질 지표, 설정, 감사 로그 |
| 7 | `phase-7-monthly.md` | 월간 리포트, A4 2쪽, 스펙트럼 연결 |
| 8 | `phase-8-inputs.md` | 음성 메모, 글 모음 |
| 9 (선택) | `phase-9-ai-assist.md` | AI 초안(주간, 월간), 손글씨 인식. 시작 조건이 정해졌을 때만 |

## 모든 Phase 공통 규칙
- 문서의 이름(테이블, 함수, 파일, 라우트)은 **그대로** 쓴다. 바꾸면 이 문서를 같은 커밋에서 고치고 이유를 진행표에 적는다
- 각 문서의 '작업 순서'가 `/phase`의 작업 목록이다 (`scripts/agent/preflight.mjs`가 표를 읽음)
- 사이에 끼운 Phase(5.5)는 앞뒤 번호 사이에서 실행된다. preflight는 바로 앞 번호의 Phase가 끝났는지 본다 (6은 5.5가 끝나야 시작)
- '정할 것' 표의 항목 중 **기본값**이 있는 것은 그대로 진행하고, **멈춤** 표시가 있는 것은 사용자에게 묻는다
- 함수 시그니처의 `Scope`, `Staff` 타입은 Phase 1 `src/server/auth/types.ts`에서 정의한다

## 공통 기술 선택 (Phase 0에서 고정)
| 항목 | 선택 | 이유 |
|---|---|---|
| 프레임워크 | Next.js App Router, 설치 시점 최신 안정판 | 스펙트럼과 같음 |
| DB | Supabase Postgres, 테이블은 **`app` 스키마** | `public`은 Supabase REST로 노출되므로 쓰지 않음 |
| ORM | Drizzle (`postgres` 드라이버), 마이그레이션 drizzle-kit | |
| 되돌리기 | 마이그레이션마다 손으로 쓴 `drizzle/down/NNNN.down.sql` + `scripts/db-rollback.mjs` | drizzle-kit에는 down이 없음 |
| 로컬 개발 | Supabase CLI (`supabase start`: Postgres, Auth, Storage, 메일 확인함) | 로그인과 사진까지 로컬에서 됨 |
| DB 테스트 | PGlite (메모리 Postgres) + 같은 마이그레이션 | Docker 없이 `pnpm test`에서 쿼리, scope 검증 |
| 인증 | Supabase Auth 이메일 매직 링크, `@supabase/ssr` | ADR 0006 |
| 저장소 | Supabase Storage 비공개 버킷, 서명 URL | |
| 이미지 | sharp (회전 보정, 리사이즈, WebP, 메타데이터 제거) | |
| 엑셀 | exceljs (원본 양식 복사 후 값 채우기) | |
| PDF | 브라우저 인쇄 (`@media print`), 서버 PDF 생성 없음 | 단순함 |
| 폼 | Server Actions + Zod + `useActionState` | |
| 스타일 | CSS Modules + `src/styles/tokens.css` | 시안 CSS를 거의 그대로 옮김 |
| 시간대 | DB는 `timestamptz`, 수업일은 `date`, 화면은 `Asia/Seoul` | `src/lib/date.ts` |
