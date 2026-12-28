import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed, Chakra_Petch } from "next/font/google";
import { SiteNav } from "@/components/SiteNav";
import { SpaceBackground } from "@/components/SpaceBackground";
import "./globals.css";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-barlow",
});
const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow-condensed",
});

const chakraPetch = Chakra_Petch({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-chakra-petch",
});

export const metadata: Metadata = {
  title: { default: "ECSE E-Week", template: "%s · ECSE E-Week" },
  description:
    "ECSE E-Week hub: live schedule, event sign-ups, scunts, photo dump and points.",
};

export const viewport: Viewport = {
  themeColor: "#08131f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable} ${chakraPetch.variable}`}>
      <body className="antialiased">
        <SpaceBackground />
        <SiteNav />
        <main className="shell pb-24 pt-6 sm:pb-12">{children}</main>
      </body>
    </html>
  );
}
