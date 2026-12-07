import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "PvP, Wave Finance and Motion xyz: trading tools built on Pacifica",
  description: "PvP perps duels, Wave Finance market making with a paper simulator, and Motion xyz cross-venue funding spreads. Each app attaches its own Pacifica builder code.",
};

export const viewport: Viewport = { themeColor: "#eef3ef" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
