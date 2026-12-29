import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

interface GuideArticleProps {
  title: string;
  children: ReactNode;
  /** The guides overview doesn't need a link to itself. */
  showOverviewLink?: boolean;
}

export default function GuideArticle({
  title,
  children,
  showOverviewLink = true,
}: GuideArticleProps) {
  return (
    <main
      lang="en"
      className="min-h-screen bg-gray-100 px-4 py-10 text-gray-900 dark:bg-gray-900 dark:text-gray-100 md:px-8"
    >
      <article className="mx-auto max-w-3xl rounded-xl bg-white p-6 leading-7 shadow-sm dark:bg-gray-800 md:p-8 [&_a]:underline [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:mt-2 [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-4 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="text-3xl font-semibold leading-tight">{title}</h1>
        {children}
        <nav className="mt-8 flex flex-wrap gap-4 text-sm">
          <Link href="/">Back to Route Random</Link>
          {showOverviewLink && <Link href="/guides">All guides</Link>}
        </nav>
      </article>
    </main>
  );
}
