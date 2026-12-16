export type Role = "hq_admin" | "branch_manager" | "teacher";

export type Staff = {
  id: string;
  name: string;
  email: string;
  role: Role;
  branchId: string | null;
  active: boolean;
};

export type Scope =
  | { kind: "all"; staffId: string }
  | { kind: "branch"; staffId: string; branchId: string }
  | {
      kind: "teacher";
      staffId: string;
      branchId: string | null;
      classIds: string[];
    };
