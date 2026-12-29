import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/app/utils/seo";

interface PrivacyPolicyProps {
  params: Promise<{ locale: Locale }>;
}

export async function generateMetadata({
  params,
}: PrivacyPolicyProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "/privacy-policy",
    translated: false,
    title: "Privacy Policy | Route Random",
    description:
      "Privacy policy for Route Random, describing how location, route, feedback, and analytics data are handled.",
  });
}

export default async function PrivacyPolicyPage({
  params,
}: PrivacyPolicyProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <main
      lang="en"
      className="min-h-screen bg-gray-100 px-4 py-10 text-gray-900 dark:bg-gray-900 dark:text-gray-100 md:px-8"
    >
      <section className="mx-auto max-w-3xl rounded-xl bg-white p-6 shadow-sm dark:bg-gray-800 md:p-8">
        <h1 className="text-3xl font-semibold">Privacy Policy</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
          Last updated: December 29, 2026
        </p>

        <p className="mt-6 leading-7">
          Route Random is a route planning app for walking, running, and
          cycling. This page explains what data is processed when you use the
          app.
        </p>

        <h2 className="mt-8 text-xl font-semibold">What data is used</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
          <li>
            Your start location and route preferences (distance or time, pace,
            and shape) are used to generate routes. The location, and any
            waypoints you move, are sent to OpenRouteService to calculate the
            route.
          </li>
          <li>
            If you choose <strong>Use current location</strong> or turn on
            location tracking, your browser asks for permission first. Live
            tracking only shows your position on the map in your browser.
          </li>
          <li>
            Address searches are sent from your browser to Photon, a search
            service run by komoot, to find matching places. Map images are
            loaded from OpenStreetMap, which can see which area you are viewing.
          </li>
        </ul>

        <h2 className="mt-8 text-xl font-semibold">Route statistics</h2>
        <p className="mt-3 leading-7">
          For every generated route, Route Random stores statistics to improve
          the route generator: the requested distance, pace and shape, the
          resulting distance and elevation gain, quality measurements such as
          how much of the route repeats itself, any error, and the time. These
          statistics do not include your start location, the route itself, or
          anything that identifies you.
        </p>

        <h2 className="mt-8 text-xl font-semibold">Saved routes</h2>
        <p className="mt-3 leading-7">
          When you accept a route, it is saved so that you can reopen and share
          it. Route Random stores the route line, its distance and elevation
          gain, a random route ID, and the time it was saved. No name, email, IP
          address, or other identifier is stored with it.
        </p>
        <p className="mt-3 leading-7">
          The start marker is not saved, but the route line usually begins at
          your start location. Anyone who has the link can see the route, so
          choose a different starting point if you do not want to share where
          you live.
        </p>

        <h2 className="mt-8 text-xl font-semibold">Feedback</h2>
        <p className="mt-3 leading-7">
          Feedback you send is delivered to a Discord channel. It contains your
          reaction, your message, the route distance, and a link to the route if
          you accepted one. Please leave personal details out of your message.
        </p>

        <h2 className="mt-8 text-xl font-semibold">Analytics</h2>
        <p className="mt-3 leading-7">
          Route Random uses Umami, which it hosts itself, to count visits and
          button clicks. The part of the page address that contains your start
          location or route ID is not sent to Umami, and sessions are not
          recorded.
        </p>

        <h2 className="mt-8 text-xl font-semibold">Preventing abuse</h2>
        <p className="mt-3 leading-7">
          To limit how many routes can be generated in a short time, your IP
          address is kept in Upstash Redis for a few minutes and then deleted
          automatically. It is not linked to your routes or statistics, but it
          can appear in error logs if this check fails.
        </p>

        <h2 className="mt-8 text-xl font-semibold">Stored in your browser</h2>
        <p className="mt-3 leading-7">
          Your browser remembers your last start location, a copy of your last
          saved route so it also opens without a connection, your language, and
          whether you dismissed the app install prompt. You can remove this by
          clearing the site data in your browser.
        </p>

        <h2 className="mt-8 text-xl font-semibold">Third-party services</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
          <li>OpenRouteService (route generation)</li>
          <li>OpenStreetMap (map images)</li>
          <li>Photon by komoot (address search)</li>
          <li>Neon PostgreSQL (saved routes and route statistics)</li>
          <li>Upstash Redis (abuse prevention)</li>
          <li>Discord (feedback)</li>
        </ul>

        <h2 className="mt-8 text-xl font-semibold">Your choices</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-7">
          <li>You can use the app without creating an account.</li>
          <li>
            You can deny browser location permission and still pick a start
            location by hand.
          </li>
          <li>
            You can ask for a saved route to be deleted by sending its link to
            the address below.
          </li>
        </ul>

        <h2 className="mt-8 text-xl font-semibold">Contact</h2>
        <p className="mt-3 leading-7">
          For privacy questions, contact{" "}
          <a className="underline" href="mailto:olivier.lukas2003@gmail.com">
            olivier.lukas2003@gmail.com
          </a>
          .
        </p>

        <p className="mt-8 text-sm">
          <Link className="underline" href="/">
            Back to Route Random
          </Link>
        </p>
      </section>
    </main>
  );
}
