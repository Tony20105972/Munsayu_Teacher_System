import "server-only";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  MEDIA_BUCKET: z.string().min(1),
  APP_URL: z.string().min(1),
  REPORT_BASE_URL: z.string().min(1),
  TOKEN_PEPPER: z.string().min(1),
  ANTHROPIC_API_KEY: z.string().optional(),
  FEEDBACK_MODEL: z.string().optional(),
  MONTHLY_MODEL: z.string().optional(),
  VLM_MODEL: z.string().optional(),
  DAILY_COST_LIMIT_USD: z.coerce.number().optional(),
  SPECTRUM_API_URL: z.string().optional(),
  SPECTRUM_API_TOKEN: z.string().optional(),
});

export const env =
  process.env.SKIP_ENV_VALIDATION === "1"
    ? (process.env as unknown as z.infer<typeof envSchema>)
    : envSchema.parse(process.env);

export function reportLinkBase(): string {
  return env.REPORT_BASE_URL.endsWith("/")
    ? env.REPORT_BASE_URL
    : `${env.REPORT_BASE_URL}/`;
}
