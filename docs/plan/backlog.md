# 백로그 (지금 만들지 않음)

한 줄씩 적는다: `- [제안한 Phase] 내용 (이유)`

- [이후] 알림톡, 예약 발송, 대체 발송, 지점별 발신번호: SOLAPI (ADR 0002)
- [이후] 다중 학원, 브랜드 바꾸기, 구독 과금
- [이후] 분기 성장 책자 PDF (월간 3개 + 대표작 + 분기 총평)
- [이후] `changeRole`에 지점 지정을 함께 받아 본사 계정을 지점이 있는 역할로 내리는 것을 지원 (Phase 1: 본사→타 역할 전환은 현재 항상 거부)
- [운영 전, Phase 5 배포 전] `roster_imports`가 `preview` 상태로 확인/취소 없이 남으면 일정 시간 뒤 자동으로 `cancelled` 처리해 `rows`/`mapping`의 PII를 지우는 정리 작업 (Phase 2: 현재는 담당자가 확인하거나 취소해야만 지워짐)
- [이후] `tests/guards/fake-data-only.test.ts`가 전화번호 패턴만 검사하고 이름은 검사하지 않는다(`.xlsx`는 바이너리라 애초에 이 가드의 스캔 대상도 아님). `fixtures/roster/*.sample.xlsx`의 이름(김민준, 이서연 등)은 전부 패턴 없이 실제로 있을 법한 이름이라 가드가 못 잡는, 더 넓어진 틈이다. 이름도 "가짜" 패턴인지 검사하도록 가드를 넓히거나(바이너리 포함), fixtures 이름 전체를 패턴으로 통일 (pii-auditor 2026-12-15 지적, roster-import-simple 2026-12-17 재확인, 낮은 심각도 — 특정 개인을 가리키지 않아 실제 PII 유출은 아님)
- [이후] `/t/students`에 "명단 양식 받기"(빈 엑셀 템플릿 내려받기) 버튼이 빠짐. roster-import-simple(2026-12-17)로 클래스데이 양식 의존은 없어져 이제 어떤 xlsx/xls/csv든 올릴 수 있지만, "양식 받기"가 정확히 어떤 열 구성의 빈 파일을 내려주면 좋을지(이름/전화 열만? 예시 포함?)는 아직 안 정함 (spec-checker 2026-12-15 지적, ADR 0013으로 올리기 부분은 해결)
- [이후] 상단 `ClassWeekBar`(쿠키 `cosmo_class` 기준 반 선택)와 `/t/students`의 자체 반 탭(`?classId=` 쿼리 기준)이 서로 다른 선택 상태를 가질 수 있다. Phase 3에서 상단 바가 추가되며 생긴 불일치 — `/t/students`가 쿠키를 읽거나 쓰도록 통일할지 결정 필요 (spec-checker 2026-12-16 지적)
- [이후] `StudentsTable`의 "상태"(재원/휴원/퇴원) 열이 시안·`docs/spec/teacher-screens.md`에 없음. Phase 2부터 있던 열로 Phase 3가 새로 만든 것은 아니지만 사유가 기록된 적이 없다 (spec-checker 2026-12-16 지적)
- [이후] "학부모에게 보이는 문장" 미리보기에 금지 표현을 빨간 글씨로 표시하는 기능(`docs/spec/teacher-screens.md` 59행, 시안 `hl()`)이 Phase 4에 없음. 지금은 같은 정보를 "자동 검사" 목록이 문장 전체가 아니라 걸린 표현만 콕 짚어 텍스트로 보여주고 있어 기능상 공백은 아니지만, 미리보기 안에서 바로 보이면 더 빠르다. `config.bannedPhrases`를 클라이언트로 내려야 해서(지금은 서버 전용) Phase 5 리포트 미리보기 작업과 함께 다루는 쪽이 비용이 적다 (spec-checker 2026-12-16 지적)
- [이후] `/t/review` 관련 scope 가드 테스트 부재: 다른 지점/다른 반의 `draftId`·`weekId`로 `approveAction`/`saveFeedbackAction`/`copyFromLastWeekAction`을 직접 불렀을 때 404로 막히는지 확인하는 `tests/guards/` 테스트가 없다. 수동 점검으로는 `assertClass`/`assertCanWriteClass` 의존 경로가 안전함을 확인했다(scope-auditor 2026-12-16) — 회귀를 막으려면 가드 테스트로 고정할 것
- [이후] `src/app/(teacher)/t/AGENTS.md`의 "모든 페이지는 `requireRole`과 `scopeFor`로"라는 규칙과 달리 `/t/review`, `/t/review/[weekId]`는 여러 역할(teacher/branch_manager/hq_admin)이 함께 쓰는 화면이라 `requireRole` 없이 `requireStaff()`만 쓴다(`scopeFor`가 테넌트 경계를 가르므로 안전은 함). 규칙 문서에 "여러 역할이 쓰는 화면" 예외를 한 줄 적어 문서와 구현을 맞출 것 (scope-auditor 2026-12-16 지적, 낮은 심각도)
- [이후] `phrase-bank.json`의 모든 문장이 금지 표현 없는지 확인하는 테스트가 설계 문서(`phase-4-feedback.md` 71행)는 `src/server/config/index.test.ts`를 가리키는데, 실제로는 `scripts/check-copy.mjs`(`pnpm check:copy`)에서만 검사한다. 기능은 `pnpm verify:fast`에 포함돼 매번 돌지만 테스트 위치가 설계 문서와 다르다 (spec-checker 2026-12-16 지적, 낮은 심각도)
- [이후] `revokeShareLink`(`src/server/report/tokens.ts`)는 `assertStudent`로 "현재 담당 반에 재원 중"만 통과시킨다. 학생이 전원·반 이동하면 링크를 처음 보낸 강사도 더 이상 그 링크를 취소할 수 없게 된다(만료까지는 살아있음). 지점장·본사 경로를 열거나 "한때 담당했던 학생"도 허용하도록 조건을 넓힐지 결정 필요 (scope-auditor 2026-12-16 지적, 중간 심각도 — 유출은 아니고 취소 가능 범위가 좁음)
- [운영 시작 전] 운영용 Supabase 프로젝트를 서울 지역에 새로 만들고 Vercel Production 변수를 옮긴다. 지금 프로젝트는 미리보기와 점검용으로 남긴다 (2026-12-17: 운영 시작 전까지 운영과 미리보기가 같은 DB를 씀, `docs/plan/phases/phase-5.5-qa.md`)
- [Phase 6] `revokeShareLink`(`src/server/report/tokens.ts`)를 호출하는 화면이 어디에도 없다 — 서버 함수와 audit 로깅은 이미 있는데 `/t/send`나 admin 어느 화면에도 "링크 취소" 버튼/서버 액션이 연결돼 있지 않아, 강사가 실수로 보낸 링크를 production에서 끊을 방법이 지금은 없다 (BUG-011, QA-S03 점검 중 발견, 중간 심각도 — 18행의 scope 범위 논의보다 먼저, 애초에 부르는 곳이 없다는 더 근본적인 공백)
- [운영 시작 전] Phase 5.5 점검 데이터 비우기: 화면의 삭제 기능으로 한다 (관리자 직원 목록, 반, 학생 선택 삭제). 정리 스크립트(`qa:wipe`)는 만들었다가 사용자 요청으로 뺐다 (2026-12-19). 같은 때 사람 확인 H01~H04, S05 재확인, S02/S03 회귀, 점검 에이전트 4개 (`docs/reports/phase-5.5.md` 7절)
- [이후] 미들웨어(`proxy.ts`)가 요청마다 Supabase Auth `getUser`를 네트워크로 불러, 링크 미리 불러오기와 병렬 점검 때 초당 수십 건이 나간다. 서명 토큰을 서버에서 확인하는 방식(예: getClaims)으로 줄일지 검토. 로그인 처리 방식이 바뀌므로 따로 결정 (2026-12-19)
- [지켜볼 것] 요청 멈춤은 원인(postgres.js 파이프라이닝 + Supavisor)을 찾아 고침 (ADR 0015, 2026-12-19). 남은 위험: Fluid 정지 뒤 죽은 연결 재사용. 로그에 `slow-request`가 다시 찍히면 `pg` + `attachDatabasePool`로 교체
- [운영 시작 전] DB 구성 개편: 운영용 Supabase 분리(서울, Pro: 일시 정지 없음, 일일 백업), Vercel 함수 지역 icn1, 앱 전용 DB 역할 `cosmo_app`(app 스키마 읽기·쓰기만, statement_timeout 10초, lock_timeout 5초, idle_in_transaction_session_timeout 30초)과 마이그레이션 역할 분리, 마이그레이션·시드는 Session 풀러용 변수 따로 (2026-12-19 제안)
- [사진] 첨삭본 스캔 이후: 손가락 지우기(AI 필요), 휘어진 공책 펴기(곡면 보정)는 필요할 때. 스캔 카메라와 모서리 고치기, 자동 촬영, 흐림 검사는 2026-12-21 (`src/lib/scan.ts`, `src/components/teacher/scan/`). 실제 휴대폰에서 자동 촬영 선명도 기준(SHARP_FLOOR)을 맞춰 볼 것
- [사진] 원고지 펴기 실제 사진 확인: `pnpm scan:eval -- <사진>`으로 곧음, 간격, 선명도 지표를 모아 기준(MIN_BEND, 곡면 차수)을 맞출 것. 칸 없는 줄 공책, 두 쪽 펼친 책, 휴대폰 처리 시간(1~2초 예상)도 확인
