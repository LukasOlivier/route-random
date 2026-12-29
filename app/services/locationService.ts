const PHOTON_URL = "https://photon.komoot.io/api/";
const MAX_RESULTS = 5;
/** Photon rejects any other language. Without one it uses local names. */
const PHOTON_LANGUAGES = ["en", "de", "fr"];

export const MIN_QUERY_LENGTH = 3;

export interface LocationResult {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

interface PhotonFeature {
  properties: {
    osm_type?: string;
    osm_id?: number;
    name?: string;
    street?: string;
    housenumber?: string;
    postcode?: string;
    city?: string;
    state?: string;
    country?: string;
  };
  geometry: { coordinates: [number, number] };
}

function describePlace({ properties }: PhotonFeature): string {
  const { name, street, housenumber, postcode, city, state, country } =
    properties;
  const address = [street, housenumber].filter(Boolean).join(" ");
  const town = [postcode, city].filter(Boolean).join(" ");
  const parts = [name, address, town, state, country].filter(Boolean);
  // A city is its own name and town, and sometimes its own state.
  return [...new Set(parts)].join(", ");
}

/** Finds places while the user types. Throws if the search service fails. */
export async function searchLocations(
  query: string,
  locale: string,
  signal?: AbortSignal,
): Promise<LocationResult[]> {
  const params = new URLSearchParams({
    q: query.trim(),
    limit: String(MAX_RESULTS),
  });
  if (PHOTON_LANGUAGES.includes(locale)) params.set("lang", locale);

  const response = await fetch(`${PHOTON_URL}?${params}`, { signal });
  if (!response.ok) {
    throw new Error(`Location search failed: ${response.status}`);
  }

  const { features }: { features: PhotonFeature[] } = await response.json();
  const results = features.map((feature, index) => {
    const [lon, lat] = feature.geometry.coordinates;
    const { osm_type, osm_id } = feature.properties;
    return {
      id: `${osm_type}${osm_id}-${index}`,
      name: describePlace(feature),
      lat,
      lon,
    };
  });
  // One place can be mapped as several objects that look the same in a list.
  return results.filter(
    ({ name }, index) =>
      results.findIndex((other) => other.name === name) === index,
  );
}
