import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wave Finance: market making and paper simulation for Pacifica",
  description: "Tune a two-sided quoting strategy against the live Pacifica book, see the cost per $1M of volume, and feed in TradingView FSVZO signals. Live quoting is off by default.",
};

export const viewport: Viewport = { themeColor: "#eef3ef" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
