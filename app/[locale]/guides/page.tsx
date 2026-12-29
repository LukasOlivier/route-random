import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import GuideArticle from "@/app/components/GuideArticle";
import { guides } from "@/app/utils/guides";
import { pageMetadata } from "@/app/utils/seo";

interface GuideProps {
  params: Promise<{ locale: Locale }>;
}

export async function generateMetadata({
  params,
}: GuideProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "/guides",
    title: "Running Route and GPX Guides | Route Random",
    description:
      "Short, practical guides to finding new running routes and getting them onto your watch or phone.",
    translated: false,
  });
}

export default async function GuidesPage({ params }: GuideProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <GuideArticle title="Running route and GPX guides" showOverviewLink={false}>
      <ul>
        {Object.values(guides).map((guide) => (
          <li key={guide.path}>
            <Link href={guide.path}>{guide.title}</Link>
            <br />
            {guide.description}
          </li>
        ))}
      </ul>
    </GuideArticle>
  );
}
