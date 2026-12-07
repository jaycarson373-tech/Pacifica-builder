import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ env: () => ({}), hasSupabase: () => false }));

const { beginAudit, finishAudit } = await import("@/lib/audit");

const row = (key: string) => ({
  idempotency_key: key,
  account: "V7u4p6d9y9eHzYyRmcvo23ozeW8brAQPnBWMpkxgSEoS",
  symbol: "BTC",
  side: "bid" as const,
  amount: "0.001",
  price: null,
  builder_code: "FATHOM",
  mode: "live" as const,
  status: "pending" as const,
});

describe("order audit (memory store)", () => {
  it("writes once per idempotency key and refuses a reuse", async () => {
    const key = crypto.randomUUID();
    expect(await beginAudit(row(key))).toBe(true);
    expect(await beginAudit(row(key))).toBe(false);
    await finishAudit(key, "sent", "ok");
    expect(await beginAudit(row(key))).toBe(false);
  });

  it("accepts a fresh key", async () => {
    expect(await beginAudit(row(crypto.randomUUID()))).toBe(true);
  });
});
