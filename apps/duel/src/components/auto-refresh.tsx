"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-renders the server component every `seconds` while the duel is live. */
export function AutoRefresh({ seconds = 30, enabled }: { seconds?: number; enabled: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [enabled, seconds, router]);
  return null;
}
