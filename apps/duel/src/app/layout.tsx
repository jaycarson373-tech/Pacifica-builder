import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "PvP: head-to-head perps duels on Pacifica",
  description: "Challenge another trader to a 24-hour, 3-day or 7-day perps duel on Pacifica. Scored server-side by ROI from builder-code fills. Free to enter.",
};

export const viewport: Viewport = { themeColor: "#eef3ef" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
