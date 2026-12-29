import type { Metadata } from "next";
import { defaultLocale, locales, type Locale } from "@/i18n/locales";

export const SITE_URL = "https://route-random.lukasolivier.be";
export const SITE_NAME = "Route Random";
export const OG_IMAGE_URL = `${SITE_URL}/og-image.png`;

/** The public URL of a page. English, the default language, has no prefix. */
export function localizedUrl(locale: Locale, path: string): string {
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  return `${SITE_URL}${prefix}${path === "/" ? "" : path}`;
}

/** hreflang entries for a page that exists in every language. */
export function languageAlternates(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(
      locales.map((locale) => [locale, localizedUrl(locale, path)]),
    ),
    "x-default": localizedUrl(defaultLocale, path),
  };
}

interface PageMetadataOptions {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  /** False for English-only pages, whose canonical is always the English URL. */
  translated?: boolean;
}

export function pageMetadata({
  locale,
  path,
  title,
  description,
  translated = true,
}: PageMetadataOptions): Metadata {
  const contentLocale = translated ? locale : defaultLocale;
  const url = localizedUrl(contentLocale, path);

  return {
    title,
    description,
    alternates: {
      canonical: url,
      ...(translated && { languages: languageAlternates(path) }),
    },
    openGraph: {
      siteName: SITE_NAME,
      type: "website",
      locale: contentLocale,
      url,
      title,
      description,
      images: [{ url: OG_IMAGE_URL, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE_URL],
    },
  };
}
