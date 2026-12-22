import "@/styles/globals.css";
import { Instrument_Serif, Inter_Tight } from "next/font/google";
import type { ReactNode } from "react";
import { Toaster, TooltipProvider } from "@/components/ui";

const interTight = Inter_Tight({ subsets: ["latin", "latin-ext", "vietnamese"], variable: "--font-inter-tight" });

const instrumentSerif = Instrument_Serif({ subsets: ["latin", "latin-ext"], weight: "400", style: "italic", variable: "--font-instrument-serif" });

export function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${interTight.variable} ${instrumentSerif.variable}`}>
      <body>
        <TooltipProvider>
          {children}
          <Toaster />
        </TooltipProvider>
      </body>
    </html>
  );
}
