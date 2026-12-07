"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TIER_HINT, TIERS, WINDOWS, type DuelWindow, type Tier } from "@/lib/types";

export function CreateForm() {
  const router = useRouter();
  const [window, setWindow] = useState<DuelWindow>("24h");
  const [tier, setTier] = useState<Tier>("Dolphin");
  const [address, setAddress] = useState("");
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/duels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ window, tier, address, handle }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error ?? "Could not create the duel");
    router.push(`/d/${d.duel.id}?invite=${d.duel.inviteCode}&created=1`);
  }

  return (
    <form onSubmit={submit} className="panel grid gap-5 p-5 sm:p-6" aria-labelledby="create-title">
      <h2 id="create-title" className="display text-2xl">
        Create a duel
      </h2>
      <fieldset>
        <legend className="mb-2 text-sm text-ink-2">Window</legend>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(WINDOWS) as DuelWindow[]).map((w) => (
            <label
              key={w}
              className={
                "cursor-pointer rounded border px-3 py-2.5 text-center font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sea " +
                (window === w ? "border-ink bg-ink text-paper" : "border-shoal bg-surface hover:border-ink")
              }
            >
              <input type="radio" name="window" value={w} className="sr-only" checked={window === w} onChange={() => setWindow(w)} />
              {w}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-1 text-sm">
        <span className="text-ink-2">Tier</span>
        <select className="field" value={tier} onChange={(e) => setTier(e.target.value as Tier)}>
          {TIERS.map((t) => (
            <option key={t} value={t}>
              {t}: {TIER_HINT[t]}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        <span className="text-ink-2">Your Pacifica account (Solana address)</span>
        <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} required minLength={32} maxLength={44} autoComplete="off" spellCheck={false} placeholder="6ETnufiec2CxVWTS4u5Wiq33Zh5Y3Qm6Pkdpi375fuxP" />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="text-ink-2">Handle</span>
        <input className="field" value={handle} onChange={(e) => setHandle(e.target.value)} required minLength={2} maxLength={24} placeholder="tidewatcher" />
      </label>
      {err && (
        <p role="alert" className="text-sm text-port">
          {err}
        </p>
      )}
      <button className="btn justify-center" disabled={busy}>
        {busy ? "Creating…" : "Create duel and get invite link"}
      </button>
      <p className="text-xs text-ink-2">Free to enter. The clock starts when your opponent accepts. Only trades sent with our builder code count.</p>
    </form>
  );
}
