"use client";

import { useState } from "react";

export function HolderCheck({ symbol }: { symbol: string }) {
  const [address, setAddress] = useState("");
  const [res, setRes] = useState<{ balance: number; multiplier: number; live: boolean } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      className="panel grid gap-3 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        const r = await fetch(`/api/holder?address=${encodeURIComponent(address.trim())}`);
        const d = await r.json();
        if (!r.ok) return setErr(d.error ?? "Lookup failed");
        setRes(d);
      }}
    >
      <h2 className="display text-xl">Check your bonus</h2>
      <label className="grid gap-1 text-sm">
        <span className="text-ink-2">Wallet address</span>
        <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} required spellCheck={false} />
      </label>
      <button className="btn justify-center">Check</button>
      {err && <p className="text-sm text-port">{err}</p>}
      {res && (
        <p className="text-sm">
          {res.balance > 0 ? (
            <>
              Holding <strong>{Math.round(res.balance).toLocaleString("en-US")}</strong> ${symbol}: duel points ×<strong>{res.multiplier}</strong>.
            </>
          ) : (
            <>Not in the top holders list, so no bonus yet.</>
          )}
          {!res.live && <span className="text-ink-2"> (demo holder data)</span>}
        </p>
      )}
    </form>
  );
}
