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
  BUILDER_CODE: z.string().regex(/^[A-Za-z0-9]{3,16}$/, "Pacifica builder codes are 3-16 alphanumeric characters").default("MOTION"),
  BUILDER_FEE_RATE: num(0.0002),
  /** Execution is off unless this is exactly "true". Even then the route only returns a dry-run plan. */
  ARB_EXECUTION_ENABLED: bool,
  HOLD_HOURS: num(72),
  DEFAULT_NOTIONAL_USD: num(10_000),
  MIN_NET_APR: num(0.1),
  POINTS_MAX_COST_APR: num(0.15),
  PACIFICA_TAKER_FEE: num(0.0004),
  HYPERLIQUID_TAKER_FEE: num(0.00045),
  LIGHTER_TAKER_FEE: num(0),
  /** Settlement interval of the rate Lighter's /funding-rates returns. Verify on first live run. */
  LIGHTER_RATE_PERIOD_HOURS: num(8), // /funding-rates normalizes to 8h (verified live)
  HYPERLIQUID_API_URL: z.string().url().default("https://api.hyperliquid.xyz/info"),
  LIGHTER_API_URL: z.string().url().default("https://mainnet.zklighter.elliot.ai/api/v1"),
  SUITE_HUB_URL: z.string().optional(),
  SUITE_DUEL_URL: z.string().optional(),
  SUITE_MM_URL: z.string().optional(),
  SUITE_CARRY_URL: z.string().optional(),
});

export type CarryEnv = z.infer<typeof Env>;

export function env(): CarryEnv {
  const p = Env.safeParse(process.env);
  if (p.success) return p.data;
  console.warn("carry env: invalid values ignored:", p.error.issues.map((i) => i.path.join(".")).join(", "));
  return Env.parse({});
}
