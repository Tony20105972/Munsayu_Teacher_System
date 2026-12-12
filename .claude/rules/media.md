---
paths:
  - "src/server/media/**"
  - "src/app/(teacher)/t/photos/**"
---
# 사진, 미디어 규칙
- 저장소 버킷은 비공개. 공개 URL을 만들지 않는다. 화면에는 만료 1시간 서명 URL
- 업로드하면 EXIF 회전 보정, 긴 변 1600px WebP 사본 생성, EXIF 위치 정보 삭제
- 파일 이름, 저장 경로에 학생 이름을 넣지 않는다 (`media/<branchId>/<uuid>.webp`)
- 수업 장면 사진 종류를 만들지 않는다 (ADR 0008). 자료 종류는 첨삭본, 활동지, 판서, 기타뿐
- 사진 삭제는 `archived_at` + audit 로그
