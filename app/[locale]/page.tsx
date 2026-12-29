import type { Metadata } from "next";
import type {
  SoftwareApplication,
  WebPage,
  WebSite,
  WithContext,
} from "schema-dts";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/locales";
import ClientPageWrapper from "../components/ClientPageWrapper";
import RouteStats from "../components/RouteStats";
import { serializeJsonLd } from "../utils/jsonLd";
import {
  localizedUrl,
  OG_IMAGE_URL,
  pageMetadata,
  SITE_NAME,
  SITE_URL,
} from "../utils/seo";

interface HomeProps {
  params: Promise<{ locale: Locale }>;
}

const author = {
  "@type": "Person",
  name: "Lukas Olivier",
  url: "https://lukasolivier.be",
} as const;

export async function generateMetadata({
  params,
}: HomeProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata" });
  return pageMetadata({
    locale,
    path: "/",
    title: t("homeTitle"),
    description: t("homeDescription"),
  });
}

export default async function Home({ params }: HomeProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Metadata");
  const url = localizedUrl(locale, "/");
  const description = t("homeDescription");

  const schemas: [
    WithContext<WebSite>,
    WithContext<WebPage>,
    WithContext<SoftwareApplication>,
  ] = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
      description,
    },
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: t("homeTitle"),
      url,
      description,
      image: OG_IMAGE_URL,
      inLanguage: locale,
      isPartOf: { "@type": "WebSite", url: SITE_URL, name: SITE_NAME },
      author,
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      description,
      url,
      applicationCategory: "HealthAndFitnessApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      author,
      image: OG_IMAGE_URL,
    },
  ];

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(schemas) }}
      />
      <ClientPageWrapper>
        <RouteStats />
      </ClientPageWrapper>
    </main>
  );
}
