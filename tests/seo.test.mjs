import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { locales } from "../i18n/locales.ts";
import sitemapModule from "../app/sitemap.ts";
import { languageAlternates, pageMetadata } from "../app/utils/seo.ts";

const SITE = "https://route-random.lukasolivier.be";
const sitemap = sitemapModule.default;
const page = { title: "Title", description: "Description" };

test("translated pages are canonical in their own language", () => {
  const { alternates } = pageMetadata({
    ...page,
    locale: "nl",
    path: "/about",
  });
  assert.equal(alternates.canonical, `${SITE}/nl/about`);
  assert.equal(alternates.languages.en, `${SITE}/about`);
  assert.equal(alternates.languages["x-default"], `${SITE}/about`);
  assert.equal(Object.keys(alternates.languages).length, locales.length + 1);
  assert.equal(languageAlternates("/").fr, `${SITE}/fr`);
});

test("English-only pages point every language at the English URL", () => {
  const { alternates } = pageMetadata({
    ...page,
    locale: "nl",
    path: "/privacy-policy",
    translated: false,
  });
  assert.equal(alternates.canonical, `${SITE}/privacy-policy`);
  assert.equal(alternates.languages, undefined);
});

test("the sitemap lists each canonical URL once", () => {
  const urls = sitemap().map((entry) => entry.url);
  assert.equal(new Set(urls).size, urls.length);
  for (const path of ["", "/nl", "/about", "/pl/about", "/privacy-policy"]) {
    assert.ok(urls.includes(`${SITE}${path}`), path);
  }
  assert.ok(!urls.includes(`${SITE}/nl/privacy-policy`));
});

test("every language has the same messages", async () => {
  const keys = async (locale) => {
    const file = new URL(`../messages/${locale}.json`, import.meta.url);
    return Object.entries(JSON.parse(await readFile(file, "utf8")))
      .flatMap(([group, items]) =>
        Object.keys(items).map((key) => `${group}.${key}`),
      )
      .sort();
  };
  const expected = await keys("en");
  for (const locale of locales) assert.deepEqual(await keys(locale), expected);
});
