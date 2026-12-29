export type AdminRole = "hq_admin" | "branch_manager" | "teacher";

export type AdminNavItem = {
  href: string;
  label: string;
  roles: AdminRole[];
};

export const adminNav: AdminNavItem[] = [
  { href: "/admin/branches", label: "지점", roles: ["hq_admin"] },
  {
    href: "/admin/staff",
    label: "직원",
    roles: ["hq_admin", "branch_manager"],
  },
  {
    href: "/admin/classes",
    label: "반",
    roles: ["hq_admin", "branch_manager"],
  },
  {
    href: "/admin/students",
    label: "학생",
    roles: ["hq_admin", "branch_manager"],
  },
  {
    href: "/admin/exports",
    label: "받은 엑셀",
    roles: ["hq_admin", "branch_manager"],
  },
  {
    href: "/admin/archive",
    label: "보관함",
    roles: ["hq_admin", "branch_manager"],
  },
  {
    href: "/admin/roster-import",
    label: "명단 올리기",
    roles: ["hq_admin", "branch_manager"],
  },
];
