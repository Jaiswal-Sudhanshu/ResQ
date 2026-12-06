import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "RESQ — Multimodal Emergency Intelligence & Action Engine",
  description:
    "Converts unstructured multimodal evidence into verified, safety-aware emergency actions powered by Gemini.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0b111b] text-[#f3f6fc] antialiased">
        {children}
      </body>
    </html>
  );
}
