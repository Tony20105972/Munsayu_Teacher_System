# 0005. 스펙트럼 결과는 읽기 전용 API로

- 상태: 제안 (Phase 7 전에 확정)

## 제안
스펙트럼 저장소에 `GET /api/external/results/:spectrumStudentId` (서비스 토큰, 요약만: 응시일, 영역별 수준, 리포트 링크)를 추가해 달라고 요청한다. COSMO는 `src/server/spectrum`에서 이 API만 부르고 결과를 저장하지 않는다(화면 표시 때 읽음).

## 확인할 것
- 스펙트럼 쪽 작업은 그 저장소 규칙에 따라 따로 진행
- 학생 연결은 이름과 학년으로 후보를 보여 주고 강사가 확정 (`students.spectrum_student_id`)
