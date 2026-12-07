/**
 * Pacifica request signing (docs: api-documentation/api/signing/implementation).
 * Signed message = { type, timestamp, expiry_window, data: {...op fields} }, keys sorted
 * recursively, compact JSON, UTF-8 bytes, Ed25519, base58 signature.
 * Request body = { account, agent_wallet, signature, timestamp, expiry_window, ...op fields } (no type, no data wrapper).
 * Isomorphic and dependency-free: the browser wallet does the Ed25519 part.
 */

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

export function sortJson(v: Json): Json {
  if (Array.isArray(v)) return v.map(sortJson);
  if (v && typeof v === "object") {
    const out: { [k: string]: Json } = {};
    for (const k of Object.keys(v).sort()) out[k] = sortJson(v[k]);
    return out;
  }
  return v;
}

export interface SignatureHeader {
  type: string;
  timestamp: number;
  expiry_window: number;
}

export function signingMessage(header: SignatureHeader, data: { [k: string]: Json }): string {
  return JSON.stringify(sortJson({ ...header, data }));
}

export function requestBody(
  account: string,
  signatureB58: string,
  header: SignatureHeader,
  data: { [k: string]: Json },
  agentWallet: string | null = null,
) {
  return {
    account,
    agent_wallet: agentWallet,
    signature: signatureB58,
    timestamp: header.timestamp,
    expiry_window: header.expiry_window,
    ...data,
  };
}

/** Market order data with the builder code inside the signed data, as the builder program requires. */
export function marketOrderData(o: {
  symbol: string;
  side: "bid" | "ask";
  amount: string;
  slippagePercent: string;
  reduceOnly: boolean;
  clientOrderId: string;
  builderCode: string;
}) {
  return {
    symbol: o.symbol,
    side: o.side,
    amount: o.amount,
    slippage_percent: o.slippagePercent,
    reduce_only: o.reduceOnly,
    client_order_id: o.clientOrderId,
    builder_code: o.builderCode,
  };
}

export const OPS = {
  approve_builder_code: "/account/builder_codes/approve",
  create_market_order: "/orders/create_market",
} as const;
export type RelayOp = keyof typeof OPS;
