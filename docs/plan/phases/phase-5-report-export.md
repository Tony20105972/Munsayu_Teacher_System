# Phase 5: 첨삭본 사진, 주간 리포트, 클래스데이 내보내기 (4~5일)

## 목표
강사가 첨삭본 사진을 올리고, 승인한 주간 피드백이 **토큰 링크 리포트**(이번 주 글쓰기 포함)와 **클래스데이 일괄 문자 엑셀**로 나간다. 여기까지 끝나면 한 주 흐름이 처음부터 끝까지 돈다.

## 하지 않는 것
월간 리포트 (Phase 7). 손글씨 인식 (Phase 8). 수업 장면 사진 (ADR 0008, 만들지 않음).

## 1. 테이블 (`src/server/db/schema/media.ts`, `report.ts`, `export.ts`)
```ts
media_assets: id, branch_id, class_id, class_week_id → class_weeks,
              student_id → students null  -- null이면 반 전체 자료
              kind text check in ('correction','worksheet','board','other'),
              stage text null check in ('draft','marked','final'),  -- kind = correction일 때 필수
              assignment_id → assignments null,
              key_original text, key_display text, key_thumb text,  -- 경로에 이름 없음
              width int, height int, bytes int,
              correction_notes jsonb not null default '[]',  -- 첨삭 원문 (문자열 배열), stage = marked일 때
              caption text null, uploaded_by → staff, archived_at, created_at
              check (kind <> 'correction' or stage is not null)
              index (class_week_id, student_id)

report_media: feedback_draft_id → feedback_drafts, media_asset_id → media_assets,
              included boolean not null, updated_by → staff, updated_at
              primary key (feedback_draft_id, media_asset_id)  -- 기본 규칙과 다를 때만 행이 생김

share_links: id, target_type text check in ('weekly','monthly'), target_id uuid not null,
             student_id → students, token_hash text not null unique, expires_at timestamptz not null,
             revoked_at null, created_by → staff, created_at

share_views: id, share_link_id → share_links, viewed_at  -- IP, 기기 정보 저장 안 함

export_batches: id, branch_id, kind text check in ('weekly','monthly'), class_week_id null, month text null,
                row_count int, exported_by → staff, exported_at, sent_marked_by null, sent_marked_at null

export_rows: id, export_batch_id → export_batches, student_id, guardian_id → guardians, share_link_id → share_links
```
- 화면 표시: kind 첨삭본, 활동지, 판서, 기타 / stage 초고, 첨삭, 고쳐 쓴 글
- 마이그레이션 `0005_report` + down

## 2. 사진 (`src/server/media/`)
### 올리기 흐름 (Vercel 요청 크기 제한 때문에 저장소로 바로 올림)
1. 브라우저: 고른 사진을 캔버스로 긴 변 2400px JPEG로 줄임 (디코딩 못 하면 그대로)
2. `createUploadTargets(scope, { classWeekId, count })` → `incoming/<branchId>/<uuid>` 서명 업로드 URL (10분)
3. 브라우저가 Supabase Storage로 직접 올림
4. `finalizeUpload(scope, { key, classWeekId, studentId, kind, stage, assignmentId, correctionNotes, caption })`
   - 내려받아 sharp: `rotate()`(EXIF 회전 보정), **메타데이터 제거**(위치 정보 포함)
   - `media/<branchId>/<assetId>/orig.jpg`(원본 크기, q90), `display.webp`(긴 변 1600, q80), `thumb.webp`(480, q70)
   - incoming 삭제, `media_assets` 저장, audit `media.upload`
- 제한: 한 장 15MB, jpeg, png, webp, heic. HEIC를 처리 못 하면 "아이폰 설정 > 카메라 > 포맷 > 높은 호환성으로 바꿔 주세요"
- 버킷 `MEDIA_BUCKET`은 비공개. 읽기는 서버가 `createSignedUrls(keys, 3600)`
- `archiveAsset(scope, assetId)`: archived_at + audit `media.archive` (저장소 파일은 지우지 않음)
- `updateCorrectionNotes(scope, assetId, notes[])`: audit `media.notes_edit`

### 리포트에 넣을 사진 (`src/server/report/media-selection.ts`)
- **기본 규칙:** 그 학생의 그 주 첨삭본 전부 + 그 반 그 주의 반 전체 판서, 활동지는 포함
- `report_media` 행이 있으면 그 값이 기본 규칙보다 우선
- `listReportMedia(scope, draftId)` → `{ asset, included, source: 'default' | 'override' }[]`
- `setReportMedia(scope, draftId, assetId, included)`: audit `report_media.toggle`

