// Builds one static HTML page per college and per major from salaries.json,
// plus index pages and a sitemap. These exist so search engines (and people
// searching things like "rutgers computer science salary") land on a real
// page with the numbers on it, instead of an empty calculator.
//
// Pure functions: renderSite(data, images, conferences) returns a Map of "path" -> HTML.
// vite.config.js writes them out after the build. Styles live in
// public/site.css, shared with the methodology, terms and privacy pages.

import { MAP_VIEWBOX, DC_CIRCLE, INSET_LINES, STATE_PATHS } from "./us-state-paths.mjs";
import { majorName } from "./major-names.mjs";
import { COLLEGE_ALIASES } from "../src/lib/collegeAliases.js";

// Other names people search with (UVA, Penn State...), by college ID.
const ALIASES_BY_ID = new Map(COLLEGE_ALIASES.map(([id, , aliases]) => [String(id), aliases]));

export const SITE = "https://tuitionvalue.com";

export const STATES = {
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

const INCOME_LABELS = { "0-30k": "$0–30k", "30-48k": "$30–48k", "48-75k": "$48–75k", "75-110k": "$75–110k", "110k+": "$110k+" };

// ---------- helpers ----------

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const money = (n) => (n == null ? null : `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`);
const num = (n) => n.toLocaleString("en-US");
const slugify = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Path of a state's page, e.g. /states/new-york/.
export const statePagePath = (st) => `/states/${slugify(STATES[st] ?? st)}/`;

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Linear-interpolated percentile, q in [0, 1].
const quantile = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo);
};
const kDollars = (n) => (n === 0 ? "$0" : `$${Math.round(n / 1000)}K`);

// Same rule as the calculator with nothing picked (src/lib/cost.js getAnnualCost).
const typicalAnnualCost = (t) => (t ? t.netPriceAvg ?? t.inStateSticker ?? t.outOfStateSticker ?? null : null);
const yearLabel = (y) => (y && /^\d\d-\d\d$/.test(y) ? `20${y.slice(0, 2)}–${y.slice(3)}` : "2026–27");

// ---------- shared page shell (also used for methodology, terms, privacy) ----------

export const FONT_LINKS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/site.css">`;

export const ANALYTICS = `<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>
<script defer src="/_vercel/insights/script.js"></script>`;

// Main sections, in nav order. The section the page belongs to is marked
// aria-current="page" (shown bold): college, college + major and state
// pages count as Colleges.
const NAV = [
  ["Colleges", "/colleges/", /^\/(colleges|states)\//],
  ["Majors", "/majors/", /^\/majors\//],
  ["Methodology", "/methodology.html", /^\/methodology\.html$/],
];
const MENU_ICON = `<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;

export function siteNav(path = "") {
  const link = ([label, href, re], cls = "") =>
    `<a${cls ? ` class="${cls}"` : ""} href="${href}"${re.test(path) ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<header class="wrap top">
<a class="logo" href="/" aria-label="Tuition Value home"><b>Tuition</b><span>Value</span></a>
<nav class="nav" aria-label="Main">${NAV.map((n) => link(n, "wide")).join("")}<details class="menu"><summary aria-label="Menu">${MENU_ICON}<span>Menu</span></summary><div class="menu-panel">${NAV.map((n) => link(n)).join("")}</div></details><a class="nav-cta" href="/#calculator"><span class="long">Open calculator</span><span class="short">Calculator</span></a></nav>
</header>`;
}

export function siteFooter(generatedAt) {
  const built = generatedAt
    ? ` Data file built ${longDate(generatedAt)}.`
    : "";
  return `<footer class="site-footer">
<div class="wrap">
<div class="foot-grid">
<div class="foot-about"><a class="logo" href="/"><b>Tuition</b><span>Value</span></a><p>What college costs and what it pays, school by school and major by major, from U.S. Department of Education data.</p></div>
<div class="foot-cols">
<div><p>Explore</p><ul><li><a href="/calculator/">Cost calculator</a></li><li><a href="/colleges/">Colleges</a></li><li><a href="/majors/">Majors</a></li><li><a href="/states/">Colleges by state</a></li></ul></div>
<div><p>About the data</p><ul><li><a href="/methodology.html">Methodology</a></li><li><a href="/terms.html">Terms &amp; data disclaimer</a></li><li><a href="/privacy.html">Privacy</a></li></ul></div>
<div><p>Contact</p><ul><li><a href="mailto:tuitionvalue@gmail.com">tuitionvalue@gmail.com</a></li><li><a href="https://www.tiktok.com/@tuitionvalue" target="_blank" rel="noopener noreferrer">TikTok @tuitionvalue</a></li></ul></div>
</div>
</div>
</div>
<div class="fine-band"><div class="wrap">
<p class="fine">Data: U.S. Dept. of Education College Scorecard (earnings) and IPEDS (prices).${built} Not affiliated with the Dept. of Education or any school listed. Informational only, not financial or career advice. Individual pay varies.</p>
</div></div>
</footer>`;
}

// Social preview for pages without a college photo (made by scripts/make-og-image.mjs).
export const DEFAULT_OG = { src: `${SITE}/og.png`, width: 1200, height: 630 };

const longDate = (iso) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

// "Updated ... · Source ..." line under the page title.
const updatedLine = (generatedAt) =>
  `<p class="updated">${generatedAt ? `Updated <time datetime="${generatedAt.slice(0, 10)}">${longDate(generatedAt)}</time> · ` : ""}Source: U.S. Dept. of Education <a href="https://collegescorecard.ed.gov/data/" rel="noopener" target="_blank">College Scorecard</a> and <a href="https://nces.ed.gov/ipeds/" rel="noopener" target="_blank">IPEDS</a></p>`;

function page({ path, title, description, band, body, jsonLd = [], generatedAt, image, stamp = true }) {
  const url = SITE + path;
  const og = image ?? DEFAULT_OG;
  const ld = jsonLd.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Tuition Value">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${esc(og.src)}">
${og.width ? `<meta property="og:image:width" content="${og.width}">\n<meta property="og:image:height" content="${og.height}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b2b20">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
${FONT_LINKS}
${ld}
${ANALYTICS}
${band.includes("data-share") ? SHARE_SCRIPT : ""}
</head>
<body>
<div class="band">
${siteNav(path)}
<div class="wrap band-body">
${band}
${stamp ? updatedLine(generatedAt) : ""}
</div>
</div>
<main class="wrap">
${body}
</main>
${siteFooter(generatedAt)}
${BACK_TO_TOP}
</body>
</html>
`;
}

const breadcrumbLd = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + path })),
});

const stats = (items) =>
  `<dl class="stats">${items
    .map(([value, label, good]) => `<div class="stat"><dt>${esc(label)}</dt><dd${good ? ' class="good"' : ""}>${value}</dd></div>`)
    .join("")}</dl>`;

const cta = (text, href = "/#calculator") => `<div class="cta"><p>${text}</p><a class="btn" href="${href}"${href.includes("?") ? ' rel="nofollow"' : ""}>Open the calculator</a></div>`;

// Share button for the top of college and major pages. Phones get the
// device share menu (copies the link where there is none). Script: SHARE_SCRIPT.
const shareButton = () =>
  `<button type="button" class="share-btn" data-share><svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg><span aria-live="polite">Share link</span></button>`;

// Floating "Back to top" button: appears after scrolling down a screen.
const BACK_TO_TOP = `<button type="button" class="to-top" aria-label="Back to top" hidden><svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg><span>Top</span></button>
<script>
(() => {
  const b = document.currentScript.previousElementSibling;
  const update = () => { b.hidden = scrollY < innerHeight; };
  addEventListener("scroll", update, { passive: true });
  update();
  b.addEventListener("click", () => {
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
    document.querySelector(".logo").focus({ preventScroll: true });
  });
})();
</script>`;

// Cost / Salaries switch on college pages. Without JS both views show, one
// after the other. #salaries in the URL opens the salaries view.
const VIEW_SWITCH_SCRIPT = `<script>
(() => {
  const sw = document.querySelector("[data-view-switch]");
  const views = [...document.querySelectorAll("[data-view]")];
  if (!sw || views.length < 2) return;
  const show = (name, scroll) => {
    for (const v of views) v.hidden = v.dataset.view !== name;
    for (const b of sw.querySelectorAll("[data-view-btn]")) b.setAttribute("aria-pressed", String(b.dataset.viewBtn === name));
    history.replaceState(null, "", location.pathname + location.search + (name === "cost" ? "" : "#" + name));
    if (scroll) sw.scrollIntoView({ block: "start" });
  };
  sw.hidden = false;
  for (const b of document.querySelectorAll(".view-next [data-view-btn]")) b.hidden = false;
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-view-btn]");
    if (b) show(b.dataset.viewBtn, !sw.contains(b));
  });
  addEventListener("hashchange", () => show(location.hash === "#salaries" ? "salaries" : "cost", false));
  show(location.hash === "#salaries" ? "salaries" : "cost", false);
})();
</script>`;

const SHARE_SCRIPT = `<script>
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-share]");
  if (!b) return;
  const url = document.querySelector('link[rel="canonical"]').href;
  if (navigator.share) {
    try { await navigator.share({ title: document.title, url }); return; }
    catch (err) { if (err.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); }
  catch { prompt("Copy this link:", url); return; }
  const label = b.querySelector("span");
  label.textContent = "Link copied";
  b.classList.add("done");
  setTimeout(() => { label.textContent = "Share link"; b.classList.remove("done"); }, 2000);
});
</script>`;


// Sort buttons for a table whose <tbody data-sortable> rows carry
// data-name and data-pay. Choice is kept in the URL as ?sort=pay|name.
function sortControl(defaultKey) {
  const btn = (key, label) =>
    `<button type="button" data-sort="${key}" aria-pressed="${key === defaultKey}">${label}</button>`;
  return `<div class="sort" role="group" aria-label="Sort by"><span>Sort by</span>${btn("pay", "Highest earnings")}${btn("name", "A–Z")}</div>
