import type { Metadata, Viewport } from "next";
import { SiteNav } from "@/components/SiteNav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ECSE E-Week", template: "%s · ECSE E-Week" },
  description:
    "ECSE E-Week hub: live schedule, event sign-ups, scunts, photo dump and points.",
};

export const viewport: Viewport = {
  themeColor: "#0b0f1a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <SiteNav />
        <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-4 sm:pb-12">{children}</main>
      </body>
    </html>
  );
}