## 3. 토큰 링크 (`src/server/report/tokens.ts`)
- `createToken()`: `randomBytes(config.share.tokenBytes).toString('base64url')`
- `hashToken(token)`: `HMAC-SHA256(TOKEN_PEPPER, token)` hex. DB에는 해시만
- `issueShareLink(tx, { targetType, targetId, studentId, createdBy })`: 새 토큰과 링크를 만든다. `expires_at = now + config.share.expiresInDays`. 원문 토큰은 이때 한 번만 돌려준다 (DB에는 해시만 있어 다시 만들 수 없음)
- 엑셀을 다시 내려받으면 새 링크가 하나 더 생긴다. **이미 보낸 이전 링크는 취소하지 않는다** (학부모가 받은 링크가 죽지 않게). 취소는 강사가 직접 할 때만
- `revokeShareLink(scope, linkId)`: audit `share.revoke`

## 4. 주간 리포트 데이터 (`src/server/report/weekly.ts`)
```ts
type WeeklyReportView = {
  header: { studentName: string; branchName: string; className: string; dateLabel: string };
  kpis: { vocab: { value: string; note: string | null }; homework: { value: string; note: string | null } };
  lesson: { topic: string; note: string } | null;
  notes: { strength: string; improve: string };
  comment: { teacherName: string; paragraphs: string[] };   // 호칭 치환 끝난 문장
  writing: { title: string; defaultTab: 'draft' | 'marked' | 'final';
             stages: Partial<Record<'draft' | 'marked' | 'final', { url: string; width: number; height: number }>>;
             correctionNotes: string[] }[];                  // 빈 배열이면 구역 숨김
  gallery: { kind: 'worksheet' | 'board' | 'other'; url: string; thumbUrl: string; caption: string | null }[];
  homeQuestion: { text: string; guide: string } | null;
  footer: { phone: string | null; expiryText: string };
};
```
| 함수 | 규칙 |
|---|---|
| `buildWeeklyView(db, draftId, { mode: 'parent' \| 'preview' })` | parent는 **status가 approved가 아니면 오류**. 문장은 `effectiveText` → `renderHonorific`. 고정 문구와 빈 값 문구는 `config.messageFormat` |
| `getWeeklyByToken(token)` | 해시 조회 → 만료, 취소면 `{ expired: true }` → 보낸 뒤 승인이 취소된 상태면 `{ unavailable: true }` ("선생님이 리포트를 고치고 있습니다" 화면, 문구는 `config.messageFormat.fixed.unavailable`) → `buildWeeklyView(parent)` → `share_views` 기록. `// scope-exempt: 토큰으로만 접근` |
| `getWeeklyPreview(scope, draftId)` | 강사 미리보기. scope 검사 후 `buildWeeklyView(preview)` |
- 숫자 칸 문구: `compareWeeks` 결과 → `config.messageFormat.compare.*` / 빈 값은 `empty.*` (사양 6절)
- 글쓰기: 첨삭본을 과제(`assignment_id`)별로 묶음. 과제가 없으면 "이번 주 글쓰기" 한 묶음. 처음 탭은 첨삭 → 없으면 있는 것 중 마지막 단계 (`config.reportSections` `defaultTab`)

## 5. 리포트 화면 (`src/app/r/[token]/`, `src/components/report/`)
| 컴포넌트 | 시안 대응 | 서버/클라이언트 |
|---|---|---|
| `ReportHeader`, `KpiTiles`, `LessonTopic`, `NoteCard`, `TeacherComment`, `HomeQuestion`, `ReportFooter` | 주간 시안 그대로 | 서버 |
| `WritingSection` | 이번 주 글쓰기 (탭 3개, 첨삭 원문) | 클라이언트 (탭) |
| `Gallery` | 수업 자료 (옆으로 넘기기) | 서버 |
| `Lightbox` | 확대 보기 (이전, 다음, 밀어 넘기기, 두 배, Esc) | 클라이언트 |
- 구역 순서와 숨김은 `config.reportSections.weekly`를 따라 렌더
- `page.tsx`: `getWeeklyByToken` → 만료면 `config.messageFormat.fixed.expired` 화면
- `generateMetadata`: `og:title`, `og:description`은 config 고정 문구, `og:image`는 `/og-logo.png`, `robots: { index: false, follow: false }`
- `next.config` headers: `/r/:path*`에 `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`
- CSS는 시안 `report.css`를 CSS Module로 옮긴다. 사진 `loading="lazy"`, `alt`는 "초고 원고 사진"처럼 단계만
- 강사 미리보기 `/t/preview/weekly/[draftId]`: 같은 컴포넌트 + 상단 띠 "미리보기 (승인 전)" (승인 전이면)

