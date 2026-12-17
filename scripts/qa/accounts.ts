// 점검 계정 5개. scripts/qa/seed.ts(만들기)와 tests/qa/setup.spec.ts(로그인 확인)가 같이 쓴다.
export type QaAccount = {
  email: string;
  name: string;
  role: "hq_admin" | "branch_manager" | "teacher";
  classKey?: "class1" | "class2";
  destination: "/t" | "/admin";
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
];
