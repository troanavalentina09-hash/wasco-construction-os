import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import PwaRuntime from "@/components/pwa/pwa-runtime";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "WASCO", template: "%s · WASCO" },
  description: "Platformă inteligentă pentru gestionarea proiectelor, șantierelor și lucrărilor de instalații.",
  applicationName: "WASCO",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "WASCO" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#020617",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ro" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <PwaRuntime />
      </body>
    </html>
  );
}
