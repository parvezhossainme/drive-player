import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";

import ServiceWorkerRegistrar from "@/components/service-worker-registrar";
import SiteHeader from "@/components/site-header";

import "@/vendor/plyr/plyr.css";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Drive Player — watch videos from a Google Drive folder",
    template: "%s · Drive Player",
  },
  description:
    "Turn a Google Drive folder into a private video library. Sign in with Google, paste a folder link, and stream its videos directly from Drive.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      {/* Browser extensions such as ColorZilla inject body attributes before hydration. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <SiteHeader />
        {children}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
