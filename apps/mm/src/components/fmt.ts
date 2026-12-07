export const usd = (x: number, d = 2) =>
  Number.isFinite(x) ? `${x < 0 ? "-" : ""}$${Math.abs(x).toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d })}` : "n/a";
export const signedUsd = (x: number, d = 2) => (x > 0 ? "+" : "") + usd(x, d);
