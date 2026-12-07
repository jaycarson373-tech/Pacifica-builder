import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fathom Carry: funding spreads across Pacifica, Hyperliquid and Lighter",
  description: "Per-hour normalized funding spreads with fees, spread and slippage priced in. Net APR, breakeven hours and points mode for Pacifica legs.",
};

export const viewport: Viewport = { themeColor: "#eef3ef" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
