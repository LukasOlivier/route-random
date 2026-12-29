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
    ...guides.fiveKm,
    translated: false,
  });
}

export default async function FiveKmGuide({ params }: GuideProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <GuideArticle title={guides.fiveKm.title}>
      <p>
        The quickest way to get a 5 km route is to let a generator draw a loop
        from where you are.{" "}
        <Link href="/?distance=5&pace=running">
          Open Route Random with 5 km and running already filled in
        </Link>
        , set your starting point, and generate a route.
      </p>

      <h2>Generate a 5 km loop</h2>
      <ol>
        <li>
          Set your starting point: search for an address, click on the map, or
          use your current location.
        </li>
        <li>
          Enter 5 as the distance and choose <strong>Running</strong> as the
          activity.
        </li>
        <li>
          Pick a route pattern, or leave it on <strong>All</strong> to get a mix
          of round and rectangular loops.
        </li>
        <li>
          Select <strong>Generate Route</strong>. If you don&apos;t like the
          result, reset it and generate another one.
        </li>
      </ol>

      <h2>Check the route before you go</h2>
      <ul>
        <li>
          <strong>Distance.</strong> Streets rarely add up to exactly 5 km. The
          generator aims to be within 7.5%, so expect roughly 4.6 to 5.4 km, and
          it tells you when it had to settle for something further off.
        </li>
        <li>
          <strong>Overlap.</strong> Sections you run twice are highlighted on
          the map. A short overlap near the start is normal. If there is a lot,
          generate another route.
        </li>
        <li>
          <strong>Elevation.</strong> The total climb is shown next to the
          distance. Compare it with a route you know to judge how hard it will
          feel.
        </li>
        <li>
          <strong>Surroundings.</strong> Map data can be out of date and
          doesn&apos;t show traffic or lighting. Look over unfamiliar sections
          first, especially if you run in the dark.
        </li>
      </ul>

      <h2>If you can&apos;t get a good loop</h2>
      <p>
        Water, motorways, and dead-end streets limit which loops are possible.
        Moving the starting point a few streets often helps, as does trying the
        other route pattern.
      </p>

      <h2>How long does 5 km take?</h2>
      <p>
        At 10 km/h, which is 6 minutes per kilometre, 5 km takes 30 minutes. At
        8 km/h it takes about 38 minutes, and walking at 5 km/h takes an hour.
        If you would rather plan by time, switch from <strong>Distance</strong>{" "}
        to <strong>Time</strong> and enter the minutes you have.
      </p>

      <h2>Take the route with you</h2>
      <p>
        Download the route as a GPX file to follow it on a watch. The{" "}
        <Link href={guides.gpx.path}>GPX guide for Garmin and Strava</Link>{" "}
        explains how.
      </p>
    </GuideArticle>
  );
}
