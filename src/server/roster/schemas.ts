import { z } from "zod";

export const createClassSchema = z.object({
  branchId: z.string().uuid(),
  name: z.string().trim().min(1),
  grade: z.string().trim().min(1),
  weekday: z.number().int().min(0).max(6),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  track: z.enum(["독해반", "논리반"]),
  classdayLabel: z.string().trim().optional(),
});

export const updateClassSchema = createClassSchema.partial().omit({
  branchId: true,
});

export const updateStudentSchema = z.object({
  givenName: z.string().trim().min(1).optional(),
  grade: z.string().trim().min(1).optional(),
  school: z.string().trim().min(1).nullable().optional(),
  status: z.enum(["enrolled", "paused", "left"]).optional(),
});

export const upsertGuardianSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).nullable().optional(),
  relation: z.enum(["모", "부", "기타"]).nullable().optional(),
  phone: z.string().trim().min(1),
  isPrimary: z.boolean().optional(),
});

export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type UpsertGuardianInput = z.infer<typeof upsertGuardianSchema>;
