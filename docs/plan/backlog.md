# 백로그 (지금 만들지 않음)

한 줄씩 적는다: `- [제안한 Phase] 내용 (이유)`

- [이후] 알림톡, 예약 발송, 대체 발송, 지점별 발신번호: SOLAPI (ADR 0002)
- [이후] 다중 학원, 브랜드 바꾸기, 구독 과금
- [이후] 분기 성장 책자 PDF (월간 3개 + 대표작 + 분기 총평)
- [이후] `changeRole`에 지점 지정을 함께 받아 본사 계정을 지점이 있는 역할로 내리는 것을 지원 (Phase 1: 본사→타 역할 전환은 현재 항상 거부)
- [운영 전, Phase 5 배포 전] `roster_imports`가 `preview` 상태로 확인/취소 없이 남으면 일정 시간 뒤 자동으로 `cancelled` 처리해 `rows`/`mapping`의 PII를 지우는 정리 작업 (Phase 2: 현재는 담당자가 확인하거나 취소해야만 지워짐)
- [이후] `courseWarnings`(`src/server/roster/import/preview.ts`) 재설계: 지금은 같은 `name`(시간 뺀 과정명)에 `classdayLabel`이 여럿이면 경고하는데, 같은 반이 요일만 다르게 두 번 열리는 정상 경우에도 경고가 뜬다. "같은 반, 다른 표기"를 잡으려면 표기 유사도(띄어쓰기, 특수문자)로 비교해야 하는데 기준을 아직 안 정함 (spec-checker 2026-12-15 지적)
- [이후] `tests/guards/fake-data-only.test.ts`가 전화번호 패턴만 검사하고 이름은 검사하지 않음. `fixtures/classday/classday-roster-sat-10_00-13_00.sample.xlsx`의 "김민준"처럼 같은 파일의 다른 레코드("김가짜", "오가짜")와 달리 실제로 있을 법한 이름이 섞여 들어가도 가드가 못 잡는다. 이름도 "가짜" 패턴인지 검사하도록 가드를 넓히거나, fixtures 이름 전체를 패턴으로 통일 (pii-auditor 2026-12-15 지적, 낮은 심각도 — 특정 개인을 가리키지 않아 실제 PII 유출은 아님)
- [이후] `/t/students`에 지점장·본사용 "명단 양식 받기"/"엑셀로 명단 올리기" 버튼이 빠짐 (시안·`docs/spec/teacher-screens.md` 27행·`docs/plan/phases/phase-2-roster.md` 106행에 명시, 지점장·본사에게만 조건부 노출). "명단 양식"이 가리키는 실제 파일이 저장소에 없어(클래스데이 내보내기 형식을 그대로 받는 구조라 COSMO가 만드는 템플릿이 불명확) 버튼 추가 전에 "양식 받기"가 무엇을 내려받는지부터 설계가 필요. 버튼만 먼저 추가하고 /admin/roster-import로 연결하는 절충도 가능 (spec-checker 2026-12-15 지적)
- [이후] `tests/e2e/roster.spec.ts`의 "강사가 다른 반 학생 주소로 들어가면 404" 테스트가 실제로는 `/admin/students/[id]`의 역할 차단(`requireRole`)만 증명하고 scope 경계(담당 반 vs 다른 반) 자체는 증명하지 못함 — `/t/students`에는 학생별 상세 URL이 없어(드로어가 클라이언트 상태) 간접 테스트가 쓰임. scope 경계 로직 자체는 `src/server/auth/scope.test.ts`에서 단위 테스트로 맞게 검증됨. 강사가 접근 가능한 라우트에서 담당 반 vs 다른 반을 구분하는 e2e를 추가하거나 테스트 설명을 "역할 차단"으로 고칠 것 (spec-checker 2026-12-15 지적)
- [운영 전, Phase 5 배포 전] `previewRoster`가 학생명부 시간대(slot)를 파일명에서 못 읽어 확인 화면을 띄우는 동안, `roster_imports.mapping`에 학생 메모·전화번호 등 `ignoreColumns` 원본이 파싱된 그대로 저장됨(`src/server/roster/import/preview.ts:199-213`). `confirmRosterSlot`에서 걸러진 뒤에만 지워짐 — "메모 열은 읽지 않는다" 원칙이 slot 확인 전 구간에는 완전히 지켜지지 않음. 방치된 preview 정리(위 항목, Phase 2)와 함께 다룰 것 (spec-checker 2026-12-15 지적)
- [이후] 상단 `ClassWeekBar`(쿠키 `cosmo_class` 기준 반 선택)와 `/t/students`의 자체 반 탭(`?classId=` 쿼리 기준)이 서로 다른 선택 상태를 가질 수 있다. Phase 3에서 상단 바가 추가되며 생긴 불일치 — `/t/students`가 쿠키를 읽거나 쓰도록 통일할지 결정 필요 (spec-checker 2026-12-16 지적)
- [이후] `StudentsTable`의 "상태"(재원/휴원/퇴원) 열이 시안·`docs/spec/teacher-screens.md`에 없음. Phase 2부터 있던 열로 Phase 3가 새로 만든 것은 아니지만 사유가 기록된 적이 없다 (spec-checker 2026-12-16 지적)
- [이후] "학부모에게 보이는 문장" 미리보기에 금지 표현을 빨간 글씨로 표시하는 기능(`docs/spec/teacher-screens.md` 59행, 시안 `hl()`)이 Phase 4에 없음. 지금은 같은 정보를 "자동 검사" 목록이 문장 전체가 아니라 걸린 표현만 콕 짚어 텍스트로 보여주고 있어 기능상 공백은 아니지만, 미리보기 안에서 바로 보이면 더 빠르다. `config.bannedPhrases`를 클라이언트로 내려야 해서(지금은 서버 전용) Phase 5 리포트 미리보기 작업과 함께 다루는 쪽이 비용이 적다 (spec-checker 2026-12-16 지적)
- [이후] `/t/review` 관련 scope 가드 테스트 부재: 다른 지점/다른 반의 `draftId`·`weekId`로 `approveAction`/`saveFeedbackAction`/`copyFromLastWeekAction`을 직접 불렀을 때 404로 막히는지 확인하는 `tests/guards/` 테스트가 없다. 수동 점검으로는 `assertClass`/`assertCanWriteClass` 의존 경로가 안전함을 확인했다(scope-auditor 2026-12-16) — 회귀를 막으려면 가드 테스트로 고정할 것
- [이후] `src/app/(teacher)/t/AGENTS.md`의 "모든 페이지는 `requireRole`과 `scopeFor`로"라는 규칙과 달리 `/t/review`, `/t/review/[weekId]`는 여러 역할(teacher/branch_manager/hq_admin)이 함께 쓰는 화면이라 `requireRole` 없이 `requireStaff()`만 쓴다(`scopeFor`가 테넌트 경계를 가르므로 안전은 함). 규칙 문서에 "여러 역할이 쓰는 화면" 예외를 한 줄 적어 문서와 구현을 맞출 것 (scope-auditor 2026-12-16 지적, 낮은 심각도)
- [이후] `phrase-bank.json`의 모든 문장이 금지 표현 없는지 확인하는 테스트가 설계 문서(`phase-4-feedback.md` 71행)는 `src/server/config/index.test.ts`를 가리키는데, 실제로는 `scripts/check-copy.mjs`(`pnpm check:copy`)에서만 검사한다. 기능은 `pnpm verify:fast`에 포함돼 매번 돌지만 테스트 위치가 설계 문서와 다르다 (spec-checker 2026-12-16 지적, 낮은 심각도)
- [이후] `revokeShareLink`(`src/server/report/tokens.ts`)는 `assertStudent`로 "현재 담당 반에 재원 중"만 통과시킨다. 학생이 전원·반 이동하면 링크를 처음 보낸 강사도 더 이상 그 링크를 취소할 수 없게 된다(만료까지는 살아있음). 지점장·본사 경로를 열거나 "한때 담당했던 학생"도 허용하도록 조건을 넓힐지 결정 필요 (scope-auditor 2026-12-16 지적, 중간 심각도 — 유출은 아니고 취소 가능 범위가 좁음)
