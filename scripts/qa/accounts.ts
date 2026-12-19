// 점검 계정 8개. scripts/qa/seed.ts(만들기)와 tests/qa/setup.spec.ts(로그인 확인)가 같이 쓴다.
export type QaAccount = {
  email: string;
  name: string;
  role: "hq_admin" | "branch_manager" | "teacher";
  classKey?: "class1" | "class2";
  destination: "/t" | "/admin";
  // 기본 "점검 지점". "other"면 QA-S04(남의 눈으로)용 두 번째 지점(학생 없음, 교차 지점 접근 차단만 확인)
  branch?: "other";
  // 기본 true. false면 로그인 자체가 막히는지 확인하는 비활성 계정(QA-S04)
  active?: boolean;
};

export const QA_ACCOUNTS: QaAccount[] = [
  {
    email: "qa-hq@cosmo.test",
    name: "점검 본사",
    role: "hq_admin",
    destination: "/admin",
  },
  {
    email: "qa-manager@cosmo.test",
    name: "점검 지점장",
    role: "branch_manager",
    destination: "/admin",
  },
  {
    email: "qa-teacher@cosmo.test",
    name: "점검 강사1",
    role: "teacher",
    classKey: "class1",
    destination: "/t",
  },
  {
    email: "qa-teacher2@cosmo.test",
    name: "점검 강사2",
    role: "teacher",
    classKey: "class2",
    destination: "/t",
  },
  {
    email: "qa-empty@cosmo.test",
    name: "점검 강사(반 없음)",
    role: "teacher",
    destination: "/t",
  },
  {
    email: "qa-manager2@cosmo.test",
    name: "점검 지점장(다른 지점)",
    role: "branch_manager",
    destination: "/admin",
    branch: "other",
  },
  {
    email: "qa-teacher-inactive@cosmo.test",
    name: "점검 강사(비활성)",
    role: "teacher",
    destination: "/t",
    active: false,
  },
  {
    // QA-S04용. active는 기본 true로 시작해, 테스트가 로그인한 뒤 DB로 false를 세팅해
    // "이미 열린 화면도 다음 요청에서 끊긴다"를 본다. 다른 계정과 공유하면 그 계정까지
    // 끊겨 버려 전용 계정을 둔다
    email: "qa-teacher-toggle@cosmo.test",
    name: "점검 강사(토글)",
    role: "teacher",
    destination: "/t",
  },
];
