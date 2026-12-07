"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function JoinForm({ id, invite, creatorHandle }: { id: string; invite: string; creatorHandle: string }) {
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [handle, setHandle] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await fetch(`/api/duels/${id}/join`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ invite, address, handle }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error ?? "Could not accept the duel");
    router.replace(`/d/${id}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="panel grid gap-4 border-starboard/50 p-5" aria-labelledby="join-title">
      <h2 id="join-title" className="display text-xl">
        Accept {creatorHandle}&apos;s challenge
      </h2>
      <label className="grid gap-1 text-sm">
        <span className="text-ink-2">Your Pacifica account (Solana address)</span>
        <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} required minLength={32} maxLength={44} autoComplete="off" spellCheck={false} />
      </label>
      <label className="grid gap-1 text-sm">
        <span className="text-ink-2">Handle</span>
        <input className="field" value={handle} onChange={(e) => setHandle(e.target.value)} required minLength={2} maxLength={24} />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
        <span className="text-ink-2">
          I am 18 or older, I trade with my own account, and I accept the <a className="underline" href="/rules">duel rules</a>.
        </span>
      </label>
      {err && (
        <p role="alert" className="text-sm text-port">
          {err}
        </p>
      )}
      <button className="btn justify-center" disabled={busy || !agree}>
        {busy ? "Accepting…" : "Accept and start the clock"}
      </button>
    </form>
  );
}