<script>
document.addEventListener("DOMContentLoaded", () => {
  const body = document.querySelector("[data-sortable]");
  const buttons = [...document.querySelectorAll("[data-sort]")];
  const rows = [...body.rows];
  function sortBy(key) {
    const sorted = [...rows].sort((a, b) =>
      key === "pay"
        ? (Number(b.dataset.pay) || -1) - (Number(a.dataset.pay) || -1) || a.dataset.name.localeCompare(b.dataset.name)
        : a.dataset.name.localeCompare(b.dataset.name)
    );
    body.append(...sorted);
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sort === key)));
    const url = new URL(location.href);
    if (key === "${defaultKey}") url.searchParams.delete("sort"); else url.searchParams.set("sort", key);
    history.replaceState(null, "", url);
  }
  buttons.forEach((b) => b.addEventListener("click", () => sortBy(b.dataset.sort)));
  const start = new URLSearchParams(location.search).get("sort");
  if (start === "pay" || start === "name") sortBy(start);
});
</script>`;
}

// Credited photo for the top of a college page (free license, via Wikimedia Commons).
function photo(s, img) {
  const generic = !img.artist || /^(self|unknown|own work)$/i.test(img.artist);
  const who = generic ? "Wikimedia Commons contributor" : img.artist.length > 60 ? img.artist.slice(0, 57) + "…" : img.artist;
  const license = img.licenseUrl ? `<a href="${esc(img.licenseUrl)}" rel="license noopener" target="_blank">${esc(img.license)}</a>` : esc(img.license);
  const isArea = img.kind === "area";
  return `<figure class="photo"><img src="${esc(img.src)}" width="${img.width}" height="${img.height}" alt="${
    isArea ? esc(img.place) : `${esc(s.name)} campus`
  }" fetchpriority="high" decoding="async">
<figcaption>${isArea ? `Pictured: ${esc(img.place)}, where the college is located. ` : ""}Photo: <a href="${esc(
    img.page
  )}" rel="noopener" target="_blank">${esc(who)}</a>, ${license}, via Wikimedia Commons</figcaption></figure>`;
}

// ---------- state map for /colleges/ ----------
// Drawn into the page at build time, so the state links work without
// JavaScript. A small script adds the hover readout and the price/salary toggle.

const MAP_RAMP = ["#dcefe3", "#a6d8b9", "#6cb88c", "#2f8a5e", "#135a3c"]; // one green, light = low
const MAP_TERRITORIES = [
  ["PR", 902, 438],
  ["VI", 902, 478],
  ["MP", 902, 518],
];
const MAP_METRICS = {
  net: ["Net price", "Net price per year", "Median of each college's average net price after grants and scholarships."],
  pay: ["Typical salary", "Typical salary", "Median of each college's typical salary: the middle of its majors, four years after graduation."],
};
const kMoney = (n) => `$${Math.round(n / 1000)}K`;

function stateMap(rows) {
  const scale = {};
  for (const key of Object.keys(MAP_METRICS)) {
    const v = rows.map((r) => r[key]).filter((x) => x != null).sort((a, b) => a - b);
    const breaks = [1, 2, 3, 4].map((k) => v[Math.floor((k / 5) * v.length)]);
    const step = (x) => (x == null ? -1 : breaks.filter((b) => x >= b).length);
    scale[key] = {
      step,
      fill: (x) => (step(x) < 0 ? "#e4e0d7" : MAP_RAMP[step(x)]),
      legend: MAP_RAMP.map((color, i) => [color, i === 0 ? v[0] : breaks[i - 1], i === 4 ? v.at(-1) : breaks[i]]),
    };
  }
  const byCode = new Map(rows.map((r) => [r.code, r]));
  const fills = (r) =>
    `fill="${scale.net.fill(r.net)}" data-fill-net="${scale.net.fill(r.net)}" data-fill-pay="${scale.pay.fill(r.pay)}"`;
  const link = (code, inner) => {
    const r = byCode.get(code);
    if (!r) return "";
    const label = `${r.name}: net price ${r.net != null ? money(r.net) : "n/a"}, typical salary ${r.pay != null ? money(r.pay) : "n/a"}. Open the ${r.name} page.`;
    return `<a href="${r.path}" data-st="${code}" data-name="${esc(r.name)}" data-net="${r.net ?? ""}" data-pay="${r.pay ?? ""}" data-n="${r.colleges}" aria-label="${esc(label)}">${inner(r)}</a>`;
  };

  const shapes = Object.entries(STATE_PATHS)
    .map(([code, d]) => link(code, (r) => `<path d="${d}" ${fills(r)}/>`))
    .join("");
  const dc = link("DC", (r) => `<circle cx="${DC_CIRCLE.cx}" cy="${DC_CIRCLE.cy}" r="${DC_CIRCLE.r + 2}" ${fills(r)} stroke-width="1.5"/>`);
  const territories = MAP_TERRITORIES.map(([code, x, y]) =>
    link(code, (r) => {
      const ink = (key) => (scale[key].step(r[key]) >= 3 ? "#ffffff" : "#17201b");
      return `<rect x="${x}" y="${y}" width="30" height="30" ${fills(r)}/><text x="${x + 15}" y="${y + 19.5}" text-anchor="middle" font-size="12" font-weight="600" stroke="none" fill="${ink("net")}" data-ink-net="${ink("net")}" data-ink-pay="${ink("pay")}">${code}</text>`;
    })
  ).join("");

  const legends = Object.entries(MAP_METRICS)
    .map(
      ([key, [, long]]) => `<div class="map-legend" data-legend="${key}"${key === "net" ? "" : " hidden"}>
<p>${long}, median by state</p>
<ol>${scale[key].legend.map(([color, from, to]) => `<li><span style="background:${color}"></span>${kMoney(from)}–${kMoney(to)}</li>`).join("")}</ol>
</div>`
    )
    .join("");

  return `<section class="map" data-hide-on-text-search aria-label="Map of colleges by state">
<div class="map-controls">
<div class="seg" role="group" aria-label="Color the map by">${Object.entries(MAP_METRICS)
    .map(([key, [short]]) => `<button type="button" data-metric="${key}" aria-pressed="${key === "net"}">${short}</button>`)
    .join("")}</div>
${Object.entries(MAP_METRICS)
  .map(([key, [, , note]]) => `<p class="map-note" data-note="${key}"${key === "net" ? "" : " hidden"}>${note}</p>`)
  .join("")}
<p class="map-filter-note" aria-live="polite" hidden></p>
</div>
<figure class="map-fig">
<div class="map-view">
<div class="map-zoom" role="group" aria-label="Zoom the map"><button type="button" data-zoom="in" aria-label="Zoom in"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg></button><button type="button" data-zoom="out" aria-label="Zoom out" disabled><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></svg></button><button type="button" data-zoom="reset" aria-label="Show the whole map" disabled><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>
<svg viewBox="${MAP_VIEWBOX}" role="group" aria-label="U.S. states. Select a state to see its colleges.">
<g class="map-states" stroke="#ffffff" stroke-width="1" stroke-linejoin="round">${shapes}${dc}${territories}</g>
<path d="${INSET_LINES}" fill="none" stroke="#cfcabe" stroke-width="1.5" aria-hidden="true"/>
<path class="map-hl" d="" fill="none" stroke="#17201b" stroke-width="2" stroke-linejoin="round" pointer-events="none" aria-hidden="true"/>
</svg>
<p class="map-drag-hint" hidden>Drag to move the map</p>
</div>
<figcaption>${legends}</figcaption>
</figure>
<div class="map-readout" aria-live="polite"><p class="map-hint"><span class="wide">Hover over a state to see its numbers. Click it to see its colleges.</span><span class="narrow">Tap a state to see its colleges.</span></p></div>
</section>
<script>
(() => {
  const map = document.currentScript.previousElementSibling;
  const readout = map.querySelector(".map-readout");
  const outline = map.querySelector(".map-hl");
  const hint = readout.innerHTML;
  const fmt = (v) => (v ? "$" + Number(v).toLocaleString("en-US") : "n/a");
  let metric = "net";
  let current = null;
  function show(a) {
    if (a === current) return;
    if (current) { current.firstElementChild.removeAttribute("stroke"); current.firstElementChild.removeAttribute("stroke-width"); }
    current = a;
    outline.setAttribute("d", "");
    if (!a) { readout.innerHTML = hint; return; }
    const shape = a.firstElementChild;
    // States: an outline drawn on top of the whole map. D.C. and territories sit apart, so outline them in place.
    if (shape.tagName === "path") outline.setAttribute("d", shape.getAttribute("d"));
    else { shape.setAttribute("stroke", "#17201b"); shape.setAttribute("stroke-width", "2"); }
    const n = Number(a.dataset.n);
    readout.innerHTML = "";
    const title = document.createElement("p"); title.className = "map-name"; title.textContent = a.dataset.name;
    const dl = document.createElement("dl");
    for (const [key, label] of [["net", "Net price per year"], ["pay", "Typical salary"]]) {
      const div = document.createElement("div");
      const dt = document.createElement("dt"); dt.textContent = label;
      const dd = document.createElement("dd"); dd.textContent = fmt(a.dataset[key]); if (key !== metric) dd.className = "dim";
      div.append(dt, dd); dl.append(div);
    }
    const go = document.createElement("a"); go.href = a.getAttribute("href"); go.className = "map-go";
    go.textContent = "Compare all " + n + (n === 1 ? " college" : " colleges") + " →";
    readout.append(title, dl, go);
  }
  map.querySelectorAll(".map-states a").forEach((a) => {
    a.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(a); });
    a.addEventListener("focus", () => show(a));
  });
  map.querySelector(".map-states").addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") show(null); });
  map.querySelectorAll("[data-metric]").forEach((b) =>
    b.addEventListener("click", () => {
      metric = b.dataset.metric;
      map.querySelectorAll("[data-metric]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      map.querySelectorAll("[data-fill-net]").forEach((el) => el.setAttribute("fill", el.getAttribute("data-fill-" + metric)));
      map.querySelectorAll("[data-ink-net]").forEach((el) => el.setAttribute("fill", el.getAttribute("data-ink-" + metric)));
      map.querySelectorAll("[data-legend]").forEach((el) => (el.hidden = el.dataset.legend !== metric));
      map.querySelectorAll("[data-note]").forEach((el) => (el.hidden = el.dataset.note !== metric));
      if (current) show(current);
    })
  );
  // Zoom: buttons step the SVG viewBox in or out around the middle of the
  // current view; when zoomed in, drag (mouse or finger) moves the view.
  // A drag never counts as a click on the state under it.
  const svg = map.querySelector(".map-view > svg");
  const base = svg.getAttribute("viewBox").split(" ").map(Number);
  const zoomBtns = Object.fromEntries([...map.querySelectorAll("[data-zoom]")].map((b) => [b.dataset.zoom, b]));
  const dragHint = map.querySelector(".map-drag-hint");
  const STEPS = [1, 1.6, 2.6, 4, 6], MAXK = STEPS[STEPS.length - 1];
  let k = 1, cx = base[0] + base[2] / 2, cy = base[1] + base[3] / 2;
  function view() {
    const w = base[2] / k, h = base[3] / k;
    cx = Math.min(Math.max(cx, base[0] + w / 2), base[0] + base[2] - w / 2);
    cy = Math.min(Math.max(cy, base[1] + h / 2), base[1] + base[3] - h / 2);
    svg.setAttribute("viewBox", [cx - w / 2, cy - h / 2, w, h].map((v) => v.toFixed(1)).join(" "));
    zoomBtns.in.disabled = k >= MAXK - 0.01;
    zoomBtns.out.disabled = zoomBtns.reset.disabled = k <= 1.01;
    map.classList.toggle("zoomed", k > 1.01);
    dragHint.hidden = k <= 1.01;
  }
  zoomBtns.in.addEventListener("click", () => { k = STEPS.find((v) => v > k + 0.01) || MAXK; view(); });
  zoomBtns.out.addEventListener("click", () => { k = [...STEPS].reverse().find((v) => v < k - 0.01) || 1; view(); });
  zoomBtns.reset.addEventListener("click", () => { k = 1; view(); });
  // Fingers: one finger drags a zoomed map; two fingers pinch to zoom, keeping
  // the point between them in place (so moving them together pans too).
  const ptrs = new Map();
  let drag = null, pinch = null, moved = false;
  const pair = () => {
    const [p, q] = [...ptrs.values()];
    return { d: Math.hypot(p.x - q.x, p.y - q.y) || 1, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  };
  const startDrag = (p) => {
    drag = { x: p.x, y: p.y, cx, cy, per: base[2] / k / svg.getBoundingClientRect().width };
  };
  svg.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button > 0) return;
    if (!ptrs.size) moved = false;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) {
      const m = pair(), r = svg.getBoundingClientRect(), w = base[2] / k, h = base[3] / k;
      pinch = { d: m.d, k, px: cx - w / 2 + ((m.x - r.left) / r.width) * w, py: cy - h / 2 + ((m.y - r.top) / r.height) * h };
      drag = null;
      moved = true;
    } else if (ptrs.size === 1 && k > 1.01) startDrag(ptrs.get(e.pointerId));
  });
  addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptrs.size === 2) {
      const m = pair(), r = svg.getBoundingClientRect();
      k = Math.min(Math.max(pinch.k * m.d / pinch.d, 1), MAXK);
      const w = base[2] / k, h = base[3] / k;
      cx = pinch.px - ((m.x - r.left) / r.width) * w + w / 2;
      cy = pinch.py - ((m.y - r.top) / r.height) * h + h / 2;
      map.classList.add("dragging");
      view();
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!moved && Math.hypot(dx, dy) < 6) return;
    if (!moved) { moved = true; svg.setPointerCapture && svg.setPointerCapture(e.pointerId); map.classList.add("dragging"); }
    cx = drag.cx - dx * drag.per; cy = drag.cy - dy * drag.per;
    view();
  });
  const endDrag = (e) => {
    ptrs.delete(e.pointerId);
    pinch = null;
    drag = null;
    if (ptrs.size === 1 && k > 1.01) startDrag([...ptrs.values()][0]);
    if (!ptrs.size) map.classList.remove("dragging");
  };
  addEventListener("pointerup", endDrag);
  addEventListener("pointercancel", endDrag);
  svg.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  // Conference filter: keep only the states with a college in the picked
  // conference(s) in color, and bring the map into view.
  const stateLinks = [...map.querySelectorAll(".map-states a")];
  const filterNote = map.querySelector(".map-filter-note");
  (window.listFilterHooks = window.listFilterHooks || []).push((confs) => {
    const on = new Set();
    if (confs.length)
      document.querySelectorAll("[data-item][data-conf]").forEach((el) => {
        if (!el.dataset.conf.split(" ").some((c) => confs.includes(c))) return;
        const h = el.closest("[data-group]") && el.closest("[data-group]").querySelector("h2[id]");
        if (h) on.add(h.id.toUpperCase());
      });
    stateLinks.forEach((a) => a.classList.toggle("off", confs.length > 0 && !on.has(a.dataset.st)));
    map.classList.toggle("filtered", confs.length > 0);
    const names = [...document.querySelectorAll("[data-conf-filter] input:checked")].map((b) => b.parentElement.textContent.trim());
    const list = names.length > 2 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names.join(" and ");
    filterNote.hidden = !confs.length;
    filterNote.textContent = confs.length ? "Highlighted: the " + on.size + (on.size === 1 ? " state" : " states") + " with " + list + " colleges." : "";
    if (!confs.length) return;
    requestAnimationFrame(() => {
      if (map.hidden) return;
      const r = map.getBoundingClientRect();
      if (r.top > innerHeight - 160 || r.bottom < 80) map.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
  });
})();
</script>`;
}

