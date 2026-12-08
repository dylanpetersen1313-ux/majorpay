// Second pass after fetch-college-images.mjs: find a free photo for colleges
// that still have none. Adds to data/college-images.json, never replaces.
//
// Sources, in order:
//   1. Files in the college's Wikimedia Commons category (Wikidata P373),
//      or in its campus/buildings subcategories: usually many building photos.
//   2. Colleges Wikidata doesn't link to an IPEDS ID: find their English
//      Wikipedia article by exact name and use its main free photo.
//   3. Last resort: a photo of the college's town, stored with kind "area"
//      so the page captions it as the town, not the campus.
//
// Run with: node scripts/fetch-more-college-images.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const outFile = resolve(root, "data/college-images.json");
const UA = "college-pages-build/1.0 (static site build; low volume)";
const WIDTH = 1280;
const PAUSE_MS = 1100;

const STATES = {
  AK: "Alaska", AL: "Alabama", AR: "Arkansas", AZ: "Arizona", CA: "California", CO: "Colorado", CT: "Connecticut",
  DC: "District of Columbia", DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", IA: "Iowa", ID: "Idaho",
  IL: "Illinois", IN: "Indiana", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", MA: "Massachusetts", MD: "Maryland",
  ME: "Maine", MI: "Michigan", MN: "Minnesota", MO: "Missouri", MP: "Northern Mariana Islands", MS: "Mississippi",
  MT: "Montana", NC: "North Carolina", ND: "North Dakota", NE: "Nebraska", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NV: "Nevada", NY: "New York", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  PR: "Puerto Rico", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas",
  UT: "Utah", VA: "Virginia", VI: "U.S. Virgin Islands", VT: "Vermont", WA: "Washington", WI: "Wisconsin",
  WV: "West Virginia", WY: "Wyoming",
};

