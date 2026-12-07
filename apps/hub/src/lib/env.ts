import { z } from "zod";

/** All server-side. Nothing here is a secret, but none of it is NEXT_PUBLIC_ either. */
const Env = z.object({
  BUILDER_CODE: z.string().regex(/^[A-Za-z0-9]{3,16}$/, "Pacifica builder codes are 3-16 alphanumeric characters").default("FATHOM"),
  BUILDER_FEE_RATE: z.string().regex(/^0?\.\d+$/).default("0.0002"),
  REPO_URL: z.string().url().default("https://github.com/jaycarson373-tech/pacifica-builder"),
  SUITE_HUB_URL: z.string().url().optional(),
  SUITE_DUEL_URL: z.string().url().optional(),
  SUITE_MM_URL: z.string().url().optional(),
  SUITE_CARRY_URL: z.string().url().optional(),
});

export type HubEnv = z.infer<typeof Env>;

export function env(): HubEnv {
  const parsed = Env.safeParse(process.env);
  if (parsed.success) return parsed.data;
  // Bad optional values fall back to defaults instead of crashing the landing page.
  console.warn("hub env: invalid values ignored:", parsed.error.issues.map((i) => i.path.join(".")).join(", "));
  return Env.parse({});
}
