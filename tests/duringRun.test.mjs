import assert from "node:assert/strict";
import test from "node:test";
import { searchLocations } from "../app/services/locationService.ts";
import { buildRouteArrows } from "../app/utils/routeArrows.ts";
import {
  cacheRoute,
  clearCachedRoute,
  getCachedRoute,
} from "../app/utils/routeCache.ts";

test("arrows point along the path, at even distances", () => {
  const right = buildRouteArrows([
    { x: 0, y: 0 },
    { x: 330, y: 0 },
  ]);
  assert.deepEqual(
    right.map(([, tip]) => tip.x),
    [55, 165, 275],
  );
  assert.ok(right.every(([a, tip, b]) => a.x < tip.x && b.x < tip.x));

  const [[wing, tip]] = buildRouteArrows([
    { x: 0, y: 200 },
    { x: 0, y: 200 },
    { x: 0, y: 100 },
  ]);
  assert.ok(wing.y > tip.y);
  assert.deepEqual(buildRouteArrows([]), []);
  assert.deepEqual(buildRouteArrows([{ x: 1, y: 1 }]), []);
});

test("a cached route is only used for its own ID", (t) => {
  const items = new Map();
  globalThis.localStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: (key) => items.delete(key),
  };
  t.after(() => delete globalThis.localStorage);
  const route = {
    coordinates: [
      [4, 51],
      [4.1, 51],
    ],
    distance: 5000,
    elevationGain: 12,
  };

  cacheRoute("a", route);
  assert.deepEqual(getCachedRoute("a"), route);
  assert.equal(getCachedRoute("b"), null);
  items.set("lastRoute", '{"id":"a"}');
  assert.equal(getCachedRoute("a"), null);
  clearCachedRoute();
  assert.equal(getCachedRoute("a"), null);
});

test("address search names places and only sends supported languages", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  const urls = [];
  const place = (properties) => ({
    properties,
    geometry: { coordinates: [4.35, 50.85] },
  });
  globalThis.fetch = async (url) => {
    urls.push(new URL(url));
    return Response.json({
      features: [
        place({ name: "Gent", city: "Gent", country: "Belgium" }),
        place({ name: "Gent", city: "Gent", country: "Belgium" }),
        place({
          street: "Main Street",
          housenumber: "5",
          postcode: "9000",
          city: "Gent",
        }),
      ],
    });
  };

  const results = await searchLocations("gent", "nl");
  assert.deepEqual(
    results.map(({ name }) => name),
    ["Gent, Belgium", "Main Street 5, 9000 Gent"],
  );
  assert.deepEqual([results[0].lat, results[0].lon], [50.85, 4.35]);
  assert.equal(urls[0].searchParams.has("lang"), false);

  await searchLocations("gent", "de");
  assert.equal(urls[1].searchParams.get("lang"), "de");

  globalThis.fetch = async () => new Response(null, { status: 503 });
  await assert.rejects(searchLocations("gent", "en"));
});
