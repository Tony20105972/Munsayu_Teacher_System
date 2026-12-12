# Phase 8: 입력 고도화: 음성 메모, 손글씨 인식, 글 모음 (10일 이상)

## 목표
강사 입력 시간을 줄인다. 기능마다 켜고 끌 수 있고, 꺼도 Phase 1~7은 그대로 동작한다.

## 하지 않는 것
AI 서면첨삭 자체 (별도 구상). 학부모용 새 페이지.

## 공통: 기능 스위치
- `app_settings.features` (Phase 6): `{ voice, handwriting }`. 기본 false. 본사만 바꿈
- 각 기능의 버튼, 메뉴, 서버 액션은 스위치가 꺼져 있으면 렌더하지 않고 서버에서도 거부한다

## 8-1. 음성 메모 (2일)
- 수업 기록 화면 관찰 메모 칸의 '음성 입력' 버튼 (시안 위치 그대로)
- **1안 (기본):** 브라우저 음성 인식(Web Speech API, `ko-KR`). 서버 비용 없음. 지원하지 않는 브라우저면 버튼 숨김
- 받은 글은 메모 칸 끝에 덧붙이고, 강사가 고친다. 자동 저장은 Phase 3 그대로
- `src/components/teacher/VoiceMemoButton.tsx` (클라이언트), 상태: 대기 → 듣는 중(빨간 점) → 붙임
- 테스트: 지원 안 하는 환경에서 버튼 없음, 결과가 메모 끝에 붙음 (음성 인식 mock)

## 8-2. 손글씨 인식 (5일 이상)
첨삭본 사진의 학생 글을 글자로 읽어 저장한다. 쓰임: 글 모음 검색, 강사가 코멘트 쓸 때 참고, 이후 AI 첨삭 구상의 재료.

### 흐름
1. 원고와 사진 화면에서 '사진 속 손글씨를 글자로 읽기' 체크 (스위치 켜졌을 때만)
2. **이름 가리기:** 올린 사진 위에 네모를 그려 이름, 반, 번호 부분을 가린다. 가린 사본(`key_masked`)만 AI로 보낸다. 가린 영역을 정하지 않으면 읽기 버튼이 꺼짐
3. `readHandwriting(scope, assetId)` → `callStructured`(purpose `vlm`, `VLM_MODEL`, 이미지 입력, 출력 `{ text, lines: string[], unreadable: number }`)
4. `media_assets.ocr_text`, `ocr_run_id`, `ocr_status` 저장. 강사가 고칠 수 있음 (`ocr_text_final`)

### 데이터 추가
`media_assets`: `key_masked text null`, `mask_rects jsonb null`, `ocr_status text null check in ('pending','ok','failed')`, `ocr_text text null`, `ocr_text_final text null`, `ocr_run_id → ai_runs null`

### 규칙
- 가린 사본만 AI로 간다. 가드 테스트 추가: `readHandwriting`이 `key_masked`가 없으면 거부, 원본 키를 요청에 쓰지 않음
- 손글씨 VLM 평가는 별도 진행 중인 손글씨 인식 작업의 평가 세트와 결과를 보고 모델과 프롬프트를 정한다 (`prompts/handwriting_v1.md`)
- ocr 글은 학부모 리포트에 넣지 않는다 (이 Phase 범위에서는 강사 화면 전용)

## 8-3. 글 모음 (3일)
- `/t/students/[id]/portfolio`: 그 학생 첨삭본을 주차별로 (초고 → 첨삭 → 고쳐 쓴 글 한 줄), 과제별 필터, 월간 대표작 표시, 손글씨 글이 있으면 펼쳐 보기와 검색
- 서랍의 '글 모음'에서 이동
- 학부모 화면은 바꾸지 않는다 (월간 '이달의 글'이 학부모용 포트폴리오)

## 테스트
| 테스트 | 확인 |
|---|---|
| `VoiceMemoButton.test.tsx` | 지원 여부, 결과 덧붙이기 |
| `src/server/media/handwriting.test.ts` (mock LLM) | 스위치 꺼지면 거부, 가린 사본 없으면 거부, 저장 |
| `tests/guards/no-pii-to-ai.test.ts` 추가 | VLM 요청에 원본 키 없음 |
| `tests/e2e/features-off.spec.ts` | 스위치를 모두 끄면 Phase 1~7 e2e가 그대로 통과 |

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | 음성 메모 버튼 + 테스트 | `/ui-check` |
| 2 | 글 모음 화면 | `/ui-check` |
| 3 | `/db-change`: media_assets 손글씨 열 | 적용, 되돌리기 |
| 4 | 이름 가리기 도구, 가린 사본 생성 | 수동 |
| 5 | readHandwriting + 프롬프트 + 가드 | 단위, 가드 |
| 6 | 손글씨 평가 (비용 확인) | 진행표 기록 |
| 7 | features-off e2e | `pnpm test:e2e` |

## 완료 기준
각 기능을 끄고 켤 수 있고, 꺼도 Phase 1~7이 그대로 동작한다.

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 브라우저 음성 인식 사용 | 브라우저에 따라 음성이 외부 서버(구글, 애플)로 가서 글로 바뀐다. 학생 이야기가 담길 수 있음 | **멈춤** (개인정보) |
| 학생 손글씨 사진을 외부 AI로 보내기 | 이름을 가린 사본만 | **멈춤** (보호자 안내 필요 여부는 학원이 정함) |
| 손글씨 모델 | 손글씨 인식 작업 결과로 정함 | **멈춤** |
