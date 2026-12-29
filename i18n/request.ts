import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import type { Locale } from "./locales";
import { routing } from "./routing";

const messages = {
  en: () => import("../messages/en.json"),
  nl: () => import("../messages/nl.json"),
  fr: () => import("../messages/fr.json"),
  de: () => import("../messages/de.json"),
  es: () => import("../messages/es.json"),
  pl: () => import("../messages/pl.json"),
} satisfies Record<Locale, () => Promise<{ default: unknown }>>;

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
  return { locale, messages: (await messages[locale]()).default };
});
