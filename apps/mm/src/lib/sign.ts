import bs58 from "bs58";
import nacl from "tweetnacl";

/**
 * Pacifica signing with an API agent key (docs: signing/implementation, signing/api-agent-keys).
 * `account` stays the main wallet; the agent key signs; `agent_wallet` carries the agent pubkey.
 */
export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

export function sortJson(v: Json): Json {
  if (Array.isArray(v)) return v.map(sortJson);
  if (v && typeof v === "object") {
    const o: { [k: string]: Json } = {};
    for (const k of Object.keys(v).sort()) o[k] = sortJson(v[k]);
    return o;
  }
  return v;
}

export interface Header {
  type: string;
  timestamp: number;
  expiry_window: number;
}

export const message = (h: Header, data: { [k: string]: Json }) => JSON.stringify(sortJson({ ...h, data }));

/** Agent secret key: base58 of the 64-byte Ed25519 secret (what Solana keypair exports give you). */
export function agentKeypair(secretB58: string) {
  const sk = bs58.decode(secretB58.trim());
  if (sk.length !== 64) throw new Error("Agent key must be a base58 64-byte Ed25519 secret key");
  const kp = nacl.sign.keyPair.fromSecretKey(sk);
  return { publicKey: bs58.encode(kp.publicKey), secretKey: kp.secretKey };
}

export function signRequest(account: string, agentSecretB58: string, h: Header, data: { [k: string]: Json }) {
  const kp = agentKeypair(agentSecretB58);
  const sig = nacl.sign.detached(new TextEncoder().encode(message(h, data)), kp.secretKey);
  return {
    account,
    agent_wallet: kp.publicKey,
    signature: bs58.encode(sig),
    timestamp: h.timestamp,
    expiry_window: h.expiry_window,
    ...data,
  };
}

export interface LimitOrderInput {
  symbol: string;
  side: "bid" | "ask";
  price: string;
  amount: string;
  tif?: "GTC" | "IOC" | "ALO";
  reduceOnly?: boolean;
  clientOrderId: string;
  builderCode: string;
}

/** Limit order data. Refuses to build without a builder code: every Wave Finance order is attributed. */
export function limitOrderData(o: LimitOrderInput) {
  if (!/^[A-Za-z0-9]{1,16}$/.test(o.builderCode ?? "")) throw new Error("Refusing to build an order without a valid builder code");
  return {
    symbol: o.symbol,
    price: o.price,
    amount: o.amount,
    side: o.side,
    tif: o.tif ?? "ALO", // post-only for a maker
    reduce_only: o.reduceOnly ?? false,
    client_order_id: o.clientOrderId,
    builder_code: o.builderCode,
  };
}