// ---------- the site ----------

// Search box for the list pages. Every word typed must appear in the item's
// data-q text (name, city, state...). Script: LIST_FILTER_SCRIPT.
function searchBox({ label, placeholder }) {
  return `<div class="search" role="search">
<label class="sr-only" for="list-search">${esc(label)}</label>
<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
<input id="list-search" type="search" placeholder="${esc(placeholder)}" autocomplete="off" spellcheck="false">
</div>`;
}

// "3 colleges found" line under the filters, filled in by LIST_FILTER_SCRIPT.
const filterStatus = (noun) => `<p class="search-status" id="search-status" data-noun="${esc(noun)}" aria-live="polite"></p>`;

// Conference dropdown (multi-select), from data/conferences.json. Items
// carry data-conf with the conference id(s) they belong to.
function conferenceFilter(conferences) {
  if (!conferences.length) return "";
  const groups = [...new Set(conferences.map((c) => c.group))];
  return `<div class="filter-row"><span class="filter-label">Filter by</span><details class="conf-filter" data-conf-filter>
<summary>Conference<span data-conf-count></span><svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></summary>
<div class="conf-panel" role="group" aria-label="Athletic conferences">
<div class="conf-head"><span>Pick one or more</span><button type="button" data-conf-clear>Clear</button></div>
${groups
  .map(
    (g) =>
      `<p class="conf-group">${esc(g)}</p>${conferences
        .filter((c) => c.group === g)
        .map((c) => `<label title="${esc(c.name)}"><input type="checkbox" value="${esc(c.id)}">${esc(c.label)}</label>`)
        .join("")}`
  )
  .join("\n")}
</div>
</details></div>`;
}

// Runs the search box and the Conference filter together on a list page:
// an item ([data-item]) shows only if it matches every active filter.
// Sections ([data-group]) with nothing left hide, and [data-hide-on-search]
// blocks hide while any filter is on. State is kept in the URL as ?q= and
// ?conf=sec,big-ten so filtered views can be shared. Other scripts can add
// functions to window.listFilterHooks; they run after each change with the
// picked conference ids.
const LIST_FILTER_SCRIPT = `<script>
window.listFilterHooks = window.listFilterHooks || [];
document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("list-search");
  const status = document.getElementById("search-status");
  const noun = status.dataset.noun;
  const cf = document.querySelector("[data-conf-filter]");
  const boxes = cf ? [...cf.querySelectorAll("input[type=checkbox]")] : [];
  const items = [...document.querySelectorAll("[data-item]")];
  const groups = [...document.querySelectorAll("[data-group]")];
  const hideWhileFiltering = [...document.querySelectorAll("[data-hide-on-search]")];
  const hideWhileTyping = [...document.querySelectorAll("[data-hide-on-text-search]")];
  const norm = (t) => t.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const keys = items.map((el) => norm(el.dataset.q || ""));
  const confsOf = items.map((el) => (el.dataset.conf || "").split(" ").filter(Boolean));
  function run() {
    const raw = input ? input.value.trim() : "";
    const words = norm(raw).split(" ").filter(Boolean);
    const confs = boxes.filter((b) => b.checked).map((b) => b.value);
    let shown = 0;
    items.forEach((el, i) => {
      const hit = words.every((w) => keys[i].includes(w)) && (!confs.length || confsOf[i].some((c) => confs.includes(c)));
      el.hidden = !hit;
      if (hit) shown++;
    });
    window.listFilterHooks.forEach((f) => f(confs));
    groups.forEach((g) => { g.hidden = !g.querySelector("[data-item]:not([hidden])"); });
    const active = words.length > 0 || confs.length > 0;
    hideWhileFiltering.forEach((el) => { el.hidden = active; });
    hideWhileTyping.forEach((el) => { el.hidden = words.length > 0; });
    if (cf) {
      cf.classList.toggle("active", confs.length > 0);
      cf.querySelector("[data-conf-count]").textContent = confs.length ? "(" + confs.length + ")" : "";
    }
    status.textContent = !active
      ? ""
      : shown
        ? shown.toLocaleString("en-US") + " " + noun + (shown === 1 ? "" : "s") + " found"
        : confs.length
          ? "No " + noun + "s match these filters."
          : "No " + noun + "s match \\u201c" + raw + "\\u201d.";
    const url = new URL(location.href);
    if (words.length) url.searchParams.set("q", raw); else url.searchParams.delete("q");
    if (confs.length) url.searchParams.set("conf", confs.join(",")); else url.searchParams.delete("conf");
    history.replaceState(null, "", url.href.replace(/%2C/gi, ","));
  }
  if (input) input.addEventListener("input", run);
  boxes.forEach((b) => b.addEventListener("change", run));
  if (cf) {
    cf.querySelector("[data-conf-clear]").addEventListener("click", () => { boxes.forEach((b) => { b.checked = false; }); run(); });
    document.addEventListener("click", (e) => { if (cf.open && !cf.contains(e.target)) cf.open = false; });
    cf.addEventListener("keydown", (e) => { if (e.key === "Escape" && cf.open) { cf.open = false; cf.querySelector("summary").focus(); } });
  }
  const params = new URLSearchParams(location.search);
  const q = params.get("q");
  if (q && input) input.value = q;
  const picked = (params.get("conf") || "").split(",");
  boxes.forEach((b) => { b.checked = picked.includes(b.value); });
  if ((q && input) || boxes.some((b) => b.checked)) run();
});
</script>`;

