import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppStateProvider } from "@/context/app-state";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BookmarksDrawer } from "@/components/bookmarks-drawer";
import { CompareFloatingBar } from "@/components/compare-floating-bar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SaringASN 2026 — Cari, Saring & Bandingkan Formasi CPNS/PPPK",
  description:
    "Aplikasi web cepat, ringan, dan gratis untuk mencari formasi ASN 2026 berdasarkan jurusan, gaji, rasio persaingan, lokasi kota/kabupaten, dan pencocokan CV.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#f7f7f5] text-slate-900 flex flex-col">
        <AppStateProvider>
          <TooltipProvider delayDuration={180}>
            {children}
            <BookmarksDrawer />
            <CompareFloatingBar />
          </TooltipProvider>
        </AppStateProvider>
      </body>
    </html>
  );
}
