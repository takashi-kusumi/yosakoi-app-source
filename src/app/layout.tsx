import type { Metadata, Viewport } from "next";
import "./globals.css";
import { APP_NAME, APP_SHORT_NAME } from "@/lib/brand";
import { org } from "@/orgs";
import { TapRipple } from "@/components/TapRipple";

export const metadata: Metadata = {
  title: APP_NAME,
  description: org.description,
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_SHORT_NAME,
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: org.themeColor,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-neutral-50 text-neutral-900">
        {children}
        {org.demoMode && <TapRipple />}
      </body>
    </html>
  );
}