// Major pages: number the colleges left after filtering 1, 2, 3... by salary.
const RERANK_SCRIPT = `<script>
(window.listFilterHooks = window.listFilterHooks || []).push(() => {
  [...document.querySelectorAll("tbody[data-sortable] tr")]
    .filter((tr) => !tr.hidden)
    .sort((a, b) => a.dataset.rank - b.dataset.rank)
    .forEach((tr, i) => { tr.cells[0].textContent = i + 1; });
});
</script>`;

export function renderSite(rawData, images = {}, conferenceData = null) {
  // Show everyday major names everywhere (scripts/major-names.mjs), but keep
  // the official federal name for URLs and for the note on each major page.
  const officialName = new Map();
  const display = (official) => {
    const name = majorName(official);
    const prev = officialName.get(name);
    if (prev != null && prev !== official) throw new Error(`major-names.mjs: "${prev}" and "${official}" both display as "${name}"`);
    officialName.set(name, official);
    return name;
  };
  const data = {
    ...rawData,
    majors: rawData.majors.map((m) => ({ ...m, major: display(m.major) })),
    schools: rawData.schools.map((s) => ({ ...s, programs: s.programs.map((p) => ({ ...p, major: display(p.major) })) })),
  };
  const { schools, generatedAt } = data;
  const pages = new Map();
  const majorList = data.majors; // majors offered at 5+ schools (what the site counts as "majors")
  // A few federal major names differ only by punctuation ("Multi/..." vs
  // "Multi-/..."), so number any repeats instead of overwriting. Slugs come
  // from the official name so URLs don't change with display names.
  const usedMajorSlugs = new Set();
  const majorSlug = new Map(
    majorList.map((m) => {
      const base = slugify(officialName.get(m.major));
      let slug = base;
      for (let i = 2; usedMajorSlugs.has(slug); i++) slug = `${base}-${i}`;
      usedMajorSlugs.add(slug);
      return [m.major, slug];
    })
  );

  // School slugs: name, or name + state when two schools share a name.
  const nameCount = new Map();
  for (const s of schools) nameCount.set(slugify(s.name), (nameCount.get(slugify(s.name)) ?? 0) + 1);
  const schoolSlug = new Map(
    schools.map((s) => {
      const base = slugify(s.name);
      return [s.id, nameCount.get(base) > 1 ? `${base}-${s.state.toLowerCase()}` : base];
    })
  );
  const schoolPath = (s) => `/colleges/${schoolSlug.get(s.id)}/`;
  // "Bethel University (MN)" where several colleges share a name, for titles.
  const schoolTitle = (s) => (nameCount.get(slugify(s.name)) > 1 ? `${s.name} (${s.state})` : s.name);
  const majorPath = (m) => `/majors/${majorSlug.get(m)}/`;
  const majorLink = (m) => (majorSlug.has(m) ? `<a href="${majorPath(m)}">${esc(m)}</a>` : esc(m));

  const byState = new Map();
  for (const s of schools) {
    if (!byState.has(s.state)) byState.set(s.state, []);
    byState.get(s.state).push(s);
  }
  for (const list of byState.values()) list.sort((a, b) => a.name.localeCompare(b.name));
  // Athletic conference of each college (data/conferences.json), for the
  // Conference filter on /colleges/ and each major's page.
  const conferences = conferenceData?.conferences ?? [];
  const confOf = new Map();
  for (const c of conferences) for (const [id] of c.members) confOf.set(String(id), c.id);
  const confAttr = (s) => (confOf.has(s.id) ? ` data-conf="${confOf.get(s.id)}"` : "");

  const stateName = (st) => STATES[st] ?? st;
  const statePath = statePagePath;
  const states = [...byState.keys()].sort((a, b) => stateName(a).localeCompare(stateName(b)));

  // Per-college summary numbers used by the state and ranking pages.
  // Typical salary = the middle of the college's majors (year 4).
  // "Years of pay" = four years at the average net price ÷ that salary;
  // only computed with at least 3 majors so one program can't skew it.
  const MIN_PROGRAMS_FOR_VALUE = 3;
  const info = new Map(
    schools.map((s) => {
      const pays = s.programs.filter((p) => p.earnings4yr != null).map((p) => p.earnings4yr);
      const net = s.tuition?.netPriceAvg ?? null;
      const pay = pays.length ? median(pays) : null;
      const years = net > 0 && pays.length >= MIN_PROGRAMS_FOR_VALUE ? (net * 4) / pay : null;
      return [s.id, { net, pay, majors: pays.length, years }];
    })
  );

  // Colleges offering each major (with salary data), plus the comparison
  // numbers the college, major and college + major pages share.
  const schoolsByMajor = new Map(majorList.map((m) => [m.major, []]));
  for (const s of schools)
    for (const p of s.programs) if (p.earnings4yr != null && schoolsByMajor.has(p.major)) schoolsByMajor.get(p.major).push({ s, pay: p.earnings4yr });
  const nationalMedian = new Map([...schoolsByMajor].filter(([, r]) => r.length).map(([m, r]) => [m, median(r.map((x) => x.pay))]));
  // Rank of each college within a major by salary, 1 = highest. Key: `${id}|${major}`.
  const payRank = new Map();
  for (const [m, rows] of schoolsByMajor) [...rows].sort((a, b) => b.pay - a.pay).forEach((r, i) => payRank.set(`${r.s.id}|${m}`, i + 1));
  // College + major page, e.g. /colleges/rutgers-university-new-brunswick/computer-science/.
  const comboPath = (s, m) => `${schoolPath(s)}${majorSlug.get(m)}/`;
  // Only programs with enough to compare get their own page: larger colleges
  // (where nearly all "<school> <major> salary" searches are), with price
  // data, in a state where 5+ colleges offer the major so the state
  // comparison means something. Everything else stays on the college and
  // major pages, so the site doesn't fill up with thin template pages.
  // Lower MIN_SIZE_FOR_COMBO to add more once these are indexed.
  const MIN_STATE_PEERS_FOR_COMBO = 5;
  const MIN_SIZE_FOR_COMBO = 10000;
  const statePeers = new Map();
  for (const [m, rows] of schoolsByMajor)
    for (const r of rows) statePeers.set(`${r.s.state}|${m}`, (statePeers.get(`${r.s.state}|${m}`) ?? 0) + 1);
  const comboSet = new Set();
  for (const [m, rows] of schoolsByMajor)
    for (const r of rows)
      if (r.s.tuition?.netPriceAvg > 0 && (r.s.size ?? 0) >= MIN_SIZE_FOR_COMBO && statePeers.get(`${r.s.state}|${m}`) >= MIN_STATE_PEERS_FOR_COMBO) comboSet.add(`${r.s.id}|${m}`);
  const hasCombo = (s, m) => comboSet.has(`${s.id}|${m}`);
  const pctDiff = (a, b) => Math.round(((a - b) / b) * 100);
  const vsText = (pay, ref) => {
    const d = pctDiff(pay, ref);
    return d === 0 ? "about the same as" : `${Math.abs(d)}% ${d > 0 ? "more than" : "less than"}`;
  };

  // ----- one page per college -----
  for (const s of schools) {
    const t = s.tuition;
    const img = images[s.id];
    const annual = typicalAnnualCost(t);
    const programs = [...s.programs].filter((p) => p.earnings4yr != null).sort((a, b) => b.earnings4yr - a.earnings4yr);
    const isPublic = s.control === "Public";
    const where = `${s.city}, ${stateName(s.state)}`;
    const top = programs[0];
    const low = programs[programs.length - 1];
    const medianPay = programs.length ? median(programs.map((p) => p.earnings4yr)) : null;
    const maxPay = top?.earnings4yr ?? 1;

    const figures = [];
    if (t?.netPriceAvg != null) figures.push([money(t.netPriceAvg), "Average net price per year"]);
    if (isPublic && t?.inStateSticker != null) figures.push([money(t.inStateSticker), "In-state sticker price"]);
    if (isPublic && t?.outOfStateSticker != null && t.outOfStateSticker !== t.inStateSticker) figures.push([money(t.outOfStateSticker), "Out-of-state sticker price"]);
    if (!isPublic && t?.inStateSticker != null) figures.push([money(t.inStateSticker), "Sticker price per year"]);
    if (annual != null) figures.push([money(annual * 4), `Four years at ${t?.netPriceAvg != null ? "average net price" : "that price"}`]);
    // Salary figures live in their own view (see VIEW_SWITCH_SCRIPT).
    const payFigures = [];
    if (medianPay != null) payFigures.push([money(medianPay), "Typical major's median salary, year 4", true]);
    if (programs.length > 1) payFigures.push([money(top.earnings4yr), `Highest: ${top.major}`]);
    if (programs.length) payFigures.push([num(programs.length), `${programs.length === 1 ? "Major" : "Majors"} with salary data`]);
    const costSummary = [];

    const summary = [];
    if (programs.length) {
      summary.push(
        `${esc(s.name)} is a ${esc(s.control.toLowerCase())} college in ${esc(where)}. Federal data reports median salaries for ${programs.length} of its bachelor's ${
          programs.length === 1 ? "program" : "programs"
        }, measured four years after graduation.`
      );
      if (programs.length > 1)
        summary.push(
          `The highest-paid is ${majorLink(top.major)} at ${money(top.earnings4yr)} a year; the lowest is ${majorLink(low.major)} at ${money(
            low.earnings4yr
          )}. The middle program earns ${money(medianPay)}.`
        );
      else summary.push(`Graduates of its ${majorLink(top.major)} program earned a median of ${money(top.earnings4yr)} a year.`);
      const compared = programs.filter((p) => nationalMedian.has(p.major));
      if (compared.length) {
        const above = compared.filter((p) => p.earnings4yr > nationalMedian.get(p.major));
        const best = [...compared].sort(
          (a, b) => pctDiff(b.earnings4yr, nationalMedian.get(b.major)) - pctDiff(a.earnings4yr, nationalMedian.get(a.major))
        )[0];
        const bestDiff = pctDiff(best.earnings4yr, nationalMedian.get(best.major));
        summary.push(
          `Compared with the same major at other colleges, ${
            compared.length === 1
              ? `its program pays ${vsText(best.earnings4yr, nationalMedian.get(best.major))} the national median`
              : `${above.length} of its ${compared.length} programs pay more than the national median for that major${
                  bestDiff > 0 ? `, led by ${hasCombo(s, best.major) ? `<a href="${comboPath(s, best.major)}">${esc(best.major)}</a>` : majorLink(best.major)} at ${bestDiff}% above` : ""
                }`
          }.`
        );
      }
    }
    if (t?.netPriceAvg != null)
      costSummary.push(
        `Families on financial aid paid an average of ${money(t.netPriceAvg)} a year after grants and scholarships${
          t.inStateSticker != null ? `, compared with a sticker price of ${money(t.inStateSticker)}${isPublic ? " in-state" : ""}` : ""
        }.`
      );
    else if (t?.inStateSticker != null)
      costSummary.push(`${esc(s.name)}'s sticker price is ${money(t.inStateSticker)} a year${isPublic ? " in-state" : ""} before financial aid.`);
    else if (!t) costSummary.push(`Price data for ${esc(s.name)} isn't available in the federal files, so only salaries are shown.`);

    const incomeRows =
      t?.netPriceByIncome &&
      Object.entries(INCOME_LABELS)
        .filter(([k]) => t.netPriceByIncome[k] != null)
        .map(([k, label]) => `<tr><td>${label}</td><td class="n">${money(t.netPriceByIncome[k])}</td><td class="n">${money(t.netPriceByIncome[k] * 4)}</td></tr>`);

    const majorRows = programs
      .map((p) => {
        const nat = nationalMedian.get(p.major);
        const d = nat != null ? pctDiff(p.earnings4yr, nat) : null;
        return `<tr><td>${hasCombo(s, p.major) ? `<a href="${comboPath(s, p.major)}">${esc(p.major)}</a>` : majorLink(p.major)}</td><td class="barcell" aria-hidden="true"><span class="bar" style="width:${Math.max(
          2,
          Math.round((p.earnings4yr / maxPay) * 120)
        )}px"></span></td><td class="n">${money(p.earnings4yr)}</td><td class="n">${
          d == null ? '<span class="muted">n/a</span>' : `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d)}%`
        }</td></tr>`;
      })
      .join("");

    const nearby = byState
      .get(s.state)
      .filter((o) => o.id !== s.id)
      .sort((a, b) => (b.size ?? 0) - (a.size ?? 0))
      .slice(0, 12)
      .sort((a, b) => a.name.localeCompare(b.name));

    const path = schoolPath(s);
    const priceYear = yearLabel(t?.priceYear);
    const descBits = [];
    if (t?.netPriceAvg != null) descBits.push(`average net price ${money(t.netPriceAvg)}/yr`);
    if (top)
      descBits.push(
        programs.length === 1
          ? `${top.major} graduates earn a median ${money(top.earnings4yr)}`
          : `median salaries for ${programs.length} majors, up to ${money(top.earnings4yr)}`
      );
    // Most searches that find college pages are "[college] tuition / cost per
    // year", so the title and description lead with the price. The sticker
    // price is the full cost of attendance, so it's never called "tuition".
    const sticker = t?.inStateSticker ?? null;
    const outSticker = isPublic && t?.outOfStateSticker != null && t.outOfStateSticker !== sticker ? t.outOfStateSticker : null;
    const titlePrice =
      t?.netPriceAvg != null
        ? `${money(t.netPriceAvg)}/yr After Aid`
        : sticker != null
          ? `${money(sticker)}/yr${isPublic ? " In-State" : ""}`
          : null;
    const title = titlePrice
      ? `${schoolTitle(s)} Tuition & Cost: ${titlePrice}`
      : `${schoolTitle(s)}: Cost and Salary by Major | Tuition Value`;
    const priceBits = [];
    if (sticker != null)
      priceBits.push(
        `${s.name} costs ${money(sticker)} a year${isPublic ? " in-state" : ""}${outSticker != null ? ` (${money(outSticker)} out-of-state)` : ""} before aid in ${priceYear}`
      );
    if (t?.netPriceAvg != null)
      priceBits.push(`${sticker != null ? "families on aid pay" : `families on aid at ${s.name} pay`} ${money(t.netPriceAvg)} on average`);
    const description = priceBits.length
      ? `${priceBits.join(", but ")}. See your price by family income${
          programs.length ? ` and graduate salaries for ${programs.length} ${programs.length === 1 ? "major" : "majors"}` : ""
        }.`
      : `${s.name} (${s.city}, ${s.state}) cost and salary by major: ${descBits.join(", ")}. Federal College Scorecard and IPEDS data.`;

    const band = `<div class="hero-grid${img ? " has-photo" : ""}">
<div>
<p class="crumbs"><a href="/colleges/">Colleges</a> › <a href="${statePath(s.state)}">${esc(stateName(s.state))}</a></p>
<h1>${esc(s.name)}</h1>
<p class="meta">${esc(where)} · ${esc(s.control)}${s.size ? ` · ${num(s.size)} undergraduates` : ""}</p>
${shareButton()}
</div>
${img ? photo(s, img) : ""}
</div>`;

    // Two views on one page: tuition and cost first (what most searchers
    // want), salaries one tap away. Both stay in the HTML so search engines
    // read them; VIEW_SWITCH_SCRIPT hides the inactive one.
    const costHtml = `
${figures.length ? stats(figures) : ""}
${costSummary.length ? `<div class="summary">${costSummary.map((p) => `<p>${p}</p>`).join("\n")}</div>` : ""}
${
  incomeRows && incomeRows.length
    ? `<h2>Cost by family income</h2>
