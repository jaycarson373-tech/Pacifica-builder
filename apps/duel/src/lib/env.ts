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
  BUILDER_FEE_RATE: z.string().regex(/^0?\.\d+$/).default("0.0002"),
  /** Max fee rate we ask users to approve. Must be >= BUILDER_FEE_RATE. */
  BUILDER_MAX_FEE_RATE: z.string().regex(/^0?\.\d+$/).default("0.0005"),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  /** Real-money stakes. Off. The escrow is a stub that refuses even when this is true. */
  DUEL_STAKES_ENABLED: bool,
  /** When off, the trade ticket shows the exact message it would sign but never submits. */
  DUEL_TRADE_TICKET_ENABLED: bool,
  MIN_DUEL_VOLUME_USD: num(1_000),
  DUEL_TOKEN_MINT: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/).optional(),
  DUEL_TOKEN_SYMBOL: z.string().max(12).default("FATHOM"),
  HELIUS_API_KEY: z.string().min(8).optional(),
  /** "minTokens:multiplier,..." ascending. */
  HOLDER_BONUS_TIERS: z.string().default("100000:1.1,1000000:1.25,10000000:1.5"),
  IP_HASH_SALT: z.string().default("fathom-duel"),
  SUITE_HUB_URL: z.string().optional(),
  SUITE_DUEL_URL: z.string().optional(),
  SUITE_MM_URL: z.string().optional(),
  SUITE_CARRY_URL: z.string().optional(),
});

export type DuelEnv = z.infer<typeof Env>;

export function env(): DuelEnv {
  const p = Env.safeParse(process.env);
  if (p.success) return p.data;
  console.warn("duel env: invalid values ignored:", p.error.issues.map((i) => i.path.join(".")).join(", "));
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !p.error.issues.some((i) => i.path[0] === k)));
  return Env.parse(clean);
}

export const hasSupabase = (e = env()) => !!(e.SUPABASE_URL && e.SUPABASE_SERVICE_ROLE_KEY);