## 6. 클래스데이 내보내기 (`src/server/export/`)
| 함수 | 규칙 |
|---|---|
| `getSendBoard(scope, weekId)` | 보낼 학생(approved), 제외 학생과 사유(미승인, 결석, 메모 없음, **연락처 없음**, **문자 2000바이트 초과**), 이번 주 기존 내보내기(중복 경고), 최근 8주 이력과 열람률(열람된 링크 수 / 행 수) |
| `buildWeeklyRows(scope, weekId)` | 학생마다 주 보호자(없으면 활성 보호자 중 첫째), 새 토큰 링크, 변수 값. 변수 순서는 `config.classdayExport.weekly.variables`, 수신자 이름은 `recipient.nameFormat`. **`문자` 변수는 나머지 변수 값으로 `config.messageFormat.weeklyLms`를 채운 완성본** (Phase 4 문자 미리보기와 같은 채우기 규칙) |
| `writeClassdayXlsx(config.classdayExport, kind, rows)` | exceljs로 원본 양식(`SMS수신자` 시트)을 열어 **4행 C열부터 변수 이름**, **5행부터** A 이름, B 전화번호, C~ 변수 값만 채움. 1~3행 안내 문구, B열 서식과 검사 규칙은 그대로 (`docs/spec/classday-formats.md` 3절) |
| `markSent(scope, batchId)` | 체크리스트 4개를 모두 체크했을 때만 (화면에서 강제), audit `export.mark_sent` |
- 내려받기 라우트 `src/app/(teacher)/t/send/[weekId]/export/route.ts` (GET): 권한, scope → rows → batch, rows 저장 → audit `export.weekly` → 파일 `클래스데이_주간리포트_<반>_<주차>.xlsx`
- 변수 값 (v2, `docs/spec/classday-formats.md` 3절): 문자(완성본), 학생명, 반(출석반), 주차(`weekLabel`), 수업(`class_weeks.topic`), 어휘(`85%`, 없으면 `empty.noVocabTest`), 과제(`3개 중 3개 완료`, 없으면 `empty.noHomework`), 강점, 보완점(effectiveText), 링크(`config.share.reportBaseUrl` + 토큰), 기한(보낸 날 + `share.expiresInDays`, `2027년 1월 11일` 형식)

## 7. 강사 화면
| 라우트 | 내용 |
|---|---|
| `/t/photos` | 시안 '원고와 사진': 자료 종류(첨삭본, 활동지, 판서, 기타), 첨삭본 단계, 학생(반 전체), 과제, 카메라로 찍기와 파일 선택, 경고 문구, **첨삭 단계면 첨삭 원문 입력 칸**, 방금 올린 사진 격자(크게 보기, 보관), 학생별 첨삭본 현황표. 손글씨 읽기 체크는 비활성 "준비 중" |
| `/t/review/[weekId]` | '리포트에 넣을 사진' 카드(체크하면 포함), '리포트 페이지 미리보기' 버튼(새 탭 `/t/preview/weekly/[draftId]`) 추가 |
| `/t/send/[weekId]` | 시안 '내보내기와 발송': 안내, 숫자 카드 3개, 엑셀 내려받기, 클래스데이 체크리스트 4개, 발송 완료로 표시, 중복 경고, 이력 표 |
| `/t` 홈 | 시안 홈 전체: 진행 단계 6칸, 숫자 카드 4개, 지금 할 일, 지난주 열람 (`getHomeBoard(scope, classId)`) |
| `/t/students` 서랍 | 글 모음(첨삭본 고쳐 쓴 글 썸네일), 보낸 리포트(주차, 열람 여부, 미리보기) 구역 추가 |
| 강사 메뉴 | '원고와 사진', '내보내기와 발송' 추가 |