const schools = JSON.parse(readFileSync(resolve(root, "public/salaries.json"), "utf8")).schools;
const images = JSON.parse(readFileSync(outFile, "utf8"));
const missing = () => schools.filter((s) => !images[s.id]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = () =>
  writeFileSync(outFile, JSON.stringify(Object.fromEntries(Object.entries(images).sort(([a], [b]) => a.localeCompare(b))), null, 1) + "\n");

async function getJson(url, headers = {}) {
  for (let attempt = 1; ; attempt++) {
    let res;
    try {
      res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json", ...headers } });
    } catch {
      res = null;
    }
    if (res?.ok) return res.json();
    if (attempt >= 6) throw new Error(`${res?.status ?? "network"} ${url.slice(0, 120)}`);
    const wait = Number(res?.headers.get("retry-after")) * 1000 || 5000 * attempt;
    await sleep(wait);
  }
}
const api = (params) => getJson("https://commons.wikimedia.org/w/api.php?format=json&formatversion=2&" + params);
const enwiki = (params) => getJson("https://en.wikipedia.org/w/api.php?format=json&formatversion=2&" + params);

const stripHtml = (s) =>
  (s ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[-–—,.'’()&]/g, " ")
    .replace(/\band\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const IINFO = `prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=${WIDTH}&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl|NonFree`;
function toEntry(page) {
  const ii = page.imageinfo?.[0];
  if (!ii) return null;
  const m = ii.extmetadata ?? {};
  return {
    title: page.title,
    src: (ii.thumburl ?? ii.url).split("?")[0],
    width: ii.thumbwidth ?? ii.width,
    height: ii.thumbheight ?? ii.height,
    originalWidth: ii.width,
    nonFree: !!m.NonFree?.value,
    page: ii.descriptionurl,
    artist: stripHtml(m.Artist?.value) || null,
    license: stripHtml(m.LicenseShortName?.value) || null,
    licenseUrl: m.LicenseUrl?.value || null,
  };
}
const usable = (e, minWidth = 1000) => {
  if (!e || e.nonFree || !e.license || e.originalWidth < minWidth) return false;
  if (!/\.(jpe?g|tiff?)$/i.test(e.title)) return false; // photos; png/svg are usually logos, maps, diagrams
  const r = e.width / e.height;
  return r >= 1.2 && r <= 2.6;
};
const keep = (e, extra = {}) => ({
  src: e.src,
  width: e.width,
  height: e.height,
  page: e.page,
  artist: e.artist,
  license: e.license,
  licenseUrl: e.licenseUrl,
  ...extra,
});

// Rank files in a college's category: building and campus shots first; skip
// people, sports, logos, documents.
const BAD = /logo|seal|crest|emblem|flag|map|plan|diagram|chart|signature|wordmark|coat of arms|portrait|headshot|president|dean|coach|team|player|football|basketball|baseball|soccer|softball|volleyball|hockey|lacrosse|jersey|uniform|mascot|graduat|commencement|diploma|yearbook|letter|document|patch|medal|stamp|ticket|poster|interior|inside|classroom|dorm room|bed|food/i;
const GOOD = /campus|hall|library|building|quad|aerial|chapel|tower|gate|main|center|centre|exterior|lawn|green|college|university|academy|institute|entrance|plaza|clock/i;
const score = (e) => (BAD.test(e.title) ? -100 : 0) + (GOOD.test(e.title) ? 10 : 0) + Math.min(e.originalWidth, 4000) / 1000;

async function bestInCategory(cat, depth = 0) {
  const data = await api(
    `generator=categorymembers&gcmtitle=${encodeURIComponent("Category:" + cat)}&gcmtype=file&gcmlimit=60&${IINFO}`
  );
  await sleep(PAUSE_MS);
  const files = (data.query?.pages ?? []).map(toEntry).filter((e) => usable(e)).filter((e) => score(e) > 0);
  files.sort((a, b) => score(b) - score(a));
  if (files.length) return files[0];
  if (depth > 0) return null;
  // No usable files directly in the category: look one level down in campus-ish subcategories.
  const subs = await api(`list=categorymembers&cmtitle=${encodeURIComponent("Category:" + cat)}&cmtype=subcat&cmlimit=100`);
  await sleep(PAUSE_MS);
  const names = (subs.query?.categorymembers ?? [])
    .map((c) => c.title.replace(/^Category:/, ""))
    .filter((n) => /campus|building|hall|aerial|exterior|architecture|library|quad|chapel|view/i.test(n) && !BAD.test(n))
    .slice(0, 3);
  for (const n of names) {
    const hit = await bestInCategory(n, depth + 1);
    if (hit) return hit;
  }
  return null;
}

// ---------- 1. Commons categories for colleges Wikidata knows ----------
const sparql = `SELECT ?ipeds ?cat ?article ?placeLabel ?placeImg WHERE {
  ?item wdt:P1771 ?ipeds .
  OPTIONAL { ?item wdt:P373 ?cat . }
  OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }
  OPTIONAL { ?item wdt:P131 ?place . ?place wdt:P18 ?placeImg . ?place rdfs:label ?placeLabel . FILTER(LANG(?placeLabel) = "en") }
}`;
const wd = await getJson("https://query.wikidata.org/sparql?query=" + encodeURIComponent(sparql), {
  Accept: "application/sparql-results+json",
});
const wdInfo = new Map();
for (const b of wd.results.bindings) {
  const id = b.ipeds.value;
  const cur = wdInfo.get(id) ?? {};
  cur.cat ??= b.cat?.value;
  cur.article ??= b.article && decodeURIComponent(b.article.value.split("/wiki/")[1]).replace(/_/g, " ");
  if (b.placeImg && !cur.placeImg) {
    cur.placeImg = decodeURIComponent(b.placeImg.value.split("/Special:FilePath/")[1] ?? "");
    cur.placeLabel = b.placeLabel?.value;
  }
  wdInfo.set(id, cur);
}

let added = { category: 0, article: 0, area: 0 };
const todo1 = missing().filter((s) => wdInfo.get(s.id)?.cat);
console.log(`Missing ${missing().length}. Trying Commons categories for ${todo1.length}…`);
let n = 0;
for (const s of todo1) {
  n++;
  try {
    const hit = await bestInCategory(wdInfo.get(s.id).cat);
    if (hit) {
      images[s.id] = keep(hit);
      added.category++;
    }
  } catch (e) {
    console.log(`\n  skipped ${s.name}: ${e.message}`);
  }
  if (n % 25 === 0) {
    save();
    process.stdout.write(`\r  ${n}/${todo1.length}, found ${added.category}`);
  }
}
save();
console.log(`\r  ${n}/${todo1.length}, found ${added.category}`);

// ---------- 2. Wikipedia article by exact name for colleges Wikidata missed ----------
const todo2 = missing().filter((s) => !wdInfo.has(s.id) || !wdInfo.get(s.id).cat);
console.log(`Trying Wikipedia articles for ${todo2.length}…`);
for (const s of todo2) {
  try {
    let title = wdInfo.get(s.id)?.article;
    if (!title) {
      const q = await enwiki(`action=query&list=search&srlimit=5&srsearch=${encodeURIComponent(`"${s.name}" ${STATES[s.state] ?? s.state}`)}`);
      await sleep(PAUSE_MS);
      title = (q.query?.search ?? []).map((r) => r.title).find((t) => norm(t) === norm(s.name) || norm(t) === norm(s.name.replace(/\s*-\s*/g, " ")));
    }
    if (!title) continue;
    const data = await enwiki(
      `action=query&redirects=1&prop=pageimages&piprop=name&pilicense=free&titles=${encodeURIComponent(title)}`
    );
    await sleep(PAUSE_MS);
    const file = data.query?.pages?.[0]?.pageimage;
    if (!file) continue;
    const info = await enwiki(`action=query&titles=${encodeURIComponent("File:" + file)}&${IINFO}`);
    await sleep(PAUSE_MS);
    const e = toEntry(info.query?.pages?.[0] ?? {});
    if (usable(e, 640)) {
      images[s.id] = keep(e);
      added.article++;
    }
  } catch (e) {
    console.log(`  skipped ${s.name}: ${e.message}`);
  }
}
save();
console.log(`  found ${added.article}`);

// ---------- 3. Last resort: a photo of the town ----------
const todo3 = missing();
console.log(`Trying town photos for ${todo3.length}…`);
for (const s of todo3) {
  try {
    let file = wdInfo.get(s.id)?.placeImg;
    let place = wdInfo.get(s.id)?.placeLabel;
    // Only trust Wikidata's place if it is the college's own city.
    if (file && place && norm(place) !== norm(s.city)) file = null;
    if (!file) {
      const data = await enwiki(
        `action=query&redirects=1&prop=pageimages&piprop=name&pilicense=free&titles=${encodeURIComponent(`${s.city}, ${STATES[s.state] ?? s.state}`)}`
      );
      await sleep(PAUSE_MS);
      file = data.query?.pages?.[0]?.pageimage;
    }
    if (!file) continue;
    const info = await enwiki(`action=query&titles=${encodeURIComponent("File:" + file)}&${IINFO}`);
    await sleep(PAUSE_MS);
    const e = toEntry(info.query?.pages?.[0] ?? {});
    if (usable(e, 800)) {
      images[s.id] = keep(e, { kind: "area", place: `${s.city}, ${STATES[s.state] ?? s.state}` });
      added.area++;
    }
  } catch (e) {
    console.log(`  skipped ${s.name}: ${e.message}`);
  }
}
save();
console.log(`  found ${added.area}`);
console.log(`Done. ${Object.keys(images).length} of ${schools.length} colleges have a photo; ${missing().length} still without.`);
