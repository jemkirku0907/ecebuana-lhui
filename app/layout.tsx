import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";

export const metadata: Metadata = {
  title: "eCebuana × Lhui — Pawn Redemption & 24K NFC Card",
  description:
    "Installable mobile-first pawn redemption assistant, physical 24K NFC Good-Payer Card, and Cebuana branch staff console.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "eCebuana × Lhui",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#00338D",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F2F2F7] text-[#1C1C1E] antialiased selection:bg-[#00338D]/15">
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}