<p class="note">Average net price, what families in each income bracket paid after grants and scholarships, ${priceYear} (estimated).${
        isPublic ? " These figures are for in-state students; out-of-state students at public schools usually pay more." : ""
      }</p>
<div class="table"><table>
<thead><tr><th>Family income</th><th class="n">Per year</th><th class="n">Four years</th></tr></thead>
<tbody>${incomeRows.join("")}</tbody>
</table></div>`
    : ""
}
${cta(`<strong>See what ${esc(s.name)} would cost you.</strong> Add your residency and family income, then compare it with up to four other schools.`, `/?t=${encodeURIComponent(s.id)}#calculator`)}`;

    const payHtml = programs.length
      ? `
${stats(payFigures)}
<div class="summary">${summary.map((p) => `<p>${p}</p>`).join("\n")}</div>
<h2>Salary by major</h2>
<p class="note">Median annual earnings four years after graduation. "Vs. national" compares each program with the median for that major across all colleges.</p>
<div class="table"><table>
<thead><tr><th>Major</th><th class="barcell"></th><th class="n">Salary, year 4</th><th class="n">Vs. national</th></tr></thead>
<tbody>${majorRows}</tbody>
</table></div>`
      : "";

    const hasCost = Boolean(t);
    const views =
      hasCost && payHtml
        ? `<div class="seg view-switch" role="group" aria-label="Show" data-view-switch hidden>
<button type="button" data-view-btn="cost" aria-pressed="true">Tuition &amp; cost</button>
<button type="button" data-view-btn="salaries" aria-pressed="false">Salaries by major</button>
</div>
<section id="cost" data-view="cost" aria-label="Tuition and cost">${costHtml}
<p class="view-next"><button type="button" data-view-btn="salaries" hidden>See salaries for ${programs.length} ${
            programs.length === 1 ? "major" : "majors"
          } at ${esc(s.name)} →</button></p>
</section>
<section id="salaries" data-view="salaries" aria-label="Salaries by major">${payHtml}
<p class="view-next"><button type="button" data-view-btn="cost" hidden>See tuition and cost at ${esc(s.name)} →</button></p>
</section>
${VIEW_SWITCH_SCRIPT}`
        : `${hasCost ? costHtml : ""}${payHtml}${hasCost ? "" : costHtml}`;

    const body = `
${views}

${
  nearby.length
    ? `<h2>Other colleges in ${esc(stateName(s.state))}</h2>
