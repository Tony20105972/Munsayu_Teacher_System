export type TeacherNavItem = {
  href: string;
  label: string;
  group?: string;
};

export const teacherNav: TeacherNavItem[] = [
  { href: "/t", label: "홈" },
  { href: "/t/students", label: "반과 학생", group: "수업" },
  { href: "/t/record", label: "수업 기록", group: "수업" },
  { href: "/t/homework", label: "과제 관리", group: "수업" },
];
