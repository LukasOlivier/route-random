import type { MetadataRoute } from "next";
import { defaultLocale, locales } from "../i18n/locales";
import { guides } from "./utils/guides";
import { languageAlternates, localizedUrl } from "./utils/seo";

const translatedPaths = ["/", "/about"];
const englishPaths = [
  "/guides",
  ...Object.values(guides).map((guide) => guide.path),
  "/privacy-policy",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...translatedPaths.flatMap((path) =>
      locales.map((locale) => ({
        url: localizedUrl(locale, path),
        alternates: { languages: languageAlternates(path) },
      })),
    ),
    ...englishPaths.map((path) => ({ url: localizedUrl(defaultLocale, path) })),
  ];
}
