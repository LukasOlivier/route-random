import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Geist, Geist_Mono } from "next/font/google";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { routing } from "@/i18n/routing";
import { getValidatedEnv } from "@/lib/env";
import AndroidAppInstallPrompt from "../components/AndroidAppInstallPrompt";
import { SITE_URL } from "../utils/seo";
import "../globals.css";

getValidatedEnv();

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Titles, descriptions, and canonical URLs are set by each page.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  manifest: "/manifest.json",
  robots: { index: true, follow: true },
  icons: { icon: "/icon.png" },
};

export const viewport: Viewport = { themeColor: "#D1D5DB" };

// Unknown languages are a 404 instead of being rendered on demand.
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased dark:bg-gray-800 dark:text-gray-200 bg-gray-300 text-gray-800`}
      >
        <Script
          src="https://umami.lukasolivier.be/script.js"
          strategy="afterInteractive"
          data-website-id="a0e3a80f-8804-4070-a7b5-46b223dfa8dc"
          // The query string holds the start location and the saved route's ID.
          data-exclude-search="true"
        />
        <NextIntlClientProvider>
          {children}
          <AndroidAppInstallPrompt />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