<ul class="links">${nearby.map((o) => `<li><a href="${schoolPath(o)}">${esc(o.name)}</a></li>`).join("")}</ul>
<p class="note"><a href="${statePath(s.state)}">Compare all ${byState.get(s.state).length} colleges in ${esc(stateName(s.state))}</a></p>`
    : ""
}
`;

    const jsonLd = [
      {
        "@context": "https://schema.org",
        "@type": "CollegeOrUniversity",
        name: s.name,
        address: { "@type": "PostalAddress", addressLocality: s.city, addressRegion: s.state, addressCountry: "US" },
        url: SITE + path,
        ...(img && img.kind !== "area" ? { image: img.src } : {}),
      },
      breadcrumbLd([
        ["Colleges", "/colleges/"],
        [stateName(s.state), statePath(s.state)],
        [s.name, path],
      ]),
    ].filter(Boolean);

    pages.set(path, page({ path, title, description, band, body, jsonLd, generatedAt, image: img }));
  }

  // ----- one page per major -----

  // Majors with enough priced colleges get a "cheapest colleges for ..." page.
  const MIN_PRICED_FOR_CHEAPEST = 10;
  const pricedRows = (major) =>
    schoolsByMajor
      .get(major)
      .filter((r) => r.s.tuition?.netPriceAvg > 0)
      .sort((a, b) => a.s.tuition.netPriceAvg - b.s.tuition.netPriceAvg || b.pay - a.pay);
  const cheapestPath = (major) => `${majorPath(major)}cheapest/`;
  const hasCheapest = (major) => pricedRows(major).length >= MIN_PRICED_FOR_CHEAPEST;

  for (const m of majorList) {
    const rows = schoolsByMajor.get(m.major).sort((a, b) => b.pay - a.pay);
    if (!rows.length) continue;
    const priced = pricedRows(m.major);
    const cheapest = priced[0];
    const pays = rows.map((r) => r.pay);
    const med = median(pays);
    const hi = rows[0];
    const lo = rows[rows.length - 1];
    const path = majorPath(m.major);

    const tableRows = rows
      .map(({ s, pay }, i) => {
        const annual = typicalAnnualCost(s.tuition);
        return `<tr data-item${confAttr(s)} data-rank="${i + 1}" data-name="${esc(s.name)}" data-pay="${pay}"><td class="rank">${i + 1}</td><td><a href="${hasCombo(s, m.major) ? comboPath(s, m.major) : schoolPath(s)}">${esc(s.name)}</a></td><td class="st muted">${esc(
          s.state
        )}</td><td class="barcell" aria-hidden="true"><span class="bar" style="width:${Math.max(2, Math.round((pay / hi.pay) * 120))}px"></span></td><td class="n">${money(
          pay
        )}</td><td class="n">${annual != null ? money(annual) : '<span class="muted">n/a</span>'}</td></tr>`;
      })
      .join("");

    const hasConfRows = rows.some((r) => confOf.has(r.s.id));

    const description = `${m.major} salary by college: median pay four years after graduation at ${rows.length} schools, from ${money(lo.pay)} to ${money(
      hi.pay
    )}, with yearly net price. Federal College Scorecard data.`;


    const band = `<p class="crumbs"><a href="/majors/">Majors</a></p>
<h1>${esc(m.major)}: salary by college</h1>
<p class="lede">Median earnings four years after a bachelor's degree, at ${rows.length} colleges.</p>${
      officialName.get(m.major) !== m.major ? `\n<p class="meta">Federal field name: ${esc(officialName.get(m.major))}</p>` : ""
    }
${shareButton()}`;

    const body = `
${stats([
  [money(hi.pay), `Highest: ${hi.s.name}`, true],
  [money(med), "Middle college"],
  [money(lo.pay), `Lowest: ${lo.s.name}`],
  [num(rows.length), "Colleges with salary data"],
])}

<div class="summary"><p>Four years after graduating, ${esc(m.major)} graduates at the middle college in the federal data earned ${money(med)} a year. The gap between the
highest-paying college, <a href="${schoolPath(hi.s)}">${esc(hi.s.name)}</a> (${money(hi.pay)}), and the lowest, <a href="${schoolPath(lo.s)}">${esc(
      lo.s.name
    )}</a> (${money(lo.pay)}), is ${money(hi.pay - lo.pay)}. Where you study changes what the same degree pays, and so does what you pay to get it.</p></div>

<h2>Every college, ranked by salary</h2>
<p class="note">Yearly cost is the average net price after grants and scholarships. Pick your income in the calculator for a closer estimate.</p>
${hasConfRows ? `${conferenceFilter(conferences)}\n${filterStatus("college")}` : ""}
${sortControl("pay")}
<div class="table"><table>
<thead><tr><th><span class="sr-only">Salary rank</span></th><th>College</th><th class="st">State</th><th class="barcell"></th><th class="n">Salary, year 4</th><th class="n">Yearly cost</th></tr></thead>
<tbody data-sortable>${tableRows}</tbody>
</table></div>
${hasConfRows ? `${RERANK_SCRIPT}\n${LIST_FILTER_SCRIPT}` : ""}


${cta(`<strong>Compare ${esc(m.major)} at the schools you're considering.</strong> See the price for your family's income, side by side.`)}

<p class="note" style="margin-top:24px">${hasCheapest(m.major) ? `<a href="${cheapestPath(m.major)}">Cheapest colleges for ${esc(m.major)}</a> · ` : ""}<a href="/majors/">All ${majorList.length} majors</a></p>
`;

    const jsonLd = [
      breadcrumbLd([
        ["Majors", "/majors/"],
        [m.major, path],
      ]),
    ];
    pages.set(path, page({ path, title: `${m.major} Salary by College | Tuition Value`, description, band, body, jsonLd, generatedAt }));

    // ----- cheapest colleges for this major -----
    if (!hasCheapest(m.major)) continue;
    const cPath = cheapestPath(m.major);
    const cheapRows = priced
      .map(({ s, pay }, i) => {
        const net = s.tuition.netPriceAvg;
        return `<tr><td class="rank">${i + 1}</td><td><a href="${schoolPath(s)}">${esc(s.name)}</a></td><td class="st muted">${esc(s.state)}</td><td class="n">${money(
          net
        )}</td><td class="n">${money(pay)}</td><td class="n">${((net * 4) / pay).toFixed(1)}</td></tr>`;
      })
      .join("");
    const cheapMed = median(priced.map((r) => r.s.tuition.netPriceAvg));
    pages.set(
      cPath,
      page({
        path: cPath,
        title: `Cheapest Colleges for ${m.major} (Net Price and Salary) | Tuition Value`,
        description: `The ${priced.length} colleges with ${m.major} salary data, ranked from lowest to highest average net price, with what graduates earn. Federal College Scorecard and IPEDS data.`,
        generatedAt,
        band: `<p class="crumbs"><a href="/majors/">Majors</a> › <a href="${path}">${esc(m.major)}</a></p>
<h1>Cheapest colleges for ${esc(m.major)}</h1>
<p class="lede">${priced.length} colleges ranked by average net price per year, with the median salary of their ${esc(m.major)} graduates.</p>
${shareButton()}`,
        body: `
${stats([
  [money(cheapest.s.tuition.netPriceAvg), `Lowest: ${cheapest.s.name}`, true],
  [money(cheapMed), "Middle college, per year"],
  [money(med), "Middle salary, year 4"],
])}
<h2>Ranked by yearly net price</h2>
<p class="note">Net price is the average paid after grants and scholarships; colleges reporting $0 or less are left out. "Years of pay" is four years at that price divided by the major's median salary at that college: lower means the degree pays for itself faster.</p>
<div class="table compact"><table>
<thead><tr><th><span class="sr-only">Rank</span></th><th>College</th><th class="st">State</th><th class="n">Net price per year</th><th class="n">Salary, year 4</th><th class="n">Years of pay</th></tr></thead>
<tbody>${cheapRows}</tbody>
</table></div>
${cta(`<strong>Find your price.</strong> Net price depends on family income. Enter yours to compare these colleges for ${esc(m.major)}.`)}
<p class="note" style="margin-top:24px"><a href="${path}">${esc(m.major)} salary by college</a></p>
`,
        jsonLd: [
          breadcrumbLd([
            ["Majors", "/majors/"],
            [m.major, path],
            [`Cheapest colleges for ${m.major}`, cPath],
          ]),
        ],
      })
    );
  }

  // ----- index pages -----
  pages.set(
    "/colleges/",
    page({
      path: "/colleges/",
      title: "Colleges: Cost and Salary by Major | Tuition Value",
      description: `Cost and median salary by major for U.S. colleges, from federal College Scorecard and IPEDS data. Browse by state.`,
      generatedAt,
      band: `<h1>Colleges</h1>
<p class="lede">Every college with federal salary data, by state. Each page shows the price and the median salary for every major.</p>`,
      body: `
${searchBox({ label: "Search colleges", placeholder: "Search by college, abbreviation, city or state" })}
${conferenceFilter(conferences)}
${filterStatus("college")}
<p class="note">Can't find the school you're looking for? We're still adding colleges. If you need something specific, email us at <a href="mailto:tuitionvalue@gmail.com">tuitionvalue@gmail.com</a>.</p>
${stateMap(
  states.map((st) => {
    const list = byState.get(st);
    const nets = list.map((s) => info.get(s.id).net).filter((n) => n != null);
    const pays = list.map((s) => info.get(s.id).pay).filter((n) => n != null);
    return {
      code: st,
      name: stateName(st),
      path: statePath(st),
      colleges: list.length,
      net: nets.length ? Math.round(median(nets)) : null,
      pay: pays.length ? Math.round(median(pays)) : null,
    };
  })
)}
<nav class="jump" aria-label="Jump to a state" data-hide-on-search>${states.map((st) => `<a href="#${st.toLowerCase()}">${esc(st)}</a>`).join("")}</nav>
${states
  .map(
    (st) => `<section class="state" data-group><h2 id="${st.toLowerCase()}">${esc(stateName(st))}<span class="count" data-hide-on-search>${byState.get(st).length}</span></h2>
<ul class="links">${byState
      .get(st)
      .map((s) => `<li data-item${confAttr(s)} data-q="${esc(`${s.name} ${s.city} ${stateName(st)} ${st} ${(ALIASES_BY_ID.get(String(s.id)) ?? []).join(" ")}`)}"><a href="${schoolPath(s)}">${esc(s.name)}</a> <span class="muted">${esc(s.city)}</span></li>`)
      .join("")}</ul><p class="note state-more" data-hide-on-search><a href="${statePath(st)}">Compare all ${byState.get(st).length} colleges in ${esc(stateName(st))}</a></p></section>`
  )
  .join("\n")}
${LIST_FILTER_SCRIPT}
`,
    })
  );

  const majorsAlpha = [...majorList].sort((a, b) => a.major.localeCompare(b.major));
  // Salary range bars on /majors/: 10th to 90th percentile of each college's
  // median salary for the major, on one shared scale.
  const majorRange = new Map(
    majorList.map((m) => {
      const pays = schoolsByMajor.get(m.major).map((r) => r.pay);
      return [m.major, { n: pays.length, p10: quantile(pays, 0.1), p90: quantile(pays, 0.9), mid: median(pays) }];
    })
  );
  const RNG_STEP = 25000;
  const rngLo = Math.floor(Math.min(...[...majorRange.values()].map((r) => r.p10)) / RNG_STEP) * RNG_STEP;
  const rngHi = Math.ceil(Math.max(...[...majorRange.values()].map((r) => r.p90)) / RNG_STEP) * RNG_STEP;
  const rngTicks = [];
  for (let t = rngLo; t <= rngHi; t += RNG_STEP) rngTicks.push(t);
  const rngGrid = `${((RNG_STEP / (rngHi - rngLo)) * 100).toFixed(4)}%`;
  const rngAxis = `<span class="rng-axis" aria-hidden="true">${rngTicks
    .map((t, i) => (i % 2 === 0 || rngTicks.length <= 5 ? `<span style="left:${(((t - rngLo) / (rngHi - rngLo)) * 100).toFixed(2)}%">${kDollars(t)}</span>` : ""))
    .join("")}</span>`;
  pages.set(
    "/majors/",
    page({
      path: "/majors/",
      title: "Majors: Salary by College | Tuition Value",
      description: `Median salary four years after graduation for ${majorList.length} majors, ranked college by college. Federal College Scorecard data.`,
      generatedAt,
      band: `<h1>Majors</h1>
<p class="lede">${majorList.length} majors offered at five or more colleges. Each page ranks every college by what its graduates earn four years out.</p>`,
      body: `
${searchBox({ label: "Search majors", placeholder: "Search majors" })}
${filterStatus("major")}
${sortControl("name")}
<p class="rng-key" aria-hidden="true"><span class="rng-swatch"><span class="rng-bar" style="left:0;width:100%"></span><span class="rng-dot" style="left:50%"></span></span>Bar: what graduates earn across most colleges offering the major (10th to 90th percentile). Dot: the middle college.</p>
<div class="table" data-group><table class="majors-rng" style="--grid:${rngGrid}">
<thead><tr><th>Major</th><th class="n st">Colleges</th><th class="rngcell"><span class="sr-only">Salary range across colleges</span>${rngAxis}</th><th class="n">Middle salary, year 4</th></tr></thead>
<tbody data-sortable>${majorsAlpha
        .map((m) => {
          const r = majorRange.get(m.major);
          const at = (v) => (((v - rngLo) / (rngHi - rngLo)) * 100).toFixed(2);
          const tip = `${m.major}: ${kDollars(r.p10)} to ${kDollars(r.p90)} across most colleges; middle ${money(r.mid)}`;
          return `<tr data-item data-q="${esc(m.major)}" data-name="${esc(m.major)}" data-pay="${r.mid ?? ""}"><td><a href="${majorPath(m.major)}">${esc(m.major)}</a></td><td class="n st">${num(r.n)}</td><td class="rngcell"><span class="rng" title="${esc(tip)}" aria-hidden="true"><span class="rng-bar" style="left:${at(r.p10)}%;width:${(at(r.p90) - at(r.p10)).toFixed(2)}%"></span><span class="rng-dot" style="left:${at(r.mid)}%"></span></span><span class="sr-only">Most colleges: ${kDollars(r.p10)} to ${kDollars(r.p90)}.</span></td><td class="n">${money(r.mid)}</td></tr>`;
        })
        .join("")}</tbody>
</table></div>
${LIST_FILTER_SCRIPT}
`,
    })
  );

  // ----- one page per state -----
  const valueRow = (s, i, { showState = false } = {}) => {
    const v = info.get(s.id);
    return `<tr><td class="rank">${i + 1}</td><td><a href="${schoolPath(s)}">${esc(s.name)}</a></td>${
      showState ? `<td class="st muted">${esc(s.state)}</td>` : ""
    }<td class="n">${money(v.net)}</td><td class="n">${money(v.pay)}</td><td class="n">${v.years.toFixed(1)}</td></tr>`;
  };
  const valueHead = (showState) =>
    `<thead><tr><th><span class="sr-only">Rank</span></th><th>College</th>${
      showState ? '<th class="st">State</th>' : ""
    }<th class="n">Net price per year</th><th class="n">Typical salary, year 4</th><th class="n">Years of pay</th></tr></thead>`;
  const VALUE_NOTE = `"Years of pay" is four years at the average net price divided by the typical salary (the middle of the college's majors, four years after graduation). Lower means the degree pays for itself faster. Colleges need salary data for at least ${MIN_PROGRAMS_FOR_VALUE} majors and a net price above $0 to be ranked.`;
  const byValue = (list) => list.filter((s) => info.get(s.id).years != null).sort((a, b) => info.get(a.id).years - info.get(b.id).years);

  for (const st of states) {
    const list = byState.get(st);
    const name = stateName(st);
    const path = statePath(st);
    const nets = list.map((s) => info.get(s.id).net).filter((n) => n != null);
    const pays = list.map((s) => info.get(s.id).pay).filter((n) => n != null);
    const ranked = byValue(list);
    const noun = list.length === 1 ? "college" : "colleges";

    const allRows = list
      .map((s) => {
        const v = info.get(s.id);
        return `<tr data-name="${esc(s.name)}" data-pay="${v.pay ?? ""}"><td><a href="${schoolPath(s)}">${esc(s.name)}</a></td><td class="st muted">${esc(
          s.city
        )}</td><td class="st muted">${esc(s.control === "Public" ? "Public" : "Private")}</td><td class="n">${
          v.net != null ? money(v.net) : '<span class="muted">n/a</span>'
        }</td><td class="n">${v.pay != null ? money(v.pay) : '<span class="muted">n/a</span>'}</td></tr>`;
      })
      .join("");


    pages.set(
      path,
      page({
        path,
        title: `Colleges in ${name}: Cost, Salary and Best Value | Tuition Value`,
        description: `${list.length} ${name} ${noun} compared: average net price, typical graduate salary, and which pay for themselves fastest. Federal College Scorecard and IPEDS data.`,
        generatedAt,
        band: `<p class="crumbs"><a href="/colleges/">Colleges</a> › <a href="/states/">States</a></p>
<h1>Colleges in ${esc(name)}</h1>
<p class="lede">${list.length} ${noun} with federal salary data: what each costs after aid, and what its graduates earn four years out.</p>
${shareButton()}`,
        body: `
${stats([
  [num(list.length), `Colleges in ${name}`],
  ...(nets.length ? [[money(median(nets)), "Middle net price per year"]] : []),
  ...(pays.length ? [[money(median(pays)), "Middle typical salary, year 4", true]] : []),
])}
${
  ranked.length
    ? `<h2>Best value in ${esc(name)}</h2>
<p class="note">${VALUE_NOTE}</p>
<div class="table compact"><table>${valueHead(false)}<tbody>${ranked.slice(0, 10).map((s, i) => valueRow(s, i)).join("")}</tbody></table></div>`
    : ""
}
<h2>Every college in ${esc(name)}</h2>
<p class="note">Net price is the average paid after grants and scholarships. Typical salary is the middle of the college's majors, four years after graduation.</p>
${sortControl("name")}
<div class="table"><table>
<thead><tr><th>College</th><th class="st">City</th><th class="st">Type</th><th class="n">Net price per year</th><th class="n">Typical salary</th></tr></thead>
<tbody data-sortable>${allRows}</tbody>
</table></div>
${cta(`<strong>Compare ${esc(name)} colleges for your family.</strong> Add your income and residency to see your price, side by side.`)}
<h2>Other states</h2>
<ul class="links">${states
          .filter((o) => o !== st)
          .map((o) => `<li><a href="${statePath(o)}">${esc(stateName(o))}</a></li>`)
          .join("")}</ul>
`,
        jsonLd: [
          breadcrumbLd([
            ["Colleges", "/colleges/"],
            ["States", "/states/"],
            [name, path],
          ]),
        ].filter(Boolean),
      })
    );
  }

  // National cost figures for the top of /states/, which ranks for searches
  // like "average cost of college tuition": answer with the numbers first.
  const netOf = (list) => list.map((s) => info.get(s.id).net).filter((n) => n != null);
  const nationalNet = median(netOf(schools));
  const publicNet = median(netOf(schools.filter((s) => s.control === "Public")));
  const privateNet = median(netOf(schools.filter((s) => s.control === "Private nonprofit")));
  const publicSticker = median(
    schools.filter((s) => s.control === "Public").map((s) => s.tuition?.inStateSticker).filter((n) => n != null)
  );
  // Most common price year among colleges, e.g. "26-27" → "2026–27".
  const yearCounts = new Map();
  for (const s of schools) if (s.tuition?.priceYear) yearCounts.set(s.tuition.priceYear, (yearCounts.get(s.tuition.priceYear) ?? 0) + 1);
  const topYear = [...yearCounts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const priceYear = /^\d\d-\d\d$/.test(topYear ?? "") ? `20${topYear.slice(0, 2)}–${topYear.slice(3)}` : null;
  // Cheapest and priciest states by middle net price (5+ colleges with a price).
  const stateNets = states
    .map((st) => ({ st, nets: netOf(byState.get(st)) }))
    .filter((x) => x.nets.length >= 5)
    .map((x) => ({ st: x.st, net: median(x.nets) }))
    .sort((a, b) => a.net - b.net);
  const cheapest = stateNets[0];
  const priciest = stateNets[stateNets.length - 1];
  const stateLink = (x) => `<a href="${statePath(x.st)}">${esc(stateName(x.st))}</a> (${money(x.net)})`;

  pages.set(
    "/states/",
    page({
      path: "/states/",
      title: `Average Cost of College by State${priceYear ? ` (${priceYear})` : ""} | Tuition Value`,
      description: `The typical college costs ${money(nationalNet)} a year after grants: ${money(publicNet)} at public colleges, ${money(
        privateNet
      )} at private nonprofits. Compare average net price and graduate pay in every state.`,
      generatedAt,
      band: `<p class="crumbs"><a href="/colleges/">Colleges</a></p>
<h1>Average cost of college by state</h1>
<p class="lede">The typical college costs <strong>${money(nationalNet)} a year</strong> after grants and scholarships${
        priceYear ? ` <span class="nowrap">(${priceYear})</span>` : ""
      }. Pick a state to compare every college in it by price, graduate pay and value.</p>`,
      body: `
${stats([
  [money(nationalNet), "Typical net price per year, all colleges"],
  [money(publicNet), "Public colleges, net price"],
  [money(privateNet), "Private nonprofit colleges, net price"],
  ...(publicSticker != null ? [[money(publicSticker), "Public in-state sticker price"]] : []),
])}
<p class="note">Net price is what students pay on average after grants and scholarships; the sticker price is the published cost before aid. Figures are the middle (median) college in each group.${
  cheapest && priciest
    ? ` Among states and territories with at least five colleges, ${stateLink(cheapest)} has the lowest middle net price and ${stateLink(priciest)} the highest.`
    : ""
}</p>
<h2>Cost and salary in every state</h2>
<div class="table"><table>
<thead><tr><th>State</th><th class="n st">Colleges</th><th class="n">Middle net price</th><th class="n">Middle typical salary</th></tr></thead>
<tbody>${states
        .map((st) => {
          const list = byState.get(st);
          const nets = list.map((s) => info.get(s.id).net).filter((n) => n != null);
          const pays = list.map((s) => info.get(s.id).pay).filter((n) => n != null);
          return `<tr><td><a href="${statePath(st)}">${esc(stateName(st))}</a></td><td class="n st">${num(list.length)}</td><td class="n">${
            nets.length ? money(median(nets)) : '<span class="muted">n/a</span>'
          }</td><td class="n">${pays.length ? money(median(pays)) : '<span class="muted">n/a</span>'}</td></tr>`;
        })
        .join("")}</tbody>
</table></div>
`,
      jsonLd: [breadcrumbLd([["Colleges", "/colleges/"], ["States", "/states/"]])],
    })
  );

  // ----- one page per college + major -----
  // Matches searches like "rutgers computer science salary": this program's
  // pay against the same major statewide and nationally, plus the price.
  const ordinal = (n) => {
    const v = n % 100;
    return n + (v >= 11 && v <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");
  };
  // Years of pay for every priced program in each major, for "less than X% of programs".
  const majorYearsSorted = new Map();
  for (const [m, rows] of schoolsByMajor)
    majorYearsSorted.set(
      m,
      rows.filter((r) => r.s.tuition?.netPriceAvg > 0).map((r) => (r.s.tuition.netPriceAvg * 4) / r.pay)
    );
  for (const s of schools) {
    const t = s.tuition;
    const net = t?.netPriceAvg ?? null;
    const annual = typicalAnnualCost(t);
    const where = `${s.city}, ${stateName(s.state)}`;
    const own = s.programs.filter((p) => p.earnings4yr != null);
    for (const prog of own) {
      const major = prog.major;
      if (!hasCombo(s, major)) continue;
      const pay = prog.earnings4yr;
      const all = schoolsByMajor.get(major);
      const nat = nationalMedian.get(major);
      const rank = payRank.get(`${s.id}|${major}`);
      const inState = all.filter((r) => r.s.state === s.state);
      const stateMed = inState.length >= 3 ? median(inState.map((r) => r.pay)) : null;
      const stateRank = [...inState].sort((a, b) => b.pay - a.pay).findIndex((r) => r.s.id === s.id) + 1;
      const years = net > 0 ? (net * 4) / pay : null;
      const path = comboPath(s, major);
      const schoolLink = `<a href="${schoolPath(s)}">${esc(s.name)}</a>`;

      const figures = [[money(pay), "Median salary, year 4", true], [money(nat), `National median for ${major}`]];
      if (stateMed != null) figures.push([money(stateMed), `${stateName(s.state)} median`]);
      if (net != null) figures.push([money(net), "Average net price per year"]);
      else if (annual != null) figures.push([money(annual), "Sticker price per year"]);

      // Lead with what's actually notable about this program, so pages read
      // differently because their facts differ, not because of synonyms.
      const d = pctDiff(pay, nat);
      const share = rank / all.length; // 0 = top of the country
      const majorLinkHtml = `<a href="${majorPath(major)}">${esc(major)}</a>`;
      const rankText = `${ordinal(rank)} of ${num(all.length)} colleges with federal salary data for ${majorLinkHtml}`;
      let lead;
      if (stateRank === 1)
        lead = `No college in ${esc(stateName(s.state))} reports higher pay for ${esc(major)} graduates than ${schoolLink}: a median of ${money(pay)} a year four years after graduation, ${vsText(
          pay,
          nat
        )} the national median of ${money(nat)}. Nationally it ranks ${rankText}.`;
      else if (share <= 0.1)
        lead = `${schoolLink} is among the highest-paying colleges in the country for ${esc(major)}, ranking ${rankText}. Its graduates earned a median of ${money(
          pay
        )} four years out, against a national median of ${money(nat)}.`;
      else if (Math.abs(d) < 5)
        lead = `${esc(major)} graduates of ${schoolLink} earn close to the national norm for the major: a median of ${money(pay)} four years after graduation, against ${money(
          nat
        )} across all colleges. That ranks ${rankText}.`;
      else if (share >= 0.75)
        lead = `Pay for ${esc(major)} at ${schoolLink} is on the low end nationally. Graduates earned a median of ${money(pay)} four years out, ${vsText(pay, nat)} the ${money(
          nat
        )} national median, ranking ${rankText}.`;
      else
        lead = `Four years after graduation, ${esc(major)} graduates of ${schoolLink} earned a median of ${money(pay)}, ${vsText(pay, nat)} the national median of ${money(
          nat
        )}. That ranks ${rankText}.`;
      const summary = [lead];

      // In-state context: pay rank, plus where its price sits among in-state options.
      const pricedInState = inState.filter((r) => r.s.tuition?.netPriceAvg > 0).sort((a, b) => a.s.tuition.netPriceAvg - b.s.tuition.netPriceAvg);
      const priceRank = pricedInState.findIndex((r) => r.s.id === s.id) + 1;
      if (stateMed != null && stateRank !== 1) {
        const priceBit =
          net != null && pricedInState.length >= 5
            ? priceRank <= Math.ceil(pricedInState.length / 4)
              ? ` It's also one of the cheaper options: ${ordinal(priceRank)}-lowest net price of the ${pricedInState.length} with price data.`
              : priceRank > pricedInState.length - Math.ceil(pricedInState.length / 4)
                ? ` It's among the pricier options, with the ${ordinal(pricedInState.length - priceRank + 1)}-highest net price of the ${pricedInState.length} with price data.`
                : ""
            : "";
        summary.push(
          `Among the ${inState.length} ${esc(stateName(s.state))} colleges reporting salaries for the major, it ranks ${ordinal(stateRank)} for pay (state median ${money(stateMed)}).${priceBit}`
        );
      }

      // Cost, framed against other programs in the same major.
      const majorYears = majorYearsSorted.get(major);
      if (net != null && years != null) {
        const below = majorYears ? majorYears.filter((y) => y > years).length / majorYears.length : null;
        summary.push(
          `The average net price is ${money(net)} a year after grants, about ${money(net * 4)} over four years. That equals ${years.toFixed(1)} years of a graduate's median pay${
            below != null && majorYears.length >= 20
              ? below >= 0.5
                ? `, a better cost-to-pay ratio than ${Math.round(below * 100)}% of ${esc(major)} programs nationally`
                : `, a higher cost relative to pay than ${Math.round((1 - below) * 100)}% of ${esc(major)} programs nationally`
              : ""
          }.`
        );
      }

      const otherMajors = own
        .filter((p) => p.major !== major && hasCombo(s, p.major))
        .sort((a, b) => b.earnings4yr - a.earnings4yr);
      const peers = inState
        .filter((r) => r.s.id !== s.id)
        .sort((a, b) => b.pay - a.pay)
        .slice(0, 10);

      const compareRows = [
        [`${esc(s.name)}`, pay],
        stateMed != null && [`Median, ${esc(stateName(s.state))}`, stateMed],
        [`Median, all U.S. colleges`, nat],
        rank > 1 && [`Highest: ${esc(all.reduce((a, b) => (b.pay > a.pay ? b : a)).s.name)}`, Math.max(...all.map((r) => r.pay))],
      ].filter(Boolean);
      const maxBar = Math.max(...compareRows.map((r) => r[1]));


      const band = `<p class="crumbs"><a href="/colleges/">Colleges</a> › <a href="${statePath(s.state)}">${esc(stateName(s.state))}</a> › ${schoolLink}</p>
<h1>${esc(major)} at ${esc(s.name)}</h1>
<p class="meta">${esc(where)} · ${esc(s.control)} · salary and cost</p>
${shareButton()}`;

      const body = `
${stats(figures)}
<div class="summary">${summary.map((x) => `<p>${x}</p>`).join("\n")}</div>

<h2>How it compares</h2>
<p class="note">Median annual earnings four years after graduation, ${esc(major)}.</p>
<div class="table"><table>
<thead><tr><th>College</th><th class="barcell"></th><th class="n">Salary, year 4</th></tr></thead>
<tbody>${compareRows
        .map(
          ([label, v]) =>
            `<tr><td>${label}</td><td class="barcell" aria-hidden="true"><span class="bar" style="width:${Math.max(2, Math.round((v / maxBar) * 120))}px"></span></td><td class="n">${money(v)}</td></tr>`
        )
        .join("")}</tbody>
</table></div>


${cta(`<strong>See what ${esc(s.name)} would cost you.</strong> Add your residency and family income, then compare it with other schools.`, `/?t=${encodeURIComponent(s.id)}#calculator`)}

${
  peers.length
    ? `<h2>${esc(major)} at other ${esc(stateName(s.state))} colleges</h2>
<ul class="links">${peers.map((r) => `<li><a href="${hasCombo(r.s, major) ? comboPath(r.s, major) : schoolPath(r.s)}">${esc(r.s.name)}</a>&nbsp;·&nbsp;${money(r.pay)}</li>`).join("")}</ul>`
    : ""
}
${
  otherMajors.length
    ? `<h2>Other majors at ${esc(s.name)}</h2>
<ul class="links">${otherMajors.map((p) => `<li><a href="${comboPath(s, p.major)}">${esc(p.major)}</a>&nbsp;·&nbsp;${money(p.earnings4yr)}</li>`).join("")}</ul>`
    : ""
}
<p class="note" style="margin-top:24px"><a href="${schoolPath(s)}">All of ${esc(s.name)}</a> · <a href="${majorPath(major)}">${esc(major)} at every college</a></p>
`;

      const description = `${s.name} ${major} salary: ${money(pay)} median four years after graduation, ${vsText(pay, nat)} the ${money(nat)} national median${
        net != null ? `. Average net price ${money(net)}/yr` : ""
      }.`;

      pages.set(
        path,
        page({
          path,
          title: `${schoolTitle(s)} ${major} Salary and Cost | Tuition Value`,
          description,
          band,
          body,
          generatedAt,
          jsonLd: [
            breadcrumbLd([
              ["Colleges", "/colleges/"],
              [stateName(s.state), statePath(s.state)],
              [s.name, schoolPath(s)],
              [major, path],
            ]),
          ].filter(Boolean),
        })
      );
    }
  }

  return pages;
}

// Sitemap covering the hand-written pages plus every generated one.
export function renderSitemap(generatedPaths, { lastmod }) {
  const fixed = [
    ["/", "weekly", "1.0"],
    ["/calculator/", "weekly", "0.9"],
    ["/colleges/", "monthly", "0.8"],
    ["/majors/", "monthly", "0.8"],
    ["/methodology.html", "monthly", "0.6"],
    ["/terms.html", "yearly", "0.2"],
    ["/privacy.html", "yearly", "0.2"],
  ];
  const fixedSet = new Set(fixed.map((f) => f[0]));
  const rest = [...generatedPaths].filter((p) => !fixedSet.has(p)).sort().map((p) => [p, "monthly", "0.7"]);
  // lastmod: the data date for data pages;
  // none for hand-written pages, whose dates aren't tracked here.
  const handWritten = new Set(["/methodology.html", "/terms.html", "/privacy.html"]);
  const dateFor = (p) => (handWritten.has(p) ? null : lastmod);
  const urls = [...fixed, ...rest]
    .map(([p, freq, pri]) => {
      const d = dateFor(p);
      return `  <url><loc>${SITE}${p}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}<changefreq>${freq}</changefreq><priority>${pri}</priority></url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
