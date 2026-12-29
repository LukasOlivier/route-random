import { defineRouting } from "next-intl/routing";
import { defaultLocale, locales } from "./locales";

export const routing = defineRouting({
  locales,
  defaultLocale,
  // English keeps its existing URLs; other languages get a prefix (/nl, /fr).
  localePrefix: "as-needed",
  localeCookie: { name: "locale", maxAge: 60 * 60 * 24 * 365 },
  // Pages declare hreflang in their metadata, as not every page is translated.
  alternateLinks: false,
});
