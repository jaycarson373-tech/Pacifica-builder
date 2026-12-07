import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fathom: trading tools that route through Pacifica",
  description: "PvP duels, a market maker with a paper simulator, and a cross-venue funding scanner. Every order carries one Pacifica builder code.",
};

export const viewport: Viewport = { themeColor: "#eef3ef" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
