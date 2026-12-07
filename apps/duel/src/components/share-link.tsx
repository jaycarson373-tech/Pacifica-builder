"use client";

import { useEffect, useState } from "react";

export function ShareLink({ path }: { path: string }) {
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(new URL(path, window.location.origin).toString()), [path]);
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input className="field" readOnly value={url} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
      <button
        type="button"
        className="btn shrink-0 justify-center"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copied" : "Copy invite link"}
      </button>
    </div>
  );
}
