/* Copied into each app by scripts/sync-shared.mjs. */

export interface Sourced<T> {
  data: T;
  live: boolean;
  /** Why we fell back to demo data (only when live === false). */
  reason?: string;
  fetchedAt: number;
}

export interface FetchOpts {
  timeoutMs?: number;
  /** Next.js data-cache revalidate seconds. 0 = no-store. */
  revalidate?: number;
  init?: RequestInit;
}

export async function getJson<T>(url: string, o: FetchOpts = {}): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), o.timeoutMs ?? 4500);
  try {
    const init: RequestInit = {
      ...o.init,
      signal: ctrl.signal,
      headers: { Accept: "application/json", ...((o.init?.headers as Record<string, string> | undefined) ?? {}) },
    };
    if (o.revalidate && o.revalidate > 0) init.next = { revalidate: o.revalidate };
    else init.cache = "no-store";
    const res = await fetch(url, init);
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

export const postJson = <T>(url: string, body: unknown, o: FetchOpts = {}) =>
  getJson<T>(url, {
    ...o,
    init: { ...o.init, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
  });

/** Parse a decimal string / number; NaN for empty. */
export const n = (v: unknown): number => (v === null || v === undefined || v === "" ? NaN : Number(v));

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 160);

/** Runs `live()`; on any failure returns `demo()` flagged as demo with the reason. Never throws. */
export async function withFallback<T>(live: () => Promise<T>, demo: () => T): Promise<Sourced<T>> {
  try {
    const data = await live();
    return { data, live: true, fetchedAt: Date.now() };
  } catch (e) {
    return { data: demo(), live: false, reason: errMsg(e), fetchedAt: Date.now() };
  }
}

/** Small seeded PRNG (mulberry32) so demo data is stable per seed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hashSeed = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
