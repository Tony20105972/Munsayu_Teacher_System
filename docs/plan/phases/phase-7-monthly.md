# Phase 7: 월간 성장 리포트, A4 2쪽, 스펙트럼 연결 (7~8일)

## 목표
한 달의 승인된 주간 기록으로 월간 리포트를 만든다. 숫자와 그래프는 코드가 계산하고, 한 달의 흐름은 승인된 주간 강점과 보완을 모아 보여 주고, **총평과 다음 달 방향은 강사가 직접 쓴다** (AI 초안은 Phase 9). 이달의 글(대표작)이 링크 페이지와 A4 2쪽에 들어간다. 스펙트럼 결과를 연결한다.

## 하지 않는 것
분기 성장 책자 (이후). 스펙트럼 결과 저장 (읽기만).

## 1. 테이블 (`src/server/db/schema/monthly.ts`)
```ts
monthly_reports: id, student_id → students, class_id → classes, month text not null ('2026-12'),
                 stats jsonb not null,     -- 스냅숏 (2절 MonthlyStats)
                 timeline jsonb not null,  -- 그 달 승인된 주간 강점, 보완 [{ date, strength, improve }] (원문 그대로)
                 final_summary text not null default '', final_next text not null default '',  -- 강사가 씀
                 issues jsonb default '[]', best_media_id → media_assets null,
                 best_note text null,      -- '고쳐 쓴 뒤 달라진 점' (강사 입력, 학부모에게 보임)
                 status text check in ('draft','needs_fix','approved'),
                 written_by → staff, approved_by → staff null, approved_at null, created_at, updated_at
                 unique (student_id, class_id, month)
```
- share_links의 `target_type = 'monthly'`, export_batches의 `kind = 'monthly'`는 Phase 5 테이블 그대로 쓴다
- 마이그레이션 `0007_monthly` + down

## 2. 월간 집계 (`src/server/analytics/monthly.ts`, 순수 함수)
```ts
type MonthlyStats = {
  weeks: { date: string; attendance: 'present' | 'late' | 'absent' | null; vocabPercent: number | null; homeworkDone: number; homeworkTotal: number }[];
  vocabAvg: number | null;          // 어휘 기록 있는 주의 평균, 반올림
  homeworkRate: number | null;      // 과제 done 합 / 전체 합 × 100
  recordWeeks: number;              // 결석이 아니고 기록이 있는 주 수
  trend: { kind: 'up' | 'same' | 'down' | 'none'; from: number | null; to: number | null };
  fewRecords: boolean;              // recordWeeks < config.reportSections.minRecordWeeksForTrend
};
buildMonthlyStats(weeks): MonthlyStats
```
- 추이: 첫 기록 주와 마지막 기록 주의 어휘 %. 차이 3%p 이상 up, -3%p 이하 down, 그 사이 same
- 문장은 `config.messageFormat.compare.monthUp/monthSame/monthDown`, 기록 적으면 `empty.fewMonthlyRecords`

## 3. 월간 작성과 승인 (`src/server/monthly/`)
| 파일 | 내용 |
|---|---|
| `prepare.ts` | `prepareMonth(scope, classId, month)`: 그 달 승인된 주간이 1개 이상인 학생마다 `monthly_reports` 행을 만들고 stats, timeline 스냅숏 저장 (이미 있으면 승인 전인 것만 스냅숏 갱신). 강사가 '이번 달 리포트 준비'를 누를 때 |
| `actions.ts` | `saveMonthly(reportId, { summary, next, bestNote })` (자동 저장, 검사), `approveMonthly`, `unapproveMonthly`, `setBestMedia(reportId, assetId)` (그 학생, 그 달 첨삭본만). 모두 audit (`monthly.*`) |
- 검사는 Phase 4 `validateFeedback` 재사용 (한도 `monthlySummary`, `monthlyNext`)
- 총평 칸 옆에 **그 달 주간 강점과 보완 목록**을 보여 줘서 보고 쓰게 한다. 문장 모음(`phrase-bank.json`)의 `monthlyNext` 분류에서 다음 달 방향을 고를 수 있다

## 4. 월간 리포트 데이터와 화면
### `src/server/report/monthly.ts`
`MonthlyReportView`: header(기간 "2026년 12월 5일 ~ 12월 26일 (4주)"), kpis 3개, vocabTrend(점, 문장), homeworkBars, timeline(마지막 주 강조), bestWriting(초고, 첨삭, 고쳐 쓴 글 + 첨삭 원문 + "고쳐 쓴 뒤 달라진 점"은 **강사 입력 칸**), monthWritings(그 달 첨삭본 고쳐 쓴 글 썸네일, 없으면 첨삭), summary, next, spectrum(연결돼 있고 결과가 있을 때), footer.
- `getMonthlyByToken(token)`, `getMonthlyPreview(scope, reportId)`: Phase 5 주간과 같은 규칙 (approved만, 만료, 고치는 중)

### 컴포넌트 추가 (`src/components/report/`)
`VocabTrendChart`(서버 SVG, `role="img"`와 값 읽어 주는 `aria-label`), `HomeworkBars`, `MonthTimeline`, `BestWriting`(WritingSection 재사용 + 모아 보기), `SpectrumLink`, `PrintButton`(클라이언트, `window.print()`)

