# 진행표

## 현재 Phase: 6

- 다음 할 일: Phase 6 관리자(`docs/plan/phases/phase-6-admin.md`). Phase 5.5는 사용자 결정(2026-12-19)으로 일부를 남기고 닫음: 운영 전 할 일(점검 데이터 비우기, 사람 확인 H01~H04, S05, S02/S03 회귀, 점검 에이전트)과 Phase 6로 넘긴 BUG-011 링크 취소 버튼은 `docs/reports/phase-5.5.md` 7절
- 막힌 것: 없음. (운영 Supabase redirect URL 허용 목록에 `/auth/callback` 추가, 운영 메일 발송 Resend 연결은 아직 안 함 — `docs/reports/phase-1.md` 7절; roster_imports preview PII 정리 2건 중 1건(slot 확인 전 `mapping`에 메모·전화번호 원본이 그대로 저장되던 것)은 roster-import-v2(PR #23)에서 고침, 나머지 1건(방치된 preview를 자동으로 `cancelled` 처리하는 정리 작업)은 아직 — `docs/reports/phase-2.md` 7절, `docs/plan/backlog.md`; Phase 3 닫기 점검에서 나온 백로그 3건 — `docs/reports/phase-3.md` 7절; Phase 4 닫기 점검에서 나온 백로그 5건 — `docs/reports/phase-4.md` 7절. 권한 모델 결정은 2026-12-16 사용자 결정으로 해소, ADR 0010; **Phase 5는 사용자 결정(2026-12-16)으로 작업 10·11(e2e, 점검 에이전트, 수동 확인) 생략하고 병합 — e2e·pii/scope/copy/spec 점검·실기기/카카오톡 인앱 확인이 모두 안 된 채로 main에 들어감, `docs/reports/phase-5.md` 7절**)

## 임시 결정

| 날짜       | 결정                                                                                                                                                                                                                                                                                     | 되돌리는 법                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 2026-12-12 | 스타일은 Tailwind 없이 CSS Modules + tokens.css                                                                                                                                                                                                                                          | 컴포넌트 단위로 교체 가능                                                           |
| 2026-12-16 | 피드백 `approvedAt`/`approvedBy`는 승인 취소로 지우지 않고 유지(다시 승인하면 덮어씀). 한 번이라도 승인됐던 기록이 남아 있는 채로 다시 고치면 `feedback.edit`를 감사 로그에 남긴다                                                                                                       | Phase 5에서 다른 신호가 필요하면 `unapprove`에서 null로 바꾸고 별도 열 추가         |
| 2026-12-16 | 주간 문자 미리보기의 `{링크}`/`{기한}`은 공유 링크(Phase 5)가 없어 `config/cosmo/share.json`의 `reportBaseUrl` + 자리수만 맞춘 더미 토큰, 만료일은 주차 날짜 + `expiresInDays`로 계산한 값을 쓴다. 과제 부분 완료 문구(`n/총n개 완료`)는 `message-format.json`에 템플릿이 없어 직접 정함 | Phase 5에서 실제 토큰 생성 시 `src/server/feedback/board.ts`의 `previewLink`만 교체 |
| 2026-12-17 | 운영 시작 전까지 Vercel 운영과 미리보기가 같은 Supabase 프로젝트를 쓴다 (실제 학생 데이터 없음). 미리보기는 `APP_URL`, `REPORT_BASE_URL`만 따로 둔다. 점검 데이터는 Phase 5.5 끝에 비운다                                                                                                | 운영 시작 때 운영용 Supabase를 새로 만들고 Production 변수를 옮긴다 (백로그)        |

## 기록

### 2026-12-30 본사, 지점장에게 엑셀 맡기기 (사용자 요청, Phase 밖)

- 발송 화면에서 받는 사람을 골라 보내고, 받은 사람은 `/admin/exports`에서 내려받아 발송 (ADR 0018)
- 마이그레이션 0008(`export_handoffs`). **병합 전에 운영 DB에 적용해야 함**

### 2026-12-28 고친 정보로 다시 내보내기 (사용자 요청, Phase 밖)

- 다시 내려받기는 원래 됐지만, 발송 화면과 이력이 마지막이 아닌 내보내기를 보일 수 있었음 → `exportedAt` 최신순
- 이미 내려받은 주는 버튼이 `지금 기록으로 다시 내려받기`, 발송 이력의 주차를 누르면 그 주 발송 화면
- 이전 링크는 취소하지 않음 (기존 동작)

### 2026-12-28 강사의 학생 수정 (사용자 요청, Phase 밖)

- 강사 `/t/students` 학생 서랍에서 이름, 호칭용 이름, 학년, 학교, 보호자 휴대폰(바꿀 때만) 수정. 감사 로그 `student.update`
- 권한은 완전 삭제와 같게: 담당 반 학생만, 다른 강사 반에도 다니는 학생은 지점장이나 본사
- 마이그레이션 없음. 화면 캡처 확인은 못 함

### 2026-12-28 지점 선택, 지점 삭제 (사용자 요청, Phase 밖)

- 추가 요청: 본사의 지점 일괄 삭제 (하나라도 비어 있지 않으면 전부 거절)
- 추가 요청: 강사가 담당 반의 지점 바꾸기
- 강사가 반을 만들 때 지점 선택, 본사의 빈 지점 삭제, 지점 이름 중복 안내 (ADR 0017). 마이그레이션 없음

### 2026-12-27 직접 넣은 학생이 수업 기록에 안 보이던 문제

- 증상: "저장하고 피드백 쓰기"를 누르면 학생 없는 주간 피드백으로 넘어감
- 원인: 직접 넣기의 수강 시작일이 '오늘'이라, 수업 요일이 지난 반은 그 주 화면에서 학생이 빠짐
- 고침: 엑셀 등록과 같이 반 요일의 가장 최근 날짜로. 학생이 없는 수업 기록은 안내와 `반과 학생` 바로가기를 보이고 피드백 버튼을 숨김
- 남은 일: 이미 직접 넣은 학생의 시작일 바로잡기. `scripts/fix-manual-start-dates.ts` (기본은 대상 수만, `--apply`로 적용). 운영 DB 주소는 실행할 때 `DATABASE_URL`로 넘긴다. 적용 뒤 도구는 지운다

### 2026-12-22 스캔: 계산 줄이기

- 사용자 요청: 현재 지표를 재고 계산을 효율화. 결과 그림은 바꾸지 않음
- 양식 펴기(`warpForm`): 화소마다 함수를 새로 만들던 부분을 없애고 좌표 보간을 줄 단위로 함
- 곡면 펴기(`dewarp.ts`): 같은 그림의 줄 찾기를 두 번 하지 않음, 화소를 메모리 순서로 옮김, 축소와 행열 뒤집기 정리
- 확인: 실제 사진 3장(3000px 입력, 2코어 Node, 3회 중앙값)에서 6쪽 결과 그림의 지문이 전과 같음. 쪽당 양식 펴기+곡면 펴기 약 1.69~2.02초 → 0.57~0.78초. `scan:eval` 처리 시간 1.60~1.95초 → 0.59~0.87초, 품질 지표는 같음
- 미확인: 휴대폰 브라우저에서의 실제 속도

### 2026-12-22 스캔: 원고지 양식 읽기

- 사용자 요청(실제 사진 3장): 첨삭 교재 원고지 형식과 구성에 맞춘 기준으로 읽기
- `src/lib/scan-form.ts`: 네모 칸을 찾아 격자 번호를 붙이고(25칸 x 20줄), 원근과 휜 정도를 맞춘 뒤 '첨삭 총평' 상자 쪽을 아래로 세워 1650x2390으로 편다. 원고지가 아니면 기존 방식(종이 테두리, 글 영역)
- 양식 기준값은 `FORM`(칸 수, 쪽 여백). 교재 양식이 바뀌면 여기를 고친다
- 확인: 실제 사진 3장에서 6쪽 모두 바로 섬. 90도씩 돌려도 긴 변 1200px 이상에서 같음. 1000px로 줄이면 일부를 놓침
- 손글씨를 글자로 옮기는 인식은 하지 않음 (Phase 9, ADR 0009). 실기기 카메라 속도와 동작은 미확인

### 2026-12-22 스캔: 색 보존, 글 영역 찾기, 두 쪽 나누기

- 사용자 요청(실제 사진 3장): 색 보정이 색 상자 글씨를 지우고, 흰 책상에서는 종이 테두리를 못 찾아 잘리지 않았음. 멀리서 찍어도 글과 그림을 찾아 맞추기
- 문서 보정: 배경을 종이색 점만으로 잼(`paperBackground`). 흰색 기준 0.9→0.96, 감마 2→1.5
- 쪽 찾기 `src/lib/scan-content.ts`: 밝은 종이에 둘러싸인 획을 모아 덩어리로 묶고, 화면 끝에 잘린 덩어리는 뺌. 종이 테두리가 글을 잘 감싸면 테두리, 아니면 글 영역(기울기만 바로잡음). 가운데 빈 띠가 넓으면 두 쪽. 작은 영역은 최대 2배 확대
- 카메라: 지원 기기에서만 연속 초점과 확대(`camera-focus.ts`)
- 확인: 실제 사진 3장에서 6쪽 모두 잡음. 기준값을 이 3장에 맞춘 것이라 다른 사진에서는 확인 필요. 실기기 카메라 동작은 미확인
- UVDoc(AI 펴기 모델)은 같은 사진으로 시험했으나 확실한 우위가 없어 넣지 않음

### 2026-12-21 원고지 펴기(Flat)와 스캔 지표

- 사용자 요청: 색보정 말고 평평하게 펴기와 글자 선명도에 집중, 지표로 시험할 수 있게
- 펴기 `src/lib/dewarp.ts`: 잉크 지도(주변보다 어두운 정도) → 24개 띠의 가로 봉우리 → 띠마다 출발해 줄 따라가기, 옆 줄로 건너뛴 점 빼기, 겹치거나 가로지르는 줄 빼기 → 줄 위 점의 휨을 매끈한 곡면(x 4차, 높이 2차)으로 맞추고 벗어난 점을 빼며 다시 맞춤 → 그만큼 옮겨 가로줄을 곧게. 원고지 세로줄이 고르게 있으면 세로도 같은 방법. 이미 곧으면(0.7 미만) 안 펴고, 20% 넘게 곧아지지 않으면 버림
- 원근 보정 개선: 가로세로 비율을 원근에서 되찾음(Zhang, He 2007, `rectifiedSize`), 보간을 쌍선형에서 Catmull-Rom으로 바꿔 덜 뭉개짐(선명도 약 1.5배)
- 지표(`measureLines`, `sharpnessScore`, `inkContrast`, 가짜 장면의 `structureMatch`): 줄 곧음(높이 1000px 기준 px), 줄 간격 변동계수(줄 하나 놓쳐도 덜 튀게), 기울기, 선명도, 글자 대비. 확인 화면에 장마다 보임
- `pnpm scan:eval`: 가짜 장면 5개(평평, 약한 휨, 강한 휨, 가로세로 휨, 책상 위 기울어진 휜 원고지) 결과 곧음 6.4→0.2, 5.0→0.2 등, 간격CV 0.01. 실제 사진은 `pnpm scan:eval -- 사진.jpg`
- 테스트 7개(지표 기준선, 휨 80% 이상 개선, 세로 휨, 줄 없는 그림은 건드리지 않음, 흐림 판별, 책상 위 전체 과정, 비율)
- 남은 일: 실제 원고지 사진으로 지표 확인(맥에서 scan:eval), 줄 공책처럼 칸 없는 종이, 휴대폰 처리 시간

### 2026-12-21 관리자 보관함

- 사용자 요청: 강사가 올린 사진, 코멘트(주간 피드백), 보낸 리포트를 관리자가 한곳에서 보기. 사진은 강사별, 반별로 그래프와 토글
- `/admin/archive` (메뉴 "보관함", 본사와 지점장, 읽기 전용): 탭 사진, 주간 피드백, 보낸 리포트. 강사, 반, 기간(4, 8, 12주, 전체)으로 거르기
- 사진: 강사별, 반별 묶기 토글, 종류(첨삭본, 활동지, 판서, 기타) 켜고 끄기, 묶음별 종류 누적 막대그래프, 주별 사진 수 막대, 묶음마다 접고 펴는 최근 사진 12장(누르면 큰 사진)
- 주간 피드백: 승인된 것만 반별로 접고 펴기. 보낸 리포트: 보낸 날, 학생, 반, 보낸 강사, 열람 횟수, 취소와 만료
- `src/server/archive/queries.ts`(테스트 6개, 지점 범위 확인), 그래프는 라이브러리 없이 서버에서 그림(dataviz 기본 팔레트 1~4번). e2e `archive.spec.ts`
- 확인 못 한 것: 화면 캡처(이 작업 공간에서 브라우저를 설치할 수 없음). CI e2e로 화면이 열리는 것만 확인

### 2026-12-21 새 강사 빈 화면, 엑셀 없이 직접 넣기

- 사용자 요청: 반이 없는 새 강사가 다른 화면에 들어가도 404가 나지 않게, 엑셀 말고 직접 입력도
- 수업 기록, 과제, 사진, 주간 피드백, 내보내기, 홈: 반이 없으면 404 대신 "담당 반이 아직 없습니다" 안내와 "반 만들고 학생 넣기", "엑셀로 명단 올리기" 링크 (`NoClassNotice`)
- `/t/students`: 반이 없으면 반 만들기 폼, 반이 있으면 "직접 넣기 (엑셀 없이)"에서 학생 한 명 넣기(이름, 학년, 학교, 보호자 휴대폰, 관계)와 새 반 만들기. `src/server/roster/manual.ts`(테스트 4개), e2e `manual-entry.spec.ts`
- 임시 결정: 강사가 자기 지점에 반을 만들고 자동으로 담당이 된다(엑셀 가져오기의 새 반과 같은 규칙). 같은 반에 같은 이름 학생은 막는다. 수강 시작일은 오늘

### 2026-12-21 첨삭본 스캔 카메라 (vFlat식 2단계)

- 사용자 요청: vFlat의 다른 기능도. 스캔 영역 자동 인식, 원근 보정(펴기), 자동 촬영, 흐림 검사, 연속 촬영, 올리기 전 모서리 고치기
- 새 라이브러리 없이 직접 구현(OpenCV 대신): `src/lib/scan.ts` 순수 함수(오츠 이진화 → 가장 큰 밝은 덩어리 → 볼록 껍질 → 넓이 최대 사각형, 원근 변환, 라플라시안 선명도, 손떨림 판정, 테스트 10개). 그래서 맥에서 설치할 것이 없다
- `src/components/teacher/scan/`: ScanCamera(브라우저 카메라, 150ms마다 360px로 분석, 0.75초 멈추고 선명하면 자동 촬영, 다음 장은 종이를 바꾸거나 치우면), ScanReview(모서리 고치기, 빼기, 더 찍기). PhotosBoard: 첨삭본, 활동지일 때 "스캔으로 찍기", 고른 사진도 펴서 확인 화면으로
- 확인 못 한 것: 실제 휴대폰 카메라(이 작업 공간에 카메라 없음). 합성 사진으로 찾기, 펴기, 보정 이어서 확인. 선명도 기준은 실제 기기에서 조정 필요

### 2026-12-21 첨삭본 사진 문서 보정 (1단계)

- 사용자 요청: vFlat처럼 첨삭본 사진을 선명하게. 1단계로 서버 보정만: 첨삭본(correction)과 활동지(worksheet)를 올리면 화면용(1600)과 미리보기(480)에 배경 나누기(그림자, 누런 종이 제거), 감마(옅은 글씨 진하게), 선명하게를 건다. 색 채널마다 나눠서 빨간 펜 색은 남는다. 원본(orig.jpg)은 그대로
- 새 라이브러리 없음(sharp). 이미 올린 사진은 바뀌지 않는다
- 남은 일(2단계): 강사 휴대폰에서 종이 모서리 찾아 잘라내고 펴기(OpenCV.js, 맥에서 설치). 지금은 종이 밖 책상이 하얗게 바뀌고 종이 가장자리에 옅은 그림자 띠가 남는다. backlog 참고

### 2026-12-19 삭제 기능 (ADR 0016)

- 사용자 요청: 정리 스크립트 대신 화면에서 지우기. 관리자는 직원 계정 삭제, 강사는 반, 학생, 사진 삭제. 숨기기(복구 가능)와 완전 삭제 둘 다, 여러 개 골라 한꺼번에
- 마이그레이션 `0007_delete_cascade`: 학생, 반 아래 행 cascade, 작성자 열 set null(6개 NOT NULL 해제). PGlite에서 적용, 되돌리기, 재적용 확인
- `src/server/deletion/` (테스트 10개), 관리자 직원, 반, 학생 목록에 체크박스와 선택 버튼(학생은 숨긴 학생 보기), 강사 `/t/students` 아래 "학생과 반 정리", `/t/photos` 여러 장 고르기와 영구 삭제
- 남은 일: 공용 DB(미리보기, 운영이 같이 씀)에 0007 적용 확인. 적용 전에는 완전 삭제만 실패하고 나머지 화면은 그대로 동작한다

### 2026-12-19 요청 멈춤 원인 확인과 수정 (ADR 0015)

- 원인: postgres.js가 연결이 모두 바쁘면 쿼리를 겹쳐 보내고(max_pipeline 기본 100), Supabase Transaction 풀러에서 그 쿼리가 응답을 못 받음. 한 인스턴스에서 동시 쿼리가 10을 넘으면 5/5 멈춤 → `max_pipeline: 1`로 8/8 정상
- 감시용 `slow-request` 로그와 미리보기 전용 `/api/db-ping` 추가

### 2026-12-19 Phase 5.5 닫기 (일부 남김)

- 사용자 결정: 치명 위험이 없으면 남은 점검은 Phase 6 관리자 기능과 운영 전 확인으로 넘기고 병합
- 남긴 것과 병합 전 사람이 할 것(Production `APP_URL`, `REPORT_BASE_URL`): `docs/reports/phase-5.5.md` 7절

### 2026-12-19 미리보기 요청이 300초씩 멈춘 일: DB 연결 설정, 실행 시간 제한

- 2026-12-18 20:47부터 병렬 점검 중 미리보기 요청이 연달아 300초 시간 초과(64건, 2026-12-19 10:50까지). 같은 화면이 직전에는 200~300ms에 끝났고, 멈춘 요청은 첫 DB 결과도 못 받음. Supabase는 CPU 2~7%, 디스크 IO 잔량 99%, 연결 9/60, 잠금이나 끝나지 않은 트랜잭션 없음 → DB 과부하가 아니라 연결 자리를 기다린 것으로 판단(풀러 수치는 직접 확인 못 함)
- `src/server/db/client.ts`: max 1, idle_timeout 20초, connect_timeout 10초 (기본값은 인스턴스당 10개, 안 닫음, 대기 제한 없음). 트랜잭션 안의 도우미는 모두 tx를 받아 max 1에서도 막히지 않음을 확인
- **max 1은 되돌림 (같은 날 11:15):** 배포 뒤에도 11:10:51부터 요청이 30초 시간 초과. connect_timeout(10초)이 아니라 30초까지 간 것은 연결은 얻고 쿼리가 기다렸다는 뜻이라 연결 고갈 가설은 틀림. 잠금을 기다리는 쿼리(로그인 콜백의 UPDATE staff 등)로 보이며, max 1이면 그 쿼리 하나가 같은 인스턴스(Fluid compute)의 모든 요청을 막아 피해가 커졌다. idle_timeout, connect_timeout, maxDuration 30은 유지. 원인(잠금을 쥔 쪽)은 멈춘 동안 pg_stat_activity로 확인 필요
- 루트 레이아웃과 라우트 핸들러 4개에 `maxDuration = 30` (기본 300초). `src/server/db/serverless-limits.test.ts`가 둘 다 확인
- 사람 확인 남음: Vercel의 DATABASE_URL이 Supabase Transaction pooler(6543)인지

### 2026-12-18 CI와 Vercel 실패 표시 고침

- Vercel: 건너뛴 배포는 '성공 배포'로 치지 않아 VERCEL_GIT_PREVIOUS_SHA가 오래된 커밋(e9f935c)에 머물렀고, 그 뒤 커밋이 10개를 넘자 얕은 클론에 없어 ignoreCommand의 git diff가 bad object로 끝나 배포가 실패로 찍힘(7fbb3c3, ba979e2, 0d29e34). 앱 코드 변경은 없어 미리보기는 9087f58 반영 상태 그대로였음. `scripts/ci/vercel-ignore.sh`로 바꿔 없으면 가져오고 못 가져오면 빌드
- GitHub CI: 연달아 푸시하면 앞 실행이 취소되는데(concurrency) 결과 모음 잡이 always()라 실패로 찍힘. !cancelled()로

### 2026-12-18 Phase 5.5 점검 5분 루프: 단계 테스트, qa:try, 기록 강제

- 세션 11(24분, 31k→220k): S01을 테스트 하나로 써 고칠 때마다 처음부터 다시 돌렸고, 맥 실행 로그와 쿠키 실험을 대화에 읽어 토큰 한도로 끝남. 진짜 결함(BUG-007, 로그인 링크 검증 실패가 남은 다른 계정 세션으로 들어감)은 찾아 고쳤지만 다시 돌리지 못함. 세션 10은 87k에서 시작(대화를 비우지 않음)
- 시나리오를 단계 테스트로(`QA-S01 [k/8]`), 앞 단계 값과 로그인 상태를 `test-results/qa-state/`에 저장(`tests/qa/helpers/steps.ts`). `pnpm qa:try`: 한 단계만 맥 개발 서버에서, 짧은 출력, 같은 단계 3번째 실패나 10분이면 보류 안내. sync는 모든 단계가 돈 미리보기 실행만 셈
- 커밋의 버그 번호가 `docs/qa/bugs.md`에 없으면 brief와 CI(doc-check)가 알림. BUG-S01-001을 BUG-007로 기록(재발 방지 테스트는 아직). `qa.mjs fail`이 파일 순서 대신 가장 큰 번호 다음을 쓰게 고침(BUG-006 중복 방지)
- 훅: 50k 넘게 시작하면 `/clear` 권고(`startWarnTokens`). `tests/qa`의 `waitForTimeout` 금지(doc-check). 맥 실행 결과는 `qa-report-local.json`으로 분리

### 2026-12-18 Phase 5.5 점검 도구와 스킬: 병목과 반복 막힘 줄이기

- 세션 1~9에서 시간이 샌 곳: 환경 문제로 세션을 띄웠다가 막힘, 같은 대화로 이어 시작부터 마무리 구간, 선택자 오류를 앱 결함으로 오인(BUG-004 76분), 매 세션 문서 다시 읽기, 같은 실패를 계속 붙잡기
- `pnpm qa:doctor`(세션 전 진단, 사람 일과 에이전트 일 구분), `qa.mjs brief`(한 화면 이어받기), `pnpm qa:snap`(화면 역할과 이름), `timed`/`measure`/`uniq`/`saveArtifact` 도우미, `qa.mjs measure`
- `qa.mjs sync`가 서로 다른 실행 3번 연속 실패를 알리면 hold하고 다른 시나리오로. 막힘은 `환경:`/`결정:`/`진척:` 세 종류만, `환경:`은 진단이 통과하면 `loop.sh`와 `/resume`이 저절로 푼다
- 스킬: `/qa`(지휘), `/qa-write`(시나리오 쓰기), `/qa-triage`(실패 가르기와 고치기)

### 2026-12-18 Phase 5.5 점검 방식 변경: 관점별 55개 → 시나리오 리허설

- 관점별로 항목마다 테스트를 쓰고 배포를 기다리는 방식이 너무 느려(관점 E와 A 일부에 세션 9개), 실제 사용 흐름을 시나리오 4개(+측정 1개)로 처음부터 끝까지 돌리고 안 되는 곳을 작게 고쳐 다시 돌리는 방식으로 바꿈 (`docs/plan/phases/phase-5.5-qa.md` 3절)
- 옛 55개 목록과 관점 테스트는 `docs/qa/legacy/`, `tests/qa/legacy/`에 보관(실행하지 않음). 버그 기록은 이어서 씀
- `qa.mjs sync`: 서로 다른 실행에서 두 번 연속 통과해야 통과, 실패는 깨진 단계 이름과 화면 경로, 통과했던 시나리오가 깨지면 되돌림
- 상태 파일의 남은 작업을 시나리오 작업(3~7)으로 교체

### 2026-12-17 Phase 5.5 작업 2 전 확인: `tests/qa/setup.spec.ts` 로그인 간헐 실패 고침

- 작업 1 끝낸 뒤 작업 2(관점 E) 전 확인 절차(`pnpm qa:seed`, `pnpm qa:e2e -- -g setup`)로 미리보기에서 실제로 돌려봄. `qa-hq`, `qa-manager` 두 계정만 간헐적으로 `/login?error=inactive`로 빠짐(워커 1개로 순차 실행해도 재현 — 동시성 문제 아님). 같은 계정으로 짧은 간격 안에 `admin.generateLink`를 다시 부르면 Supabase가 방금 전 토큰을 돌려줘 `verifyOtp`가 실패하는 것으로 보임(두 계정만 반복 점검 중 짧은 간격으로 재호출됨). 실제 운영 로그인(메일로 받은 링크 1회 클릭)에서는 안 생기는, 점검 도구 특유의 상황
- `tests/qa/helpers/login.ts`의 `loginAsQa`가 `/login?error=inactive`로 빠지면 새 링크로 최대 2번 더 시도하게 고침(시도 사이 1.5초 대기). 10회 연속 전체 실행(각 5계정 × 모바일/PC)에서 전부 통과하는 것을 확인
- `pnpm verify:fast` 통과. 작업 2(관점 E)부터 `/qa` 루프 시작

- 세션 한도를 창 비율(30%/40%) + 세션당 작업 3개에서 **토큰 상한 + 진척 감시**로 바꿈: 마무리 `min(200k, 창 50%)`, 정지 `min(300k, 창 70%)`, 커밋이나 완료 없이 12분이면 알림(빌드, 테스트, CI, 배포 대기 제외), 막힘은 3세션 연속 진척 없음. 세션 기록에 커밋 수와 끝 토큰 열을 더하고 `state.mjs stats` 추가
- Phase 6 앞에 **Phase 5.5 전 과정 점검**을 끼움: 미리보기 배포에서 점검 목록(`docs/qa/checklist.md`, 관점 E A B D F C G + 사람 확인 H)을 하나씩 실행하고 실패는 같은 세션에서 재현 테스트 → 수정 → 기록(`docs/qa/bugs.md`) → 재확인. `scripts/agent/qa.mjs`가 목록과 기록을 관리하고 재발 방지 테스트 없는 버그는 닫지 못하게 함
- 하네스가 5.5 같은 사이 번호를 읽게 고침(preflight는 바로 앞 번호 Phase 완료 확인, 6은 5.5 다음), 문서 점검도 같은 규칙
- 하네스 테스트(`node --test`) 통과

### 2026-12-17 roster-import-simple 이어받아 마무리 (Phase 6 밖, 사용자가 직접 커밋한 단순화 작업)

- 사용자가 직전 세션에서 `feat/roster-import-simple` 브랜치에 "명단 올리기를 클래스데이 양식 의존 없이 단순화"(과정 현황 가져오기·파일명 시간대 인식·`classday-import.json` 열 매핑을 걷어내고, 어떤 xlsx/xls/csv든 머리글 키워드나 한글 2~4자/전화 형식 비율로 이름·전화 열을 추정하는 columns→class→ready 3단계로 대체) 커밋을 이미 올려 둔 상태에서 `이어서`로 이어받음
- scope-auditor 점검: PR #23(2026-12-16)에서 고쳤던 높음 등급 문제 2건이 이번 리팩토링으로 **재발**한 것을 확인 — (1) `applyRoster`가 목적지 반만 확인하고 이름+보호자 전화로 매칭된 기존 학생의 원래 반은 확인하지 않아 강사가 다른 강사 반 학생을 자기 반에 끼워 넣을 수 있었음 (2) 미리보기에서도 scope 밖 매칭이 "추가"로 그대로 보여 존재를 알아내는 오라클이 됨. 원인은 새 `classifyRows`/`loadExistingStudents`가 `scope`를 아예 모르게 설계된 것 하나로 수렴 → `RowClassification`에 `"blocked"` kind를 추가하고 `classifyRows`가 `scope`를 받아 teacher scope의 담당 밖 매칭을 `preview.ts`(미리보기)·`apply.ts`(반영) 양쪽에서 가리도록 복원. `roster.test.ts`(단위)·`apply.test.ts`·`preview.test.ts`(통합)에 회귀 테스트 추가
- pii-auditor 점검: `maskExample`이 2글자 이름의 첫 글자를 그대로 보여주던 것(성씨 노출)을 전부 가리게 고치고 `mask.test.ts` 추가, `confirmColumns` 에러 메시지가 사용자가 지정한 시트 이름을 그대로 노출하던 것을 시트 순번으로 바꿈. `rosterImports.mapping` 방치 PII 정리(기존 백로그)는 새 구조에도 그대로 적용되는 걸 확인하고 백로그 문구만 갱신
- `pnpm audit`에서 새로 추가된 `xlsx`(SheetJS) npm 패키지(0.18.5)에 패치 없는 high 등급 취약점 2건(prototype pollution GHSA-4r6h-8v6p-xvw6, ReDoS GHSA-5pgg-2g8v-p4x9) 확인 — SheetJS가 npm에는 더 이상 패치를 안 올리고 자체 CDN으로만 배포해서 생긴 문제. `cdn.sheetjs.com`의 패치된 0.20.3 tarball로 교체해 `pnpm audit --prod` 통과 확인(남은 3건은 기존 `exceljs` 의존성 문제로 이 작업과 무관)
- `tests/e2e/roster.spec.ts`를 과정 현황/학생명부(classday 형식) 의존 옛 흐름에서 새 columns→class→ready 흐름으로 전부 다시 씀: 자동 열 인식으로 새 반을 만들고 재업로드 시 "그대로"가 뜨는지, 모호한 열을 사람이 고르는 화면이 뜨는지, 강사가 자기 명단을 올려 자기 반만 보는지(+ 다른 반 학생 상세 주소는 역할상 막히는지)
- `docs/plan/backlog.md` 정리: 이번에 사라진 기능(`classifyCourses`/`courseWarnings`)을 가리키던 백로그 항목 삭제, "강사가 다른 반 학생 주소로 들어가면 404" e2e가 실제로는 역할 차단만 증명한다던 항목은 이번 재작성으로 설명을 정직하게 고쳐서 해소(실제 scope 경계는 위 `apply.test.ts`/`preview.test.ts`의 `blocked` 테스트가 봄), 명단 양식/가짜 데이터 가드 항목은 새 구조에 맞게 문구만 갱신
- `pnpm verify`(typecheck, lint, test 278, guards 13+2 skip, check:copy, build, e2e 12) 통과
- 남은 일: PR 생성 → CI 확인 → 사용자 확인 후 병합. docs/perf 아래에 이미 병합된 PR #25 관련 문서(절감 효과 리포트)가 커밋 안 된 채 작업 디렉터리에 남아 있는 것을 발견 — 이 브랜치와 무관해 손대지 않음, 사용자에게 별도로 알림

### 2026-12-16 roster-import-v2 병합 (PR #23, Phase 5 작업 10·11 생략분 중 일부 뒤늦게 수행)

- 명단 올리기 개편(머리글 기반 파일 종류 판별, 학생명부 반 선택/생성, 강사 화면 업로드, ADR 0013) 브랜치를 병합 전 점검 에이전트(scope-auditor, pii-auditor)로 점검
- **고쳐서 커밋한 것 4건**: (높음) `applyRoster`가 목적지 반만 확인하고 이름+보호자 연락처로 매칭된 기존 학생의 **원래 반**은 확인하지 않아, 강사가 다른 강사 반 학생을 자기 파일에 끼워 넣어 반을 옮기고 학교/상태를 덮어쓸 수 있었음 → 원래 반도 `assertCanWriteClass`로 확인; (중간) 강사가 자신이 올리지 않은 가져오기(importId만 알면)를 이어받아 진행·취소·반영할 수 있었음 → `rosterImports.createdBy`로 본인 것만 허용; (중간) slot 확인 전 `mapping`에 학생 본인 전화번호·메모 열 원본이 설정에 없는데도 그대로 저장됨(`docs/plan/backlog.md`에 있던 Phase 2 백로그 중 1건) → 설정에 정의된 열만 남기도록 고침; (중간) 강사 시야에서 다른 반 소속 학생과의 매칭이 "변경/그대로"로 보여 존재·상태를 알아내는 오라클이 됨 → "다른 반 소속 학생" 오류로만 보이게 함
- 위 각각에 단위 테스트 추가(`apply.test.ts`, `preview.test.ts`), `tests/e2e/roster.spec.ts`를 새 단일 업로드+시간대 확인 흐름에 맞춰 고침
- `pnpm verify`(typecheck, lint, test 264, guards, check:copy, build, e2e 12) 통과 후 PR 생성, CI(`결과 모음`) 통과 확인. Vercel 미리보기 배포 실패는 이 PR과 무관한 기존 환경변수(`APP_URL`/`REPORT_BASE_URL`) 미설정 문제로 확인(직전 PR #20에서도 동일하게 실패)하고 넘어감. 사용자 확인 후 `main`에 병합
- 남은 일: roster_imports preview 자동 정리(방치된 가져오기를 시간 지나면 `cancelled` 처리) 1건은 여전히 백로그(`docs/plan/backlog.md`)
- `/ui-check`, Vercel 미리보기 수동 확인(카카오톡 인앱 등)은 이번에도 하지 않음

### 2026-12-16 Phase 5 닫기 (작업 10·11 생략)

- 사용자 결정: "10~11 생략하고 일단 main에 병합해줘." → e2e, 점검 에이전트(scope/pii/copy/spec), Vercel 미리보기 수동 확인을 모두 건너뛰고 보고서 작성 후 병합 진행
- `pnpm verify:fast`만 재확인(typecheck/lint/test 244/guards 13+2 skip/check:copy 모두 통과), 전체 `pnpm verify`(build+e2e)는 로컬에서 돌리지 않음 — PR을 올리면 CI가 자동으로 돌리고, 실패하면 병합하지 않는 원칙은 유지
- `docs/reports/phase-5.md` 작성: 완료 기준 3개 중 수동 확인이 필요한 부분은 '미확인'으로 정직하게 표시, 7절에 생략한 점검 목록과 남은 위험을 정리
- `docs/runs/phase-5/state.md`의 작업 10·11을 "생략(사용자 결정)"으로 표시해 완료로 기록하지 않고 왜 끝났는지 남김
- 다음은 PR 생성 → CI 확인 → 병합

### 2026-12-16 Phase 5 작업 9 — 내보내기와 발송 화면, 홈, 서랍 구역

- `getSendBoard`에 `batch`(현재 주 배치 id·내보낸 때·발송 표시), `linkExpiry`(기한 일수·표시용 날짜), `history` 각 주에 `exportedAt`/`sent`를 추가. `/t/send/[weekId]`(`SendScreen.tsx`): 통계 카드 3개, 엑셀 내려받기(클릭하면 짧게 뒤 `router.refresh()`로 방금 만든 배치 반영), 체크리스트 4개 + '발송 완료로 표시'(체크 4개 + 내려받기 후에만 활성, `markSentAction`), 발송 이력 표. `/t/send` redirect 라우트와 메뉴 항목(`내보내기와 발송`) 추가
- `src/server/report/home.ts`(`getHomeBoard`): `getWeekBoard`+`getFeedbackBoard`+미디어 단계+`exportBatches`를 모아 6단계 진행 상태(수업 기록→원고 사진→피드백 작성→승인→엑셀 내보내기→발송 완료), 숫자 카드 4개, 지금 할 일(최대 6개, 검사 경고→작성 전→메모 없음→사진 없음 순), 지난주 리포트 열람(학생별 열람 시각)을 계산. `/t`(`HomeBoard.tsx`)를 Phase 1 셸에서 교체
- `/t/students` 서랍에 '글 모음'(`listStudentPortfolio`, 첨삭본 '고쳐 쓴 글' 썸네일), '보낸 리포트'(`listSentWeeklyReports`, 주차·열람 여부·미리보기 링크) 구역 추가
- 아키텍처 가드(`components는 server를 가져오지 않는다`)에 걸려 `HomeBoard.tsx`가 `@/server/report/home`의 타입을 `import type`하던 것을 로컬 타입 선언으로 바꿈 — 다른 컴포넌트(`StudentsTable.tsx` 등)와 같은 패턴
- 로그인 캡처(mailpit 경유, `pnpm db:seed`의 `seedWeeklyReportDemo` 데이터)로 홈/학생/발송 화면 확인: 390px·1366px 모두 가로 스크롤 없음, 콘솔 오류 없음. 캡처 중 학생 서랍 '보낸 리포트' 목록에서 React key 중복 오류를 발견(같은 학생에게 반복 시드로 생긴 여러 `share_links`가 같은 `draftId`를 key로 써서) → `listSentWeeklyReports`가 `shareLinkId`를 돌려주고 그것을 key로 쓰도록 수정. 같은 주를 여러 번 내보내면 실제로 서로 다른 링크가 여러 개 쌓이는 것은 의도된 동작(이전 링크를 취소하지 않음, 작업 8)이라 목록에 여러 줄 보이는 것 자체는 버그 아님
- (버그 아님, 픽스처 데이터 차이) 홈 화면 숫자 카드가 모두 0으로 보인 것은 `pnpm db:seed`가 수강 시작일을 스크립트 실행일(오늘)로 넣어서, 시드가 미리 만들어 둔 지난 주차(2026-12-12)에는 아직 그 학생이 등록되지 않은 것으로 계산되기 때문(Phase 3 노트와 같은 종류의 차이)
- `pnpm verify:fast` 통과(typecheck, lint, test 244, guards 13+2 skip, check:copy)
- 다음은 작업 10: e2e, check:copy, 점검 에이전트(pii, scope, copy, spec) → `/phase-close`

### 2026-12-16 Phase 4 닫기 점검

- `pnpm verify` 통과(typecheck, lint, test 209, guards 13+2 skip, check:copy, build, e2e 12)
- 점검 에이전트 4개(scope, pii, copy, spec) 완료. **고쳐서 커밋한 것 4건**:
  1. (copy-reviewer) 어휘 점수가 지난주보다 내려갔을 때 문자 미리보기 문구가 `"지난주 {n}%"`였는데, 실제로 채워 넣는 값은 이번 주(하락한) 점수라 학부모가 지난주 점수로 오인할 수 있었음 → `config/cosmo/message-format.json`의 `compare.down`을 `"이번 주 {n}%"`로 수정, `board.test.ts`에 하락 케이스 테스트 추가
  2. (spec-checker) 결석한 학생도 `saveFeedback`이 그대로 저장을 받아줘 `feedback_drafts` 행이 생기던 것 → 서버에서 결석이면 거부하도록 수정, 화면도 결석 학생을 고르면 작성 칸 대신 "결석한 주입니다. 이번 주 리포트를 보내지 않습니다." 안내 카드로 바꿈(시안 `drawReview`의 결석 분기와 일치)
  3. (spec-checker) "승인하면 다음 작성 전 학생으로 이동"(사양 62행)이 구현에 없어 승인 후 같은 화면에 머물렀음 → 승인 시 `?student=` 쿼리를 지우고 이동해 서버의 기본 선택 로직을 타게 함. 이 기본 선택 로직도 결석 학생을 다음 대상으로 잘못 고르던 것을 함께 고침(`[weekId]/page.tsx`)
  4. (scope-auditor) `unapprove`가 이미 draft/needs_fix인 초안에도 동작해 실제로는 아무것도 안 바뀌었는데 `feedback.unapprove` 감사 로그가 쌓이던 것 → `status !== 'approved'`면 no-op하도록 수정
  - 덤으로 (spec-checker) "학부모에게 보이는 문장" 미리보기에 강점·보완점만 있고 코멘트가 빠진 것을 발견해 한 줄 추가(`board.ts`가 이미 계산해 두고 화면에서만 안 쓰던 값)
- **낮은 심각도라 고치지 않고 `docs/plan/backlog.md`에 적은 것 5건**: 금지 표현 빨간 글씨 미리보기 없음(정보 자체는 검사 목록에 이미 나옴, Phase 5 리포트 미리보기와 함께), `/t/review` 전용 scope 가드 테스트 부재(로직 자체는 안전함을 수동 확인), `requireRole` 문서 규칙과 `requireStaff` 사용 불일치(여러 역할이 쓰는 화면이라 의도된 것), 문장 모음 금지 표현 테스트 위치가 설계 문서와 다름(기능은 `pnpm check:copy`로 커버됨), 마이그레이션 파일명이 설계 문서의 가제(`0004_feedback`)와 다름(문서만 실제 파일명으로 고침)
- **확인만 하고 넘어간 것**: "지난주 문장 가져오기" 버튼이 시안보다 위쪽(작성 칸 앞)에 있음 — 배치만 다르고 기능 차이 없어 그대로 둠
- pii-auditor는 문제 없음(AI 호출 코드 없음, 로그에 PII 없음, audit_logs에 원문 텍스트 없음, URL에 이름·전화번호 없음)
- 완료 기준 4개 모두 확인: 반 학생 피드백 작성·승인(검사 경고 시 승인 버튼 꺼짐) `actions.test.ts`, 문장 모음 호칭 치환 `honorific.test.ts`+`board.test.ts`, 문자 미리보기 2000바이트 초과 경고 `board.test.ts`(이번에 통과/초과 두 케이스 모두 추가), AI API 호출 코드 없음(`@anthropic-ai/sdk` 의존성 없음, `src/server/llm/` 없음)
- 다음은 보고서 작성, PR, 병합 확인

### 2026-12-16 Phase 4 작업 5 `/ui-check` — `/t/review/[weekId]`

- 로그인 캡처(mailpit 경유)로 구현과 시안 `#review`를 비교. 구조는 대체로 일치. 차이 3건을 모두 '의도한 차이'로 확정, 코드 수정 없음
  1. "자동 검사"(구현) vs "자동 검증"(시안 h3 한 곳): `docs/spec/teacher-screens.md`는 상태명·버튼·요약 문구 모두 "검사"로 통일(검사 경고, 검사 목록, 검사 통과 모두 승인), 구현도 내부적으로 일관되게 "검사"만 씀. 시안 쪽의 그 한 곳이 자기 문서 안에서도 어긋나는 것 → 구현 유지, 시안은 고치지 않는 파일(AGENTS.md 규칙 9)이라 그대로 둠
  2. 통과 시 한 줄 요약(구현) vs 4개 항목 체크리스트 항상 표시(시안): 시안의 해당 화면은 'AI 피드백 검토'(AI 초안 수정, '다시 만들기' 버튼 포함) — Phase 9 전용 기능이고 Phase 4 설계 문서(`phase-4-feedback.md` 64행)에 "AI 문구 없음은 의도한 차이"로 이미 명시됨. 한 줄 요약은 AGENTS.md의 단순함 원칙과도 맞음 → 구현 유지
  3. SMS 미리보기 문구 차이: 구현은 `config/cosmo/message-format.json`의 `weeklyLms`를 그대로 씀(`board.ts`의 `buildWeeklyMessage`, AGENTS.md 규칙 6과 일치). 시안의 `smsText()`는 데모용으로 하드코딩한 별개 문자열이라 애초에 같을 이유가 없음 → 구현이 맞음
- (참고, 버그 아님) 메뉴 배지 숫자가 0으로 보이는 것은 오늘 날짜가 seed 주차와 안 맞는 픽스처 날짜 차이 — Phase 3 노트(작업 13·15)와 같은 종류
- 작업 5 완료 처리. 다음은 작업 6 e2e

### 2026-12-16 Phase 3 PR에 권한 모델 결정 반영

- 사용자 결정(ADR 0010): 쓰기는 역할과 상관없이 `staff_class_assignments`에 그 반 담당으로 있어야 통과. `src/server/auth/scope.ts`에 `assertCanWriteClass(scope, classId, db)` 추가 — hq_admin도 예외 없음
- 수업 기록·점수·과제 쓰기 함수 9개(`saveRecord`, `setScore`, `createAssignment`, `updateAssignment`, `archiveAssignment`, `toggleStatus`, `ensureWeek`, `updateWeekInfo`, `ensureAssessment`)에 기존 `assertClass`와 함께(또는 대신) 적용
- 테스트: `scope.test.ts`에 담당 지점장 통과/비담당 지점장 404/본사 비담당 404/담당 강사 통과 4개 추가. 기존 `board.test.ts`/`score.test.ts`/`assignments/queries.test.ts`의 teacher scope fixture는 `scope.classIds`만 있고 `staff_class_assignments` 행이 없어 깨졌던 것을 fixture에 행을 추가해 고침
- `docs/spec/teacher-screens.md` 권한 절, `docs/plan/backlog.md`(결정 필요 항목 삭제), `docs/reports/phase-3.md` 7·8절 갱신
- `pnpm verify:fast` 통과. Phase 3 PR(#17)에 커밋해 CI 통과 후 병합 예정

### 2026-12-16 Phase 3 닫기

- `pnpm verify` 통과(typecheck, lint, test 171, guards 13+2 skip, check:copy, build, e2e 11). e2e `roster.spec.ts`에서 두 가지 버그를 고쳐 통과시킴: (1) `beforeAll` 정리가 classes를 지울 때 Phase 3가 추가한 `class_weeks`/`lesson_records`/`assessments`/`assessment_results`/`assignments`/`assignment_status`를 먼저 지우지 않아 FK 위반 — 정리 순서에 추가. (2) "담당 강사 저장"이 서버 액션(fetch 기반)이라 클릭이 완료를 기다리지 않아, 동시에 다른 e2e 파일이 돌 때 배정이 끝나기 전에 강사로 로그인해 "담당 반 없음"으로 보이는 경합 — 클릭을 POST 응답과 함께 기다리도록 수정
- 점검 에이전트 4개(scope, pii, copy, spec) 완료. **scope-auditor가 높음 등급 IDOR 3건 발견해 바로 고침**: `saveRecord`(lessons), `setScore`(assessments), `createAssignment`/`updateAssignment`/`toggleStatus`(assignments)가 반(classId)·주차(weekId)·과제(assignmentId)의 scope는 검사하면서 같이 받는 `studentId`가 그 반에 실제 등록된 학생인지는 검사하지 않아, 강사가 자기 반/주차에 임의의 studentId로 출결·메모·점수·과제 완료 기록을 써넣으면 그 학생의 실제 담당 강사가 보는 집계(`completionRate`, `vocabHistory`)에 섞여 들어갈 수 있었음. `src/server/auth/scope.ts`에 `assertEnrolledInClass(studentId, classId, db)`를 추가해 네 함수 모두에 적용하고 회귀 테스트 4개 추가(`board.test.ts`, `score.test.ts`, `assignments/queries.test.ts`)
- pii-auditor는 문제 없음(메모 원문·이름·전화번호가 로그/URL/AI 요청으로 새는 곳 없음), 다만 copy-reviewer·spec-checker와 공통으로 `t/record/[weekId]/page.tsx`의 안내문 "관찰 메모는 짧게 써도 AI가 문장으로 정리합니다"가 Phase 1~8 AI 기능 금지(AGENTS.md 규칙 3, ADR 0009)를 어기는 것으로 지적 → AI 언급을 빼고 "관찰 메모는 짧게 써도 됩니다."로 고침
- spec-checker가 "학생별 과제" 카드에 시안의 종류 표시(`기타` pill)가 빠진 것을 지적 → "반 공통 과제"와 같은 `기타` pill을 추가해 통일(작업 12의 임시 결정 — 빠른 추가에 종류 선택이 없어 항상 기타로 저장 — 과 일관되게)
- 나머지 지적은 고치지 않고 이유와 함께 `docs/plan/backlog.md`에 적음: (1) 지점장/본사가 `requireRole` 없이 강사 쓰기 액션을 그대로 호출할 수 있는 것 — Phase 1부터 있던 패턴이고 권한 모델 변경은 사용자 결정 필요. (2) 상단 `ClassWeekBar`(쿠키)와 `/t/students`의 자체 반 탭(쿼리)이 따로 노는 것 — Phase 3가 상단 바를 추가하며 드러난 불일치. (3) `StudentsTable`의 "상태" 열이 사양/시안에 없는 것 — Phase 2부터 있던 것
- `docs/reports/phase-3.md` 작성. 다음은 Phase 4

### 2026-12-16 Phase 3 작업 10 `/ui-check` 모바일(390px) — `/t/record/[weekId]`

- 재캡처본(`t_record_..._mobile.png`)과 시안(`mockup_record_mobile.png`)을 비교해 지난 세션이 남긴 5개 차이를 모두 확정. 코드 수정 없음
  1. 출결 버튼 배치(시안은 세로 2단, 구현은 가로 한 줄): 시안 HTML에서 출결 버튼 div에 `class="seg att"`가 붙어있는데, 같은 CSS 파일에 전혀 다른 용도(사진 선택 위젯)로 쓰는 `.att{display:grid;...}` 규칙이 `.seg`보다 뒤에 있어 의도치 않게 그리드로 겹쳐 적용된 것 — **시안 자체의 CSS 클래스 충돌 버그**. 시안의 다른 모든 `.seg`(상단 탭, "2026년 12월" 토글 등)는 가로 한 줄 pill로 렌더링되고, 구현(가로 한 줄)이 의도된 디자인과 일치 → 수정 안 함
  2. 과제 체크 개수(시안 3개, 구현 1개): `StudentCard.tsx`는 이미 `dueAssignments` 배열 전체를 체크박스로 렌더링해 여러 개를 지원함. 이번 캡처 픽스처 데이터에 그 주 마감 과제가 1개뿐이라 1개만 보인 것 — 구현 정상, 픽스처 데이터 차이 → 수정 안 함
  3. 결석 학생 안내 문구: `StudentCard.tsx:125-128`에 시안과 동일한 문구가 이미 있음 — 확인 완료, 문제 없음
  4. 임시저장/AI 정리 버튼: 사용자 확인 결과 자동저장으로 대체, 버튼 없음이 맞음(현재 상태 유지) — Phase 3는 AI 없음(AGENTS.md 규칙 3)과 일치
  5. 반 이름/주차 표기 차이(시안 '예비초6 논리반'/'3주 12월 19일(토)', 구현 '예비6 논리반'/'12월 3주차'): 사용자 확인 결과 픽스처 데이터 차이, 코드는 정상
- 작업 10 완료 처리. 다음은 작업 11 `/ui-check` PC(1366px)

### 2026-12-16 Phase 3 작업 11 `/ui-check` PC(1366px) — `/t/record/[weekId]`

- 데스크톱(1366px) 캡처와 시안(`mockup_record_desktop.png`)을 비교. 작업 10의 5개 항목(출결 버튼 배치, 과제 체크 개수, 결석 문구, 임시저장 버튼, 반 이름 표기)은 같은 원인으로 데스크톱에서도 재확인, 재론 불필요
- 음성 입력 버튼 차이는 버그 아님으로 확정 — `docs/spec/teacher-screens.md`(31행), `phase-3-lessons.md`(7행)에 Phase 8 전 숨김이 명시된 사양, 구현이 맞음
- 사이드바 비교: 구현은 홈/수업/반과 학생만, 시안은 수업 기록/과제 관리/리포트/AI 피드백 검토/내보내기와 발송/월간 리포트까지 포함 — 버그 아니고 아직 안 만든 후속 Phase 기능이라 예상된 차이 (모바일 때와 같은 논리)
- 데스크톱 전용 레이아웃(가로 스크롤, 카드 폭, 정렬) 확인: 가로 스크롤 없음, 카드 폭/정렬 시안과 일치. 추가 차이 없음
- 작업 11 완료 처리. 다음은 작업 12 과제 관리 화면

### 2026-12-16 Phase 3 작업 12 과제 관리 화면 `/t/homework`

- `src/server/assignments/queries.ts`에 `listDueWithStatus` 추가(스코프 검사 포함, 테스트 추가). 그 위에 반 공통 과제(추가/수정), 학생별 과제(추가/수정), 이번 주 마감 과제 완료 체크표(학생 × 과제, 칸 클릭 토글, n/총 요약) 화면 구성
- 빠른 추가 입력창에는 종류(kind) 선택이 없어 종류는 항상 `other`("기타" 표시)로 저장 — 임시 결정. 되돌리는 법: 추가 행에 종류 select를 붙이면 됨
- 사이드바에 "수업 기록", "과제 관리" 링크를 추가(`nav.ts`) — 이전 작업(6~10)에서 `/t/record`가 구현됐는데도 사이드바 링크가 빠져 있던 것을 함께 바로잡음
- `/ui-check` 모바일(390px), PC(1366px): 로그인 캡처로 시안과 비교. 2단 카드 배치, 완료 체크표 열 구성, 문구 모두 일치. 모바일은 구현이 1단으로 접히는데 시안은 2단 그리드가 390px에서 접히지 않아 가로 스크롤이 생김(시안 자체의 반응형 누락) — 구현(1단)이 맞음, 수정 안 함(작업 10/11과 같은 유형의 시안 쪽 문제)
- 학생별 과제/완료 체크표가 빈 화면으로 보인 것은 개발 DB에 이번 주 개인 과제·이번 주 마감 과제가 아직 없어서(픽스처 데이터 차이) — 로그인 스모크 테스트로 추가·수정이 실제로 반영되는 것은 확인함
- 작업 12 완료 처리. 다음은 작업 13 반과 학생 열

### 2026-12-16 Phase 3 작업 13 반과 학생 열 — 최근 어휘, 과제 완료율

- `/t/students` 표에 '최근 어휘'(작은 선 그래프 + 최근 % , `src/components/teacher/VocabSpark.tsx`)와 '과제 완료율'(막대 + %) 열 추가. 서랍에 '어휘 성취도 (최근 4주)' 큰 그래프 + 주차 날짜 추가
- 기존 `vocabHistory`(어휘), `completionRate`(과제, 최근 28일 창) 서버 함수를 그대로 재사용 — 새 서버 로직 없음. 과제 완료율 창은 어휘 4주 창과 맞춰 28일로 임시 결정(되돌리는 법: `RECENT_WINDOW_DAYS` 상수만 바꾸면 됨)
- `/ui-check` 모바일/PC: 표 자체는 기존 Phase 2 레이아웃 그대로라 가로 스크롤은 표 안쪽 스크롤(기존 동작, 새로 생긴 문제 아님)만 있고 페이지 전체 스크롤은 없음
- 개발 DB에는 이번 주 어휘 점수·마감 과제 기록이 있는 학생이 없어 두 열 모두 "기록 없음"/"과제 없음" 빈 상태로 보임(표시 자체는 정상 동작) — 코드 리뷰로 최근 % 계산(배열에서 뒤에서부터 null 아닌 값 찾기)과 막대 폭 계산을 확인함
- 작업 13 완료 처리. 다음은 작업 14 서랍 그래프

### 2026-12-16 Phase 3 작업 14 서랍 그래프 확인

- 서랍 그래프(어휘 성취도 최근 4주)는 작업 13에서 이미 구현됨 — 이번 작업은 `/ui-check`로 서랍을 열어 확인만 함
- 모바일(390px), PC(1366px) 모두 행을 눌러 서랍이 열리고 "어휘 성취도 (최근 4주)" 카드가 시안과 같은 제목, 위치로 보임. 가로 스크롤 없음
- 개발 DB에 해당 학생의 이번 주 기록이 없어 "기록이 없습니다." 빈 상태로 보임 — 빈 값 처리 정상 동작 확인, 코드 수정 없음
- 작업 14 완료 처리. 다음은 작업 15 홈 카드

### 2026-12-16 Phase 3 작업 15 홈 카드 `/t`

- Phase 1 때 빈 자리였던 `/t` 홈을 "이번 주 수업 기록 n/m명 입력" 카드 + "수업 기록 바로 가기" 링크 하나로 채움. 전체 홈(진행 단계, 숫자 카드, 지금 할 일)은 사양대로 Phase 5에서 만듦 — 지금은 이 카드만
- n/m은 `getWeekBoard`의 학생 목록에서 출결 기록이 있는 인원/전체 인원으로 계산(새 서버 로직 없음, 기존 함수 재사용)
- `/ui-check` 모바일/PC: 가로 스크롤 없음, 카드 모양이 다른 화면의 카드와 일치. 담당 반 데이터가 이번 주 등록 학생과 안 맞아 0/0명으로 보이는 것은 기존에 알려진 픽스처 날짜 차이(작업 13 노트와 같은 원인), 코드는 정상
- 작업 15 완료 처리. 다음은 작업 16 e2e

### 2026-12-16 Phase 3 작업 16 e2e `tests/e2e/record.spec.ts`

- 설계 문서 5절 그대로: 전용 지점·반·학생 6명을 DB에 직접 심고 강사 로그인 → `/t/record`에서 6명 결석 처리 → 저장 확인 → 새로고침 → 그대로 남는지, 가로 스크롤 없는지 확인. mobile 프로젝트에서만 실행(OTP 메일함 경합 방지, 390px 요구사항과도 맞음)
- `pnpm test:e2e` 전체 20개 중 11개 통과, 9개는 프로젝트 제한으로 정상 skip, 실패 없음
- `pnpm verify` 실행(빌드, e2e 포함) 예정 — Phase 닫기 전 확인
- 작업 16 완료 처리로 Phase 3 설계된 작업 모두 끝. 다음은 `/phase-close`

### 2026-12-15 Phase 2 닫기

- `pnpm verify` 통과(132 test, 13 guards+2 skip, e2e 10, build). 점검 에이전트 3개(scope 0건, pii 2건, spec 3건) 완료, 지적 5건 모두 `docs/plan/backlog.md`에 기록(운영 전 PII 정리 2건은 라벨을 `[운영 전, Phase 5 배포 전]`로)
- 완료 기준 "강사가 다른 반 학생 주소로 들어가면 404"는 `/t/students`에 학생별 URL이 없어 문구 그대로는 확인 대상이 없음 — e2e(담당 반 인원 수)와 `scope.test.ts`의 `assertStudent` notFound로 경계만 검증, 통과로 표기하지 않음
- `docs/reports/phase-2.md` 작성. 다음은 Phase 3

### 2026-12-15 Phase 2 작업 11 `/admin/roster-export` + 관리자 메뉴

- `(admin)/admin/roster-export/route.ts`: GET 라우트 핸들러, `requireRole("hq_admin","branch_manager")` + `scopeFor`로 범위 확인 후 기존 `exportRoster` 액션(권한, scope 필터, audit 기록은 이미 작업 4에서 구현됨) 호출, xlsx로 응답(`Content-Disposition` 첨부). `NextResponse` body는 `Buffer`를 바로 못 받아(`BodyInit` 아님) `Uint8Array`로 감쌈
- 이 Next 버전에서도 `redirect()`/`notFound()`가 Route Handler에서 동작함을 문서로 확인(`node_modules/next/dist/docs/app/api-reference/functions/{redirect,not-found}.md`) — `requireRole` 그대로 재사용 가능
- `components/admin/nav.ts`에 '반'(`/admin/classes`), '학생'(`/admin/students`) 메뉴 추가(둘 다 hq_admin/branch_manager). '명단 올리기'는 작업 12에서 `/admin/roster-import` 페이지와 함께 추가 예정
- 전용 시안이 없어 다운로드 링크는 `/admin/students` 페이지 상단에 "명단 내려받기 (xlsx)" 한 줄로 최소 추가(기존 `.editLink`/`.hint` 스타일 재사용, 새 CSS 없음)
- `pnpm verify:fast` 통과. 확인 항목이 `pnpm verify:fast`뿐이라 `/ui-check` 생략(설계대로). 다음은 작업 12 `/admin/roster-import`

### 2026-12-15 Phase 2 작업 10 `/admin/students`

- `/ui-check`: 작업 9와 같은 이유(로그인 시드 도우미 없음)로 실제 로그인 캡처는 보류 — 비로그인 `/admin/students` 요청이 `/login`으로 307 되는 것만 확인(`curl`)
- `pnpm verify:fast`는 이전 세션에서 확인 완료. 작업 10 완료 처리, 다음은 작업 11 `/admin/roster-export` + `nav.ts`

### 2026-12-15 Phase 2 작업 9 `/admin/classes` (목록, 수정, 담당 강사 지정)

- `src/server/roster/queries.ts`에 `getClass`, `listClassTeacherIds`, `listBranchTeachers`(`assertBranch`로 지점 확인, `role=teacher`만), `getGuardians`, `getStudentEnrollment` 추가, 테스트(`queries.test.ts`) 포함
- `/admin/classes` 목록 + `[id]` 상세(수정, 담당 강사 지정) 화면 추가. 참고용 시안 없음 — `admin/branches`, `admin/staff` 패턴 그대로 따름
- `/ui-check`: 이번 Phase도 로그인 시드 도우미(`db:seed`는 아직 스텁, e2e `seedAuthFixtures`는 전용 지점/직원만 넣고 반·학생 데이터는 없음)가 없어 실제 로그인 캡처는 보류 — 작업 10·11과 같은 이유. 비로그인 `/admin/classes` 요청이 `/login`으로 307 되는 것만 확인
- `pnpm verify:fast` 통과(이전 세션에서 확인). 작업 9 완료 처리, 다음은 작업 10 `/admin/students`

### 2026-12-14 Phase 2 작업 5 import parse, courses, slot, roster

- `src/server/roster/import/`에 `parse.ts`(`parseSheet`: 시트/머리글 읽기, 빈 줄 제거, 필요한 열이 없으면 오류), `courses.ts`(`readCourses`, `classifyCourses`), `slot.ts`(`slotFromFileName`), `roster.ts`(`readRoster`, `classifyRoster`) 추가. 열 이름, 패턴은 모두 `config.classdayImport`에서 읽고 코드에 하드코딩하지 않음
- DB 쓰기(반영)는 다음 작업(apply.ts)에서 — 이번 작업은 순수 함수만, DB 접근 없음
- exceljs 4.4.0이 전역 `Buffer` 타입을 `ArrayBuffer` 확장으로 선언해 `@types/node`의 제네릭 `Buffer`와 충돌 → `parse.ts`에서 `workbook.xlsx.load` 호출 지점에만 캐스트(업스트림 타입 선언 버그, 우리 코드 문제 아님)
- `courses.test.ts`, `slot.test.ts`, `roster.test.ts` 13개 모두 통과(가짜 과정 현황/학생명부 fixture로 직접 검증). `pnpm verify:fast` 통과

### 2026-12-14 Phase 1 닫기

- `pnpm verify` 재실행 중 `test:e2e`의 "강사가 /admin 주소로 들어가면 404를 본다"가 전체 스위트에서만 실패 발견 → 로컬 Supabase 메일 OTP 레이트리밋(`max_frequency: 1s`, `over_email_send_rate_limit` 429)에 걸린 것으로 확인. `supabase/config.jsonc`를 `1ms`로 낮추고 재시작 후 통과 (로컬 전용 설정, 운영 영향 없음)
- 점검 에이전트 4종 실행: scope-auditor, pii-auditor, copy-reviewer 모두 문제 없음. spec-checker가 설계와 다른 점 4개를 찾음(마이그레이션 번호, 로그인 폴더 구조, pnpm/Supabase 설정 파일명은 기능 영향 없는 버전 차이; `changeRole`이 본사 계정을 지점 있는 역할로 내리는 케이스를 지원하지 않는 것은 함수 시그니처가 애초에 `branchId`를 안 받아서 생긴 설계상 제약 — 완료 기준은 안 깨짐, 백로그에 기록)
- `docs/reports/phase-1.md` 작성, 완료 기준 4개 모두 통과 확인

### 2026-12-14 Phase 1 작업 13 e2e auth (완료, Phase 1 작업 끝)

- `tests/e2e/helpers/seed.ts`(dotenv + postgres-js로 실제 dev DB에 지점 1 + 직원 4명 upsert/삭제), `helpers/mailpit.ts`(Mailpit API로 최신 메일에서 `/auth/v1/verify` 링크 추출), `helpers/login.ts`(`loginAs`: 로그인 폼 제출 → 메일 링크 이동, 우회 로그인 코드 없음). `playwright.config.ts`에 `globalSetup` 등록(시드 생성, 반환한 함수로 정리)
- `tests/e2e/auth.spec.ts`: 역할 3종 로그인 후 메뉴 확인(강사 '홈'만, 지점장 '직원'만, 본사 '지점'+'직원'), 강사의 `/admin` 접근 404, 비활성화된 계정은 로그인 링크를 눌러도 `/login?error=inactive`로 — 전부 실제 로컬 Supabase + Mailpit으로 확인(mock 없음)
- 같은 메일 주소로 OTP를 중복 요청하면 이전 토큰이 즉시 무효가 됨 → 이 파일은 `desktop` 프로젝트에서만, `serial` 모드로 실행(주소 공유로 인한 경합 방지). `mobile` 프로젝트는 건너뜀 — 반응형 확인은 `/ui-check` 몫
- **버그 발견**: `(admin)/admin/layout.tsx`의 `requireRole()`이 던지는 `notFound()`가 같은 폴더의 `(admin)/admin/not-found.tsx`로 떨어지지 않고 Next 기본 404로 감 (레이아웃 안에서 던진 notFound는 그 레이아웃이 속한 세그먼트가 아니라 한 단계 위 경계를 찾음). 작업 11의 가정("notFound()가 이 not-found.tsx로 떨어짐")이 틀렸던 것 — `not-found.tsx`를 `(admin)/` 레벨로 옮겨 해결. 404 화면 문구는 그대로("페이지를 찾을 수 없습니다.")
- `supabase/config.jsonc`의 `auth.additional_redirect_urls`에 `http://127.0.0.1:3000/auth/callback`, `http://localhost:3000/auth/callback`이 빠져 있어 로그인 메일 링크가 `/auth/callback`이 아니라 `site_url` 루트로 리다이렉트됨 → 추가 후 `supabase stop && supabase start`로 반영. 운영 Supabase 프로젝트의 redirect URL 허용 목록에도 같은 경로를 추가해야 함(정할 것 — 운영 메일 발송 항목과 함께 처리)
- `pnpm verify:fast`, `pnpm test:e2e` 모두 통과. Phase 1 작업 13개 전부 끝 — 완료 기준 4개(역할별 메뉴, 강사 `/admin` 404, 비활성 로그인 불가, 역할변경/비활성 audit_logs)는 단위+e2e로 확인됨. 다음은 `/phase-close`

### 2026-12-14 Phase 1 작업 12 지점, 직원 화면

- `org/queries.ts`, `org/actions.ts`에 `db` 기본값(`defaultDb`) 적용 마무리: `staff/actions.ts`(`inviteStaff`/`changeRole`/`setActive` 호출), `staff/page.tsx`, `staff/[id]/page.tsx`에 남아있던 `db` import와 인자를 제거. `pnpm verify:fast` 통과(가드 테스트 포함)
- 전용 시안이 없어(관리자 표 화면) 작업 10, 11과 같은 이유로 실제 로그인 캡처는 보류 — 비로그인 `/admin/branches`, `/admin/staff` 요청이 `/login`으로 307 되는 것만 확인

### 2026-12-14 Phase 1 작업 11 관리자 셸

- `src/components/admin/nav.ts`(배열, 항목별 `roles`로 접근 역할 지정: 지점은 `hq_admin`만, 직원은 `hq_admin`/`branch_manager`), `AdminNav.tsx`(역할로 필터링해 렌더링). 전용 시안이 없어 강사 셸 CSS(`admin-shell.module.css`)를 그대로 옮기고 로고 문구만 "COSMO Admin"으로 바꿈
- `(admin)/admin/layout.tsx`에서 `requireRole('hq_admin', 'branch_manager')` + 상단 이름/로그아웃, `page.tsx`는 "메뉴에서 항목을 선택하세요." (실제 지점/직원 화면은 작업 12), `not-found.tsx`/`error.tsx`는 문구만(내부 정보 없음) — 강사가 `/admin`으로 들어오면 `requireRole`의 `notFound()`가 이 `not-found.tsx`로 떨어짐
- 가드 테스트(`components는 server를 가져오지 않는다`)에 걸려 `nav.ts`/`AdminNav.tsx`가 `@/server/auth/types`의 `Role`을 쓰지 않고 로컬 `AdminRole` 리터럴 유니언을 따로 둠
- `pnpm verify:fast` 통과. 캡처는 작업 10과 같은 이유로 보류(로그인 시드 도우미 없음) — 비로그인 `/admin` 요청이 `/login`으로 307 되는 것만 확인

### 2026-12-14 Phase 1 작업 10 강사 셸

- `src/components/teacher/nav.ts`(배열, 이 Phase는 '홈'만), `TeacherNav.tsx`(활성 링크, 그룹 헤더), `teacher-shell.module.css`(시안 `.side`/`.nav`/`.top`를 토큰값 그대로 CSS Module로 옮김). `(teacher)/t/layout.tsx`에서 `requireStaff()` + 상단 이름/로그아웃(`signOut` 서버 액션), `t/page.tsx`는 "담당 반이 아직 없습니다"
- `pnpm verify:fast` 통과. `/ui-check`는 세션/시드 인프라(`db:seed`, e2e 로그인 도우미)가 아직 없어 실제 로그인 캡처는 보류 — 비로그인 `/t` 요청이 `/login`으로 307 리다이렉트되는 것만 확인. CSS 값은 시안에서 그대로 옮겨 수치 비교는 마쳤음. 다음에 시드/도우미가 생기면 캡처로 재확인

### 2026-12-12 클래스데이 내보내기 엑셀 v2

- 주간 엑셀 C열에 `문자`(완성본)를 두고 D~M열에 나눈 변수 10개. 클래스데이 템플릿 A `{문자}`, B 나눈 변수 (`docs/spec/classday-formats.md` 3절)
- `weeklyLms` 문안 변경: 수업 주제, 열람 기한 추가, "수업 사진" → "첨삭" (사용자 확인)
- 남은 확인: 클래스데이 변수 치환 시험에서 `{…}`가 그대로 옴. 원인 확인 후 문서 3절에 기록

### 2026-12-12 AI 없이 시작 (ADR 0009)

- Phase 4를 '주간 피드백 작성과 검토'(문장 모음, 검사, 승인)로 바꾸고, AI 초안과 손글씨 인식은 Phase 9(선택)로 옮김
- Phase 6은 AI 설정 대신 작성 지표와 기능 스위치, Phase 7 총평은 강사 작성, Phase 8은 음성 메모와 글 모음만
- 문장 모음 `config/cosmo/phrase-bank.json` 초안 추가

### 2026-12-12 클래스데이 양식 반영

- 실제 파일 3종(과정 현황, 학생명부, SMS 수신자 양식)으로 열 구성 확인 → `docs/spec/classday-formats.md`
- 빈 수신자 양식을 `config/cosmo/`에, 가짜 과정 현황, 학생명부를 `fixtures/classday/`에. 실제 학생, 직원 정보는 넣지 않음
- 반은 과정이 아니라 출석반 단위, 학생명부는 과정(시간대)별 파일, 보호자 이름 없음, 메모 열은 가져오지 않음
- 수신자 양식은 4행이 머리글(변수 이름), 5행부터 값 → `classday-export.json` 수정

### 2026-12-12 자동 실행 하네스

- 짧은 명령(`/phase N`, `이어서`), 실행 절차서, 상태 파일, 보고서 양식과 사실 모음 스크립트, 자동 이어 달리기(`loop.sh`)
- 컨텍스트 한도 훅(110k 경고, 140k 정지), 세션 시작 상태 주입, verify 간결 출력
- CI 재구성: 변경 감시, 하네스와 문서 점검, PR 댓글, main 실패 이슈, 야간 점검, 승인 후 DB 배포

### 2026-12-12 수업 장면 사진 삭제

- 수업 장면 사진 종류와 보호자 동의 장치를 사양, 데이터 모델, 리포트 구역 설정에서 지움 (ADR 0008이 0007을 대체)
- 학부모에게 보내는 사진은 첨삭본 중심. 강사 페이지 시안의 '수업 장면' 버튼 삭제, ADR 0007 상태를 대체됨으로, 미디어 규칙 정리

### 2026-12-12 하네스 구성

- AGENTS.md, CLAUDE.md, 하위 AGENTS.md 4곳 (intelligence, db, 리포트 페이지, 강사 화면)
- docs: Phase 카드, 화면 사양 2종, 데이터 모델 초안, 아키텍처, ADR 7건
- 하네스: 설정, 보호 훅, 경로별 규칙, 스킬 6개, 점검 에이전트 4개
- 검증 장치: 가드 테스트 5종, 문안 검사, verify, CI, config 초안, 프롬프트 v1, eval 사례
- 시안: 강사 페이지, 주간, 월간, A4 PDF (`docs/design/mockups/`)
