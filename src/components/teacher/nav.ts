export type TeacherNavItem = {
  href: string;
  label: string;
  group?: string;
  badgeKey?: string;
};

export const teacherNav: TeacherNavItem[] = [
  { href: "/t", label: "홈" },
  { href: "/t/students", label: "반과 학생", group: "수업" },
  { href: "/t/record", label: "수업 기록", group: "수업" },
  { href: "/t/homework", label: "과제 관리", group: "수업" },
  { href: "/t/photos", label: "원고와 사진", group: "수업" },
  {
    href: "/t/review",
    label: "주간 피드백",
    group: "리포트",
    badgeKey: "review",
  },
  { href: "/t/send", label: "내보내기와 발송", group: "리포트" },
];
