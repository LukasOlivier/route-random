"use client";

import { Footprints } from "lucide-react";
import SidebarForm from "./SidebarForm";
import { useTranslations, useLocale } from "next-intl";
import Select from "react-select";
import type { OnChangeValue } from "react-select";
import ReactCountryFlag from "react-country-flag";
import Image from "next/image";

interface SidebarProps {
  isMobile: boolean;
}

import { Link, usePathname, useRouter } from "@/i18n/navigation";
import {
  languageOptions,
  type LanguageOption,
  type Locale,
} from "@/i18n/locales";

export default function Sidebar({ isMobile }: SidebarProps) {
  const t = useTranslations("Sidebar");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const handleLanguageChange = (newLocale: Locale) => {
    // Keep the query string: it holds the form values and the open route.
    router.replace(`${pathname}${window.location.search}`, {
      locale: newLocale,
    });
  };

  return (
    <>
      {isMobile && (
        <div className="w-1/4 bg-gray-400 h-1 rounded-full mx-auto my-2 -translate-y-3"></div>
      )}
      <header>
        <div className="flex items-base lg:justify-between gap-2 mb-1 flex-wrap">
          <h1 className="dark:text-white text-black">
            <span className="text-2xl font-bold flex items-center gap-2">
              <Footprints size={24} />
              {t("title")}
            </span>{" "}
            <span className="block text-sm font-medium">{t("tagline")}</span>
          </h1>

          <div className="w-full xl:w-fit">
            <Select
              instanceId="language-select"
              value={languageOptions.find((option) => option.value === locale)}
              onChange={(option: OnChangeValue<LanguageOption, false>) => {
                if (option) {
                  handleLanguageChange(option.value);
                }
              }}
              options={languageOptions}
              menuPortalTarget={
                typeof document !== "undefined" ? document.body : undefined
              }
              menuPosition="fixed"
              menuPlacement="auto"
              formatOptionLabel={(option: LanguageOption) => (
                <div className="flex items-center gap-2">
                  <ReactCountryFlag
                    svg
                    countryCode={option.countryCode}
                    style={{ width: 20, height: 14 }}
                  />
                  <span>{option.label}</span>
                </div>
              )}
              unstyled
              styles={{
                menuPortal: (base) => ({
                  ...base,
                  zIndex: 99999,
                }),
              }}
              classNames={{
                menuPortal: () => "z-[99999]",
                control: () =>
                  "bg-gray-200 dark:bg-gray-800 rounded-md shadow-sm px-2 py-1 cursor-pointer border border-gray-700",
                menu: () =>
                  "z-[9999] bg-white dark:bg-gray-800 border border-gray-700 dark:border-gray-600 rounded-md shadow-lg mt-1",
                option: ({ isFocused, isSelected }) =>
                  `px-3 py-2 cursor-pointer ${
                    isSelected
                      ? "bg-blue-500 text-white"
                      : isFocused
                        ? "bg-gray-100 dark:bg-gray-700 dark:text-white"
                        : "dark:text-white"
                  }`,
                singleValue: () => "flex items-center gap-2 dark:text-white",
                dropdownIndicator: () => "dark:text-gray-400 pl-1",
              }}
              classNamePrefix="react-select"
              isSearchable={false}
              aria-label={t("language")}
            />
          </div>
        </div>

        <p className="text-sm text-extra my-2">
          {t("subtitle")}{" "}
          <a
            className="underline"
            target="_blank"
            href="https://www.lukasolivier.be"
          >
            {t("authorLink")}
          </a>
        </p>
      </header>

      <SidebarForm />

      <footer className="mt-auto text-xs text-extra leading-relaxed space-y-2">
        <h2 className="text-sm font-medium dark:text-gray-300 mb-2 text-gray-800">
          {t("aboutTitle")}
        </h2>
        <p>{t("aboutDescription1")}</p>
        <p>{t("aboutDescription2")}</p>
        <nav className="mb-4">
          <Link
            href="/about"
            className="block text-xs font-medium dark:text-gray-300 text-gray-800 hover:underline"
          >
            {t("aboutLink")}
          </Link>
        </nav>
        <div className="flex items-center gap-3 mb-4 justify-end">
          <a
            href="https://discord.gg/nnQGn86K2n"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Join our Discord"
            className="opacity-60 hover:opacity-100 transition-opacity"
          >
            <Image
              src="/discord.svg"
              alt="Discord"
              width={24}
              height={24}
              className="dark:invert"
            />
          </a>
          <a
            href="https://github.com/LukasOlivier/route-random"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View on GitHub"
            className="opacity-60 hover:opacity-100 transition-opacity"
          >
            <Image
              src="/github.svg"
              alt="GitHub"
              width={24}
              height={24}
              className="dark:invert"
            />
          </a>
        </div>
      </footer>
    </>
  );
}