### 인쇄 (`monthly-print.module.css`, 사양 8절)
- 1쪽: 머리말(이름 왼쪽, 지점과 기간 오른쪽) → 숫자 칸 3개 → 2열(그래프와 과제 | 한 달의 흐름) → 2열(총평 | 다음 달과 스펙트럼)
- 2쪽 `break-before: page`: 글쓰기 포트폴리오 (대표작 2열 × 2줄, 첨삭 원문과 달라진 점, 모아 보기 4열, 꼬리말 "상담용 출력본입니다 ...")
- 인쇄용 구역은 화면에서 숨김(`print-only`), 화면용 탭과 확대 보기는 인쇄에서 숨김. 대표작이 없으면 2쪽 없음
- 시안 `COSMO_월간리포트_시안.html`의 `@media print` CSS를 그대로 옮긴다

## 5. 강사 화면
| 라우트 | 내용 |
|---|---|
| `/t/monthly/[month]` | 시안 '월간 리포트' 배치: 월 선택, '이번 달 리포트 준비' 버튼, 학생 목록(작성 전, 작성 중, 승인됨), 숫자와 그래프(고칠 수 없음), 스펙트럼 연결 상태, **그 달 주간 강점과 보완 목록**, 총평과 다음 달 방향 작성(시안의 'AI 초안' 문구 없음), 검사, **이달의 글 고르기**, 고쳐 쓴 뒤 달라진 점 입력, PDF 미리보기(`/t/preview/monthly/[id]` 새 탭에서 인쇄), 승인 |
| `/t/monthly/[month]/export` (route) | 월간 엑셀 (`config.classdayExport.monthly`), audit `export.monthly` |
| `/t/students` 서랍 | 스펙트럼 연결: 후보 목록에서 확정, 해제 (hq, branch_manager, 담당 강사) audit `student.spectrum_link` |
- 강사 메뉴 '월간 리포트' 추가

## 6. 스펙트럼 연동 (`src/server/spectrum/`, ADR 0005)
- 스펙트럼 저장소에 **두 가지 읽기 전용 API를 요청한다** (사용자가 그 저장소에서 진행):
  - `GET /api/external/students?name=&grade=` → 후보 `{ spectrumStudentId, testedAt, grade }[]` (이름은 요청에만, 응답에는 이름 없이)
  - `GET /api/external/results/:spectrumStudentId` → `{ testedAt, areas: { name, level }[], reportUrl }`
- `client.ts`: `SPECTRUM_API_URL`, `SPECTRUM_API_TOKEN`(Bearer). 타임아웃 5초. 실패하면 월간 리포트에서 스펙트럼 구역만 숨김
- `getSpectrumSummary(id)`: Next fetch 캐시 1시간. **저장하지 않는다**
- API가 준비되기 전에는 `SPECTRUM_API_URL`이 비어 있으면 연결 버튼과 구역을 숨긴다 (나머지 Phase 7은 그대로 완료 가능)

## 7. 테스트
| 테스트 | 확인 |
|---|---|
| `src/server/analytics/monthly.test.ts` | 평균(결석 제외), 완료율, 추이 3종, 기록 1주면 fewRecords |
| `src/server/monthly/prepare.test.ts` (PGlite) | 승인 주간 없는 학생 건너뜀, 승인된 월간은 스냅숏을 바꾸지 않음 |
| `src/server/monthly/actions.test.ts` (PGlite) | 검사 경고면 승인 거부, 다른 학생 사진을 대표작으로 거부, audit |
| `src/server/report/monthly.test.ts` | 대표작 없으면 2쪽 없음 값, 스펙트럼 실패 시 구역 숨김 |
| `tests/e2e/monthly-print.spec.ts` | 인쇄 PDF가 2쪽, 각 쪽 넘침 없음(쪽 구역 높이 ≤ A4 내용 높이), 대표작 없으면 1쪽 |

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | `/db-change`: monthly_reports | 적용, 되돌리기 |
| 2 | monthly 집계 + 테스트 | `monthly.test.ts` |
| 3 | monthly prepare, actions + 테스트 | 단위 테스트 |
| 4 | report monthly view, 컴포넌트, `/r/[token]` 월간 분기 | `/ui-check` (월간 시안) |
| 5 | 인쇄 CSS | `pnpm screens -- --routes /t/preview/monthly/<id> --print`, A4 시안과 비교 |
| 6 | 월간 작성 화면, 월간 엑셀 | `/ui-check` |
| 7 | 스펙트럼 client, 연결 UI (API가 있으면) | 수동 |
| 8 | e2e, 점검 에이전트 | `/phase-close` |

## 완료 기준
- 4주 기록으로 월간 페이지와 PDF 2쪽이 넘침 없이 나옴, 기록 1주 이하면 그래프 숨김
- 강사가 총평을 쓰고 승인하면 링크와 월간 엑셀로 나감 (AI 없음)
- 대표작을 고르면 링크 페이지와 2쪽에 들어감
- 스펙트럼 API가 없어도 나머지가 동작

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 추이 판정 기준 | ±3%p | 기본값 |
| 월간 준비 시점 | 강사가 '이번 달 리포트 준비' 버튼으로 (자동 없음) | 기본값 |
| 스펙트럼 API 두 가지 | 위 6절 모양 | **멈춤** (스펙트럼 저장소 작업) |
| 월간 주차 범위 | 그 달에 수업일이 있는 주차 | 기본값 |
