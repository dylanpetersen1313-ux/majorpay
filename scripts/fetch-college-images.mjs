// One-off (re-runnable) fetch of a free campus photo for each college.
//
// Wikidata links colleges to their federal IPEDS ID (property P1771), the
// same ID salaries.json uses. For each college we try, in order:
//   1. the photo on its Wikidata entry (P18)
//   2. the main photo of its English Wikipedia article (free licenses only)
// and record a 1280px thumbnail URL plus the author and license, which the
// college pages must show next to the photo.
//
// Writes data/college-images.json. Run with: node scripts/fetch-college-images.mjs
// The result is committed so builds never depend on Wikimedia being reachable.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const UA = "college-pages-build/1.0 (static site build; low volume)";
const WIDTH = 1280;
const MIN_WIDTH = 640; // skip tiny originals; they look bad stretched across a page header
const PAUSE_MS = 1200; // be gentle: Wikimedia rate-limits fast clients

const ids = new Set(JSON.parse(readFileSync(resolve(root, "public/salaries.json"), "utf8")).schools.map((s) => s.id));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, headers = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json", ...headers } });
    if (res.ok) return res.json();
    if (attempt >= 6) throw new Error(`${res.status} ${url.slice(0, 120)}`);
    const wait = Number(res.headers.get("retry-after")) * 1000 || 5000 * attempt;
    process.stdout.write(` (HTTP ${res.status}, waiting ${Math.round(wait / 1000)}s)`);
    await sleep(wait);
  }
}

const stripHtml = (s) =>
  (s ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const usableName = (f) => f && !/\.(svg|gif|pdf|webm|ogv|ogg)$/i.test(f); // logos, maps, animations

// 1. Wikidata: IPEDS ID -> photo (P18) and English Wikipedia article
const sparql = `SELECT ?ipeds ?img ?article WHERE {
  ?item wdt:P1771 ?ipeds .
  OPTIONAL { ?item wdt:P18 ?img . }
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }
}`;
const wd = await getJson("https://query.wikidata.org/sparql?query=" + encodeURIComponent(sparql), {
  Accept: "application/sparql-results+json",
});
const candidates = new Map(); // id -> [file, ...]
const articleFor = new Map();
for (const b of wd.results.bindings) {
  const id = b.ipeds.value;
  if (!ids.has(id)) continue;
  if (!candidates.has(id)) candidates.set(id, []);
  const file = b.img && decodeURIComponent(b.img.value.split("/Special:FilePath/")[1] ?? "");
  if (usableName(file) && !candidates.get(id).includes(file)) candidates.get(id).push(file);
  if (b.article && !articleFor.has(id)) articleFor.set(id, decodeURIComponent(b.article.value.split("/wiki/")[1]).replace(/_/g, " "));
}
console.log(`Wikidata: ${candidates.size} of ${ids.size} colleges found, ${[...candidates.values()].filter((c) => c.length).length} with a photo`);

// 2. Wikipedia lead image (free licenses only) as a second choice for everyone with an article
const titles = [...new Set(articleFor.values())];
const leadImage = new Map(); // article title -> file
for (let i = 0; i < titles.length; i += 50) {
  const batch = titles.slice(i, i + 50);
  const data = await getJson(
    "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageimages&piprop=name&pilicense=free&titles=" +
      encodeURIComponent(batch.join("|"))
  );
  const back = new Map();
  for (const n of [...(data.query.normalized ?? []), ...(data.query.redirects ?? [])]) back.set(n.to, back.get(n.from) ?? n.from);
  for (const p of data.query.pages ?? []) if (p.pageimage) leadImage.set(back.get(p.title) ?? p.title, p.pageimage.replace(/_/g, " "));
  process.stdout.write(`\rWikipedia lead images: ${Math.min(i + 50, titles.length)}/${titles.length}`);
  await sleep(PAUSE_MS);
}
console.log();
for (const [id, title] of articleFor) {
  const f = leadImage.get(title);
  if (usableName(f) && !candidates.get(id).includes(f)) candidates.get(id).push(f);
}

// 3. Image details: thumbnail, size, author, license. The English Wikipedia
//    API answers for both Commons files and files hosted on Wikipedia itself.
const files = [...new Set([...candidates.values()].flat())];
const info = new Map();
for (let i = 0; i < files.length; i += 50) {
  const batch = files.slice(i, i + 50);
  const data = await getJson(
    "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo" +
      `&iiprop=url|size|extmetadata&iiurlwidth=${WIDTH}&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl|NonFree` +
      "&titles=" +
      encodeURIComponent(batch.map((f) => "File:" + f).join("|"))
  );
  const back = new Map((data.query.normalized ?? []).map((n) => [n.to, n.from]));
  for (const p of data.query.pages ?? []) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const m = ii.extmetadata ?? {};
    info.set((back.get(p.title) ?? p.title).replace(/^File:/, ""), {
      src: (ii.thumburl ?? ii.url).split("?")[0], // drop tracking params
      width: ii.thumbwidth ?? ii.width,
      height: ii.thumbheight ?? ii.height,
      originalWidth: ii.width,
      nonFree: !!m.NonFree?.value,
      page: ii.descriptionurl,
      artist: stripHtml(m.Artist?.value) || null,
      license: stripHtml(m.LicenseShortName?.value) || null,
      licenseUrl: m.LicenseUrl?.value || null,
    });
  }
  process.stdout.write(`\rImage details: ${Math.min(i + 50, files.length)}/${files.length}`);
  await sleep(PAUSE_MS);
}
console.log();

// 4. For each college keep the first candidate that is free, big enough and landscape.
const good = (v) => {
  if (!v || v.nonFree || !v.license || v.originalWidth < MIN_WIDTH) return false;
  const ratio = v.width / v.height;
  return ratio >= 0.75 && ratio <= 3.5; // the page crops it into a wide banner
};
const out = {};
for (const [id, list] of candidates) {
  const v = list.map((f) => info.get(f)).find(good);
  if (!v) continue;
  const { originalWidth: _w, nonFree: _n, ...keep } = v;
  out[id] = keep;
}

mkdirSync(resolve(root, "data"), { recursive: true });
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(resolve(root, "data/college-images.json"), JSON.stringify(sorted, null, 1) + "\n");
console.log(`Saved photos for ${Object.keys(out).length} of ${ids.size} colleges to data/college-images.json`);
