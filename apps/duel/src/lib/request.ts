import "server-only";
import { createHash } from "node:crypto";
import { env } from "./env";
import type { Duel } from "./types";

/** Salted hash of the caller's IP, only used to flag two players registering from one network. */
export function ipHash(headers: Headers): string | null {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "";
  if (!ip) return null;
  return createHash("sha256").update(`${env().IP_HASH_SALT}:${ip}`).digest("hex").slice(0, 32);
}

/** Strip anything we never send to browsers. */
export function publicDuel(d: Duel, opts: { showInvite?: boolean } = {}) {
  const strip = <P extends { ipHash?: string | null }>(p: P) => ({ ...p, ipHash: undefined });
  return {
    ...d,
    inviteCode: opts.showInvite ? d.inviteCode : undefined,
    creator: strip(d.creator),
    challenger: d.challenger ? strip(d.challenger) : null,
  };
}
