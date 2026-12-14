import { z } from "zod";

export const createBranchSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().min(1).optional(),
  address: z.string().trim().min(1).optional(),
});

export const updateBranchSchema = createBranchSchema.partial();

export const inviteStaffSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
  role: z.enum(["hq_admin", "branch_manager", "teacher"]),
  branchId: z.string().uuid().nullable(),
});

export const changeRoleSchema = z.object({
  role: z.enum(["hq_admin", "branch_manager", "teacher"]),
});

export const setActiveSchema = z.object({
  active: z.boolean(),
});

export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;
