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
    ...guides.gpx,
    translated: false,
  });
}

export default async function GpxGuide({ params }: GuideProps) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <GuideArticle title={guides.gpx.title}>
      <p>
        A GPX file stores a route as a list of points, and most sports apps and
        watches can read it. These steps use a route from{" "}
        <Link href="/">Route Random</Link>, but they work for GPX files from
        other sources too. Menu names can differ slightly between app versions.
      </p>

      <h2>Download the GPX file</h2>
      <ol>
        <li>Generate a route and check that you are happy with it.</li>
        <li>
          Select <strong>Accept</strong>, then the download button on the map.
        </li>
        <li>
          Save the file somewhere you can find it. Its name starts with{" "}
          <strong>route-random</strong> and ends in <strong>.gpx</strong>.
        </li>
      </ol>

      <h2>Import it into Garmin Connect</h2>
      <p>Garmin calls a route that you follow a course.</p>
      <ol>
        <li>
          Sign in to Garmin Connect on a computer and open{" "}
          <strong>Training &amp; Planning</strong>, then{" "}
          <strong>Courses</strong>.
        </li>
        <li>
          Choose <strong>Import</strong> and select the GPX file.
        </li>
        <li>Choose the course type, give it a clear name, and save it.</li>
        <li>
          In the Garmin Connect app on your phone, open the course from{" "}
          <strong>Training &amp; Planning</strong> &gt; <strong>Courses</strong>{" "}
          and send it to your device.
        </li>
        <li>
          On the watch, start an activity and look for the course under{" "}
          <strong>Navigation</strong> &gt; <strong>Courses</strong>.
        </li>
      </ol>
      <p>
        Not every Garmin watch supports courses. Check the manual for your model
        if you can&apos;t find the option.
      </p>

      <h2>Import it into Strava</h2>
      <ol>
        <li>
          Sign in to the Strava website and go to <strong>Dashboard</strong>,
          then <strong>My Routes</strong>.
        </li>
        <li>
          Select <strong>Create New Route</strong> and upload the GPX file.
        </li>
        <li>Adjust the route if you need to, then save it.</li>
      </ol>
      <p>
        See{" "}
        <a href="https://support.strava.com/hc/en-us/articles/206811950-How-to-import-a-GPX-File-as-a-Strava-Route">
          Strava&apos;s import instructions
        </a>{" "}
        for the current steps.
      </p>

      <h2>Common problems</h2>
      <ul>
        <li>
          <strong>The upload is rejected as an activity.</strong> A planned
          route has no recorded times, so it can&apos;t be uploaded as a
          workout. Import it as a course in Garmin Connect or a route in Strava
          instead.
        </li>
        <li>
          <strong>The course isn&apos;t on the watch.</strong> Importing only
          adds it to your account. Send it to the device and sync the watch.
        </li>
        <li>
          <strong>The distance is slightly different.</strong> Apps measure the
          same line in different ways, and some snap it to their own map.
        </li>
      </ul>

      <p>
        Need a route first? Read{" "}
        <Link href={guides.fiveKm.path}>how to find a 5 km running route</Link>.
      </p>
    </GuideArticle>
  );
}
