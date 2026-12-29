/** Guides are only written in English. */
export const guides = {
  fiveKm: {
    path: "/guides/5k-running-route",
    title: "How to Find a 5 km Running Route Near You",
    description:
      "Plan a 5 km running loop from your front door: how to generate one, what makes a good loop, and how to fix a route that isn't quite right.",
  },
  gpx: {
    path: "/guides/gpx-garmin-strava",
    title: "How to Import a GPX Route into Garmin or Strava",
    description:
      "Download a route as a GPX file, import it as a course in Garmin Connect or a route in Strava, and solve the most common import problems.",
  },
} as const;

export type Guide = (typeof guides)[keyof typeof guides];
