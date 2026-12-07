import { z } from "zod";

const bool = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((v) => v === "true" || v === "1");
const num = (d: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === "" || !Number.isFinite(Number(v)) ? d : Number(v)));

const Env = z.object({
  BUILDER_CODE: z.string().regex(/^[A-Za-z0-9]{3,16}$/, "Pacifica builder codes are 3-16 alphanumeric characters").default("FATHOM"),
  BUILDER_FEE_RATE: num(0.0002),
  /** Live orders are only sent when this is exactly "true". Default: dry-run previews. */
  LIVE_TRADING: bool,
  PACIFICA_MAKER_FEE: num(0.00015),
  PACIFICA_TAKER_FEE: num(0.0004),
  TV_WEBHOOK_SECRET: z.string().min(16).optional(),
  FSVZO_STALE_BARS: num(3),
  ANTHROPIC_API_KEY: z.string().min(20).optional(),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-5-5"),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  /** 32+ chars. Required to store agent keys server-side (AES-256-GCM). */
  AGENT_KEY_ENCRYPTION_SECRET: z.string().min(32).optional(),
  SUITE_HUB_URL: z.string().optional(),
  SUITE_DUEL_URL: z.string().optional(),
  SUITE_MM_URL: z.string().optional(),
  SUITE_CARRY_URL: z.string().optional(),
});

export type MakerEnv = z.infer<typeof Env>;

export function env(): MakerEnv {
  const p = Env.safeParse(process.env);
  if (p.success) return p.data;
  console.warn("maker env: invalid values ignored:", p.error.issues.map((i) => i.path.join(".")).join(", "));
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !p.error.issues.some((i) => i.path[0] === k)));
  return Env.parse(clean);
}

export const hasSupabase = (e = env()) => !!(e.SUPABASE_URL && e.SUPABASE_SERVICE_ROLE_KEY);
