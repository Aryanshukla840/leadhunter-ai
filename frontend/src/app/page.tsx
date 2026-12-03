import type { Metadata } from "next";
import { Instrument_Serif, Inter_Tight, JetBrains_Mono } from "next/font/google";
import { SignalRoom } from "@/world/SignalRoom";

export const metadata: Metadata = {
  title: "Find the businesses the internet left in the dark",
  description:
    "Global business discovery from open data. Find businesses with no website listed, verify the evidence, score the lead, and run honest outreach.",
};

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--sr-display",
  display: "swap",
});

const sans = Inter_Tight({
  subsets: ["latin"],
  variable: "--sr-body",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--sr-code",
  display: "swap",
});

export default function Page() {
  return (
    <div className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <SignalRoom />
    </div>
  );
}
