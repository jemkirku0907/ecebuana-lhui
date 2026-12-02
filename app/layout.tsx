import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";
import { PreferencesProvider } from "@/lib/preferences";
import { LhuiChatDock } from "@/components/LhuiChatSheet";
import { QueueCallNotifier } from "@/components/QueueCallNotifier";

export const metadata: Metadata = {
  title: "eLhui: Pawn to Ipon",
  description:
    "Pawn to Ipon. Sangla na Walang Pinsala. Mobile-first pawn redemption assistant, 24K NFC card experience, branch finder, and staff console.",
  manifest: "/manifest.json",
  icons: {
    icon: "/brand/elhui-logo.png",
    shortcut: "/brand/elhui-logo.png",
    apple: "/brand/elhui-logo.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "eLhui",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#003876",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F2F2F7] text-[#1C1C1E] antialiased selection:bg-[#0B5ED7]/15">
        <ServiceWorkerRegistrar />
        <PreferencesProvider>
          <QueueCallNotifier />
          {children}
          <LhuiChatDock />
        </PreferencesProvider>
      </body>
    </html>
  );
}
