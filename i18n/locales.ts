export const languageOptions = [
  { value: "en", label: "EN", countryCode: "GB" },
  { value: "nl", label: "NL", countryCode: "NL" },
  { value: "fr", label: "FR", countryCode: "FR" },
  { value: "de", label: "DE", countryCode: "DE" },
  { value: "es", label: "ES", countryCode: "ES" },
  { value: "pl", label: "PL", countryCode: "PL" },
] as const;

export type Locale = (typeof languageOptions)[number]["value"];
export type LanguageOption = (typeof languageOptions)[number];

export const locales = languageOptions.map((option) => option.value);
export const defaultLocale = "en" satisfies Locale;
