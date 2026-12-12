# Phase 7: 월간 성장 리포트, A4 2쪽, 스펙트럼 연결 (7~8일)

## 목표
한 달의 승인된 주간 기록으로 월간 리포트를 만든다. 숫자와 그래프는 코드가, 총평은 AI 초안을 강사가 승인한다. 이달의 글(대표작)이 링크 페이지와 A4 2쪽에 들어간다. 스펙트럼 결과를 연결한다.

## 하지 않는 것
분기 성장 책자 (이후). 스펙트럼 결과 저장 (읽기만).

## 1. 테이블 (`src/server/db/schema/monthly.ts`)
```ts
monthly_reports: id, student_id → students, class_id → classes, month text not null ('2026-12'),
                 stats jsonb not null,     -- 스냅숏 (2절 MonthlyStats)
                 timeline jsonb not null,  -- 그 달 승인된 주간 강점, 보완 [{ date, strength, improve }] (원문 그대로)
                 draft_summary text, draft_next text, final_summary text null, final_next text null,
                 issues jsonb default '[]', source_hash text, best_media_id → media_assets null,
                 best_note text null,      -- '고쳐 쓴 뒤 달라진 점' (강사 입력, 학부모에게 보임)
                 status text check in ('draft','needs_fix','approved'),
                 prompt_version text, ai_run_id → ai_runs, generated_at,
                 approved_by → staff null, approved_at null, updated_at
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

## 3. 월간 총평 AI (`src/server/intelligence/monthly/`)
| 파일 | 내용 |
|---|---|
| `ai-input.ts` | `AiMonthlyInput = { grade, track, stats: { vocabAvg, homeworkRate, recordWeeks, trend }, weekly: { strength, improve }[] }`. 주간 문장은 **강사가 고치며 이름을 썼을 수 있으므로 `scrubNames`를 다시 거친다** |
| `prompts/monthly_v1.md` | `/prompt-bump` 규칙대로 새 파일. 출력 `{ summary (500자 이하, 두 문단), next (50자 이하 한 줄), uncertain }`. 주간 규칙(이름 금지, 비교 금지, 숫자는 입력만) 그대로 |
| `generate.ts` | `generateMonth(scope, classId, month)`: 그 달 승인된 주간이 1개 이상인 학생만. 승인된 월간은 덮어쓰지 않음. stats, timeline 스냅숏 저장 |
| `actions.ts` | `saveMonthlyFinal`, `approveMonthly`, `unapproveMonthly`, `regenerateMonthly`, `setBestMedia(reportId, assetId)` (그 학생, 그 달 첨삭본만). 모두 audit (`monthly.*`) |
- 검증은 Phase 4 `validateDraft` 재사용 (한도 `monthlySummary`, `monthlyNext`)
- `getSetting('ai.promptVersions').monthly`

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
| `/t/monthly/[month]` | 시안 '월간 리포트': 월 선택, 학생 목록(초안 전, 검토 대기, 승인됨), 숫자와 그래프(고칠 수 없음), 스펙트럼 연결 상태, 총평과 다음 달 방향 편집, 자동 검증, **이달의 글 고르기**, 고쳐 쓴 뒤 달라진 점 입력, PDF 미리보기(`/t/preview/monthly/[id]` 새 탭에서 인쇄), 승인 |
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
| `src/server/intelligence/monthly/ai-input.test.ts` | 주간 문장 속 이름이 가려짐, 이름 필드 없음 |
| `src/server/intelligence/monthly/generate.test.ts` (PGlite + mock) | 승인 주간 없는 학생 건너뜀, 승인 월간 안 덮어씀, 스냅숏 |
| `src/server/report/monthly.test.ts` | 대표작 없으면 2쪽 없음 값, 스펙트럼 실패 시 구역 숨김 |
| `tests/guards/no-pii-to-ai.test.ts` | 월간 입력도 같은 검사 추가 (`AiMonthlyInput`) |
| `tests/e2e/monthly-print.spec.ts` | 인쇄 PDF가 2쪽, 각 쪽 넘침 없음(쪽 구역 높이 ≤ A4 내용 높이), 대표작 없으면 1쪽 |

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | `/db-change`: monthly_reports | 적용, 되돌리기 |
| 2 | monthly 집계 + 테스트 | `monthly.test.ts` |
| 3 | monthly ai-input, `prompts/monthly_v1.md`, generate, actions + 테스트, 가드 추가 | 단위, 가드 |
| 4 | eval 사례 `eval/cases/monthly.sample.jsonl` (5개), `/run-eval` | 비용 확인 후 |
| 5 | report monthly view, 컴포넌트, `/r/[token]` 월간 분기 | `/ui-check` (월간 시안) |
| 6 | 인쇄 CSS | `pnpm screens -- --routes /t/preview/monthly/<id> --print`, A4 시안과 비교 |
| 7 | 월간 검토 화면, 월간 엑셀 | `/ui-check` |
| 8 | 스펙트럼 client, 연결 UI (API가 있으면) | 수동 |
| 9 | e2e, 점검 에이전트 | `/phase-close` |

## 완료 기준
- 4주 기록으로 월간 페이지와 PDF 2쪽이 넘침 없이 나옴, 기록 1주 이하면 그래프 숨김
- 대표작을 고르면 링크 페이지와 2쪽에 들어감
- 스펙트럼 API가 없어도 나머지가 동작

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 추이 판정 기준 | ±3%p | 기본값 |
| 월간 생성 시점 | 강사가 버튼으로 (자동 생성 없음) | 기본값 |
| 스펙트럼 API 두 가지 | 위 6절 모양 | **멈춤** (스펙트럼 저장소 작업) |
| 월간 주차 범위 | 그 달에 수업일이 있는 주차 | 기본값 |
