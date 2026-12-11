import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist_Mono, Inter } from "next/font/google";
import Providers from "@/components/Providers";
import { AuthProvider } from "@/lib/auth";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

// Inter: built for screens, with even-width figures, so tables and numbers line up
const inter = Inter({ variable: "--font-ui", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "WFX Flow",
  description: "Project management and delivery governance",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the init script sets the light / dark class before React hydrates
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-app text-fg">
        <Providers>
          <AuthProvider>
            <Suspense fallback={<div className="p-8 text-sm text-fg-subtle">Loading...</div>}>{children}</Suspense>
          </AuthProvider>
        </Providers>
      </body>
    </html>
  );
}