## 8. 테스트
| 테스트 | 확인 |
|---|---|
| `src/server/report/tokens.test.ts` | 길이, 해시 결정성, 다른 pepper면 다른 해시 |
| `src/server/media/process.test.ts` | 테스트에서 만든 EXIF 포함 JPEG → 회전 보정, 메타데이터 없음, 1600/480 크기 |
| `src/server/report/media-selection.test.ts` (PGlite) | 기본 규칙, override, 다른 학생 사진 제외, 보관 사진 제외 |
| `src/server/report/weekly.test.ts` (PGlite + 저장소 mock) | 미승인이면 parent 모드 오류, 만료 링크, 빈 구역 숨김 값, 호칭 치환, 비교 문구 4종, 첨삭 원문 그대로 |
| `src/server/export/rows.test.ts` | 제외 사유 5종, 수신자 이름 형식, 바이트 초과 표시, 다시 내려받아도 이전 링크가 계속 열림 |
| `src/server/export/xlsx.test.ts` | **저장소의 실제 빈 양식**으로: 4행 C~M에 변수 이름 11개(`weekly.variables` 순서), 5행부터 값, C열 `문자`가 나머지 열로 `weeklyLms`를 채운 것과 같음, 칸 안 줄바꿈 유지, 1~3행 안내 문구와 B열 텍스트 서식 유지, 변수 15개 초과면 오류 |
| `tests/guards/approved-only.test.ts` | report, export에서 approved 조건 (이제 실제 대상 파일 있음) |
| `tests/e2e/report.spec.ts` | 가짜 사진 올리기 → 승인 → 엑셀 내려받기 → 엑셀의 링크로 390px에서 리포트 열기 → 탭, 확대 보기 → og 메타에 학생 이름 없음 → 링크 취소 후 만료 화면 |
| `pnpm check:copy` | 리포트 컴포넌트 문구 |

### 수동 확인 (배포 미리보기에서, 진행표에 결과 기록)
카카오톡 인앱 브라우저, 삼성 인터넷, 아이폰 사파리, 안드로이드 크롬에서 링크 열기, 사진 확대, 밀어 넘기기. 카카오톡 링크 미리보기에 이름, 점수, 사진이 없는지.

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | `/db-change`: media_assets, report_media, share_links, share_views, export_batches, export_rows | 적용, 되돌리기 |
| 2 | 저장소 버킷, 서명 URL 도우미, sharp 처리 + 테스트 | `process.test.ts` |
| 3 | 올리기 흐름(createUploadTargets, finalizeUpload), 보관, 첨삭 원문 | 로컬 Supabase에서 실제 업로드 |
| 4 | 원고와 사진 화면 | `/ui-check` |
| 5 | media-selection, 검토 화면 사진 카드 | 테스트, `/ui-check` |
| 6 | tokens, weekly view + 테스트 | `weekly.test.ts` |
| 7 | 리포트 컴포넌트, `/r/[token]`, 미리보기 라우트, 헤더 설정 | `/ui-check` (주간 시안과 나란히, 390px) |
| 8 | export rows, xlsx, 내려받기 라우트, markSent + 테스트 | `rows.test.ts`, `xlsx.test.ts` |
| 9 | 내보내기와 발송 화면, 홈, 서랍 구역 | `/ui-check` |
| 10 | e2e, check:copy, 점검 에이전트(pii, scope, copy, spec) | `/phase-close` |
| 11 | Vercel 미리보기 배포, 수동 확인 | 진행표 기록 |

## 완료 기준
- 엑셀 → 클래스데이 업로드 → 내 휴대폰 LMS 수신 → 링크로 리포트 열림 → 열람 기록 확인
- 첨삭본 3단계가 리포트 '이번 주 글쓰기'에 나오고 확대 보기가 카카오톡 인앱 브라우저에서 됨
- 링크 미리보기와 저장 경로에 학생 이름이 없음, 사진에 위치 정보가 없음

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 클래스데이 수신자 양식 파일 | `config/cosmo/classday-recipient-template.xlsx` (2026-12-12 받음) | 확정 |
| 엑셀 A열 수신자 이름 형식 | `{학생명} 보호자` (`classday-export.json`) | **멈춤** (학부모에게 보이는 이름일 수 있음) |
| 리포트 도메인 | Vercel 기본 주소로 시작 | **멈춤** (학원 도메인 쓸지) |
| 링크 열람 기한 | 30일 | 기본값 |
| 학생당 주간 사진 최대 | 10장 | 기본값 |
| 엑셀을 다시 받으면 | 새 링크 추가, 이전 링크는 기한까지 유지 | 기본값 |
