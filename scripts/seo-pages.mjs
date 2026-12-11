// Builds one static HTML page per college and per major from salaries.json,
// plus index pages and a sitemap. These exist so search engines (and people
// searching things like "rutgers computer science salary") land on a real
// page with the numbers on it, instead of an empty calculator.
//
// Pure functions: renderSite(data, images) returns a Map of "path" -> HTML.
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
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/site.css">`;

export const ANALYTICS = `<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>
<script defer src="/_vercel/insights/script.js"></script>`;

// Main sections, in nav order. The section the page belongs to is marked
// aria-current="page" (shown bold): college, college + major and state
// pages count as Colleges.
const NAV = [
  ["Colleges", "/colleges/", /^\/(colleges|states)\//],
  ["Majors", "/majors/", /^\/majors\//],
  ["Guides", "/guides/", /^\/guides\//],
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
<div><p>Explore</p><ul><li><a href="/calculator/">Cost calculator</a></li><li><a href="/colleges/">Colleges</a></li><li><a href="/majors/">Majors</a></li><li><a href="/states/">Colleges by state</a></li><li><a href="/guides/">College ROI guides</a></li></ul></div>
<div><p>About the data</p><ul><li><a href="/methodology.html">Methodology</a></li><li><a href="/terms.html">Terms &amp; data disclaimer</a></li><li><a href="/privacy.html">Privacy</a></li></ul></div>
<div><p>Contact</p><ul><li><a href="mailto:tuitionvalue@gmail.com">tuitionvalue@gmail.com</a></li><li><a href="https://www.tiktok.com/@tuitionvalue" target="_blank" rel="noopener noreferrer">TikTok @tuitionvalue</a></li></ul></div>
</div>
</div>
<p class="fine">Data: U.S. Dept. of Education College Scorecard (earnings) and IPEDS (prices).${built} Not affiliated with the Dept. of Education or any school listed. Informational only, not financial or career advice. Individual pay varies a lot.</p>
</div>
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

// Visible questions and answers, plus the matching FAQPage structured data.
// Answers are plain text built from the same numbers shown on the page.
function faq(items) {
  const list = items.filter(Boolean);
  if (!list.length) return { html: "", ld: null };
  return {
    html: `<h2>Common questions</h2>
<div class="faq">${list.map(([q, a]) => `<div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join("")}</div>`,
    ld: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: list.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  };
}

const stats = (items) =>
  `<dl class="stats">${items
    .map(([value, label, good]) => `<div class="stat"><dt>${esc(label)}</dt><dd${good ? ' class="good"' : ""}>${value}</dd></div>`)
    .join("")}</dl>`;

const cta = (text, href = "/#calculator") => `<div class="cta"><p>${text}</p><a class="btn" href="${href}">Open the calculator</a></div>`;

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

  return `<section class="map" data-hide-on-search aria-label="Map of colleges by state">
<div class="map-controls">
<div class="seg" role="group" aria-label="Color the map by">${Object.entries(MAP_METRICS)
    .map(([key, [short]]) => `<button type="button" data-metric="${key}" aria-pressed="${key === "net"}">${short}</button>`)
    .join("")}</div>
${Object.entries(MAP_METRICS)
  .map(([key, [, , note]]) => `<p class="map-note" data-note="${key}"${key === "net" ? "" : " hidden"}>${note}</p>`)
  .join("")}
</div>
<figure class="map-fig">
<svg viewBox="${MAP_VIEWBOX}" role="group" aria-label="U.S. states. Select a state to see its colleges.">
<g class="map-states" stroke="#ffffff" stroke-width="1" stroke-linejoin="round">${shapes}${dc}${territories}</g>
<path d="${INSET_LINES}" fill="none" stroke="#cfcabe" stroke-width="1.5" aria-hidden="true"/>
<path class="map-hl" d="" fill="none" stroke="#17201b" stroke-width="2" stroke-linejoin="round" pointer-events="none" aria-hidden="true"/>
</svg>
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
})();
</script>`;
}

// ---------- the site ----------

// Search box for the list pages. Filters items marked [data-q] as you type:
// every word typed must appear in the item's name (or city/state). Sections
// ([data-group]) with no matches hide; ?q= in the URL pre-fills the box.
function searchBox({ label, placeholder, noun }) {
  return `<div class="search" role="search">
<label class="sr-only" for="list-search">${esc(label)}</label>
<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
<input id="list-search" type="search" placeholder="${esc(placeholder)}" autocomplete="off" spellcheck="false">
</div>
<p class="search-status" id="search-status" aria-live="polite"></p>
<script>
document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("list-search");
  const status = document.getElementById("search-status");
  const items = [...document.querySelectorAll("[data-q]")];
  const groups = [...document.querySelectorAll("[data-group]")];
  const hideWhileSearching = [...document.querySelectorAll("[data-hide-on-search]")];
  const norm = (t) => t.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const keys = items.map((el) => norm(el.dataset.q));
  function run() {
    const words = norm(input.value).split(" ").filter(Boolean);
    let shown = 0;
    items.forEach((el, i) => {
      const hit = words.every((w) => keys[i].includes(w));
      el.hidden = !hit;
      if (hit) shown++;
    });
    groups.forEach((g) => { g.hidden = !g.querySelector("[data-q]:not([hidden])"); });
    hideWhileSearching.forEach((el) => { el.hidden = words.length > 0; });
    status.textContent = !words.length ? "" : shown ? shown.toLocaleString("en-US") + " ${noun}" + (shown === 1 ? "" : "s") + " found" : "No ${noun}s match \\u201c" + input.value.trim() + "\\u201d.";
    const url = new URL(location.href);
    if (words.length) url.searchParams.set("q", input.value.trim()); else url.searchParams.delete("q");
    history.replaceState(null, "", url);
  }
  input.addEventListener("input", run);
  const q = new URLSearchParams(location.search).get("q");
  if (q) { input.value = q; run(); }
});
</script>`;
}

export function renderSite(rawData, images = {}) {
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
  const yrs = (y) => `${y.toFixed(1)} yrs`;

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
    if (medianPay != null) figures.push([money(medianPay), "Typical major's median salary, year 4", true]);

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
      summary.push(
        `Families on financial aid paid an average of ${money(t.netPriceAvg)} a year after grants and scholarships${
          t.inStateSticker != null ? `, compared with a sticker price of ${money(t.inStateSticker)}${isPublic ? " in-state" : ""}` : ""
        }.`
      );
    else if (!t) summary.push(`Price data for ${esc(s.name)} isn't available in the federal files, so only salaries are shown.`);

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
    const description = `${s.name} (${s.city}, ${s.state}) cost and salary by major: ${descBits.join(", ")}. Federal College Scorecard and IPEDS data.`;

    const lowIncome = t?.netPriceByIncome?.["0-30k"];
    const collegeFaq = faq([
      t?.netPriceAvg != null && [
        `How much does ${s.name} cost per year?`,
        `Families on financial aid paid an average net price of ${money(t.netPriceAvg)} a year after grants and scholarships (${priceYear}, estimated)${
          t.inStateSticker != null ? `. The sticker price is ${money(t.inStateSticker)}${isPublic ? " for in-state students" : ""}` : ""
        }. Four years at the average net price is about ${money(t.netPriceAvg * 4)}.`,
      ],
      lowIncome != null && [
        `How much does ${s.name} cost for a family earning under $30,000?`,
        `Families earning $0 to $30,000 paid an average of ${money(lowIncome)} a year after grants and scholarships${isPublic ? " (in-state)" : ""}.`,
      ],
      programs.length > 1 && [
        `What is the highest-paying major at ${s.name}?`,
        `${top.major}, at a median of ${money(top.earnings4yr)} a year four years after graduation. The lowest-paid major with data is ${low.major} at ${money(low.earnings4yr)}.`,
      ],
      medianPay != null && [
        `How much do ${s.name} graduates earn?`,
        `Across the ${programs.length} ${programs.length === 1 ? "major" : "majors"} with federal salary data, the middle major's graduates earned ${money(
          medianPay
        )} a year four years after graduating. Pay varies a lot by major and by person.`,
      ],
    ]);

    const band = `<div class="hero-grid${img ? " has-photo" : ""}">
<div>
<p class="crumbs"><a href="/colleges/">Colleges</a> › <a href="${statePath(s.state)}">${esc(stateName(s.state))}</a></p>
<h1>${esc(s.name)}</h1>
<p class="meta">${esc(where)} · ${esc(s.control)}${s.size ? ` · ${num(s.size)} undergraduates` : ""}</p>
${shareButton()}
</div>
${img ? photo(s, img) : ""}
</div>`;

    const body = `
${figures.length ? stats(figures) : ""}
<div class="summary">${summary.map((p) => `<p>${p}</p>`).join("\n")}</div>

${
  programs.length
    ? `<h2>Salary by major</h2>
<p class="note">Median annual earnings four years after graduation. "Vs. national" compares each program with the median for that major across all colleges.</p>
<div class="table"><table>
<thead><tr><th>Major</th><th class="barcell"></th><th class="n">Salary, year 4</th><th class="n">Vs. national</th></tr></thead>
<tbody>${majorRows}</tbody>
</table></div>`
    : ""
}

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

${collegeFaq.html}

${cta(`<strong>See what ${esc(s.name)} would cost you.</strong> Add your residency and family income, then compare it with up to four other schools.`, `/?t=${encodeURIComponent(s.id)}#calculator`)}

${
  nearby.length
    ? `<h2>Other colleges in ${esc(stateName(s.state))}</h2>
<ul class="links">${nearby.map((o) => `<li><a href="${schoolPath(o)}">${esc(o.name)}</a></li>`).join("")}</ul>
<p class="note"><a href="${statePath(s.state)}">Compare all ${byState.get(s.state).length} colleges in ${esc(stateName(s.state))}</a> · <a href="/guides/how-to-calculate-college-roi/">How to calculate college ROI</a></p>`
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
      collegeFaq.ld,
    ].filter(Boolean);

    pages.set(path, page({ path, title: `${schoolTitle(s)}: Cost and Salary by Major | Tuition Value`, description, band, body, jsonLd, generatedAt, image: img }));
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
        return `<tr data-name="${esc(s.name)}" data-pay="${pay}"><td class="rank">${i + 1}</td><td><a href="${hasCombo(s, m.major) ? comboPath(s, m.major) : schoolPath(s)}">${esc(s.name)}</a></td><td class="st muted">${esc(
          s.state
        )}</td><td class="barcell" aria-hidden="true"><span class="bar" style="width:${Math.max(2, Math.round((pay / hi.pay) * 120))}px"></span></td><td class="n">${money(
          pay
        )}</td><td class="n">${annual != null ? money(annual) : '<span class="muted">n/a</span>'}</td></tr>`;
      })
      .join("");

    const description = `${m.major} salary by college: median pay four years after graduation at ${rows.length} schools, from ${money(lo.pay)} to ${money(
      hi.pay
    )}, with yearly net price. Federal College Scorecard data.`;

    const majorFaq = faq([
      [
        `How much do ${m.major} graduates earn?`,
        `Four years after graduating, ${m.major} graduates at the middle college in the federal data earned ${money(med)} a year. Across ${rows.length} colleges, median pay ranged from ${money(
          lo.pay
        )} to ${money(hi.pay)}.`,
      ],
      [`Which college pays the most for ${m.major}?`, `${hi.s.name}, where ${m.major} graduates earned a median of ${money(hi.pay)} a year four years after graduation.`],
      cheapest && [
        `What is the cheapest college for ${m.major}?`,
        `Of the ${priced.length} colleges with both price and salary data, ${cheapest.s.name} has the lowest average net price: ${money(
          cheapest.s.tuition.netPriceAvg
        )} a year after grants and scholarships. Its ${m.major} graduates earned a median of ${money(cheapest.pay)}.`,
      ],
    ]);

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
${sortControl("pay")}
<div class="table"><table>
<thead><tr><th><span class="sr-only">Salary rank</span></th><th>College</th><th class="st">State</th><th class="barcell"></th><th class="n">Salary, year 4</th><th class="n">Yearly cost</th></tr></thead>
<tbody data-sortable>${tableRows}</tbody>
</table></div>

${majorFaq.html}

${cta(`<strong>Compare ${esc(m.major)} at the schools you're considering.</strong> See the price for your family's income, side by side.`)}

<p class="note" style="margin-top:24px">${hasCheapest(m.major) ? `<a href="${cheapestPath(m.major)}">Cheapest colleges for ${esc(m.major)}</a> · ` : ""}<a href="/majors/">All ${majorList.length} majors</a> · <a href="/guides/college-roi-by-major/">College ROI by major</a></p>
`;

    const jsonLd = [
      breadcrumbLd([
        ["Majors", "/majors/"],
        [m.major, path],
      ]),
      majorFaq.ld,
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
    const cheapFaq = faq([
      [
        `What is the cheapest college for ${m.major}?`,
        `${cheapest.s.name}, with an average net price of ${money(cheapest.s.tuition.netPriceAvg)} a year after grants and scholarships. Its ${m.major} graduates earned a median of ${money(
          cheapest.pay
        )} four years after graduation.`,
      ],
      [
        `How much does a ${m.major} degree cost?`,
        `At the middle of the ${priced.length} colleges with price data, the average net price is ${money(cheapMed)} a year, or about ${money(
          cheapMed * 4
        )} for four years. Your price depends on your family's income and, at public colleges, your state.`,
      ],
    ]);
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
${cheapFaq.html}
${cta(`<strong>Find your price.</strong> Net price depends on family income. Enter yours to compare these colleges for ${esc(m.major)}.`)}
<p class="note" style="margin-top:24px"><a href="${path}">${esc(m.major)} salary by college</a></p>
`,
        jsonLd: [
          breadcrumbLd([
            ["Majors", "/majors/"],
            [m.major, path],
            [`Cheapest colleges for ${m.major}`, cPath],
          ]),
          cheapFaq.ld,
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
      band: `<p class="eyebrow">Browse</p>
<h1>Colleges</h1>
<p class="lede">Every college with federal salary data, by state. Each page shows the price and the median salary for every major.</p>`,
      body: `
${searchBox({ label: "Search colleges", placeholder: "Search by college, abbreviation, city or state", noun: "college" })}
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
      .map((s) => `<li data-q="${esc(`${s.name} ${s.city} ${stateName(st)} ${st} ${(ALIASES_BY_ID.get(String(s.id)) ?? []).join(" ")}`)}"><a href="${schoolPath(s)}">${esc(s.name)}</a> <span class="muted">${esc(s.city)}</span></li>`)
      .join("")}</ul><p class="note state-more" data-hide-on-search><a href="${statePath(st)}">Compare all ${byState.get(st).length} colleges in ${esc(stateName(st))}</a></p></section>`
  )
  .join("\n")}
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
      band: `<p class="eyebrow">Browse</p>
<h1>Majors</h1>
<p class="lede">${majorList.length} majors offered at five or more colleges. Each page ranks every college by what its graduates earn four years out.</p>`,
      body: `
${searchBox({ label: "Search majors", placeholder: "Search majors", noun: "major" })}
${sortControl("name")}
<p class="rng-key" aria-hidden="true"><span class="rng-swatch"><span class="rng-bar" style="left:0;width:100%"></span><span class="rng-dot" style="left:50%"></span></span>Bar: what graduates earn across most colleges offering the major (10th to 90th percentile). Dot: the middle college.</p>
<div class="table" data-group><table class="majors-rng" style="--grid:${rngGrid}">
<thead><tr><th>Major</th><th class="n st">Colleges</th><th class="rngcell"><span class="sr-only">Salary range across colleges</span>${rngAxis}</th><th class="n">Middle salary, year 4</th></tr></thead>
<tbody data-sortable>${majorsAlpha
        .map((m) => {
          const r = majorRange.get(m.major);
          const at = (v) => (((v - rngLo) / (rngHi - rngLo)) * 100).toFixed(2);
          const tip = `${m.major}: ${kDollars(r.p10)} to ${kDollars(r.p90)} across most colleges; middle ${money(r.mid)}`;
          return `<tr data-q="${esc(m.major)}" data-name="${esc(m.major)}" data-pay="${r.mid ?? ""}"><td><a href="${majorPath(m.major)}">${esc(m.major)}</a></td><td class="n st">${num(r.n)}</td><td class="rngcell"><span class="rng" title="${esc(tip)}" aria-hidden="true"><span class="rng-bar" style="left:${at(r.p10)}%;width:${(at(r.p90) - at(r.p10)).toFixed(2)}%"></span><span class="rng-dot" style="left:${at(r.mid)}%"></span></span><span class="sr-only">Most colleges: ${kDollars(r.p10)} to ${kDollars(r.p90)}.</span></td><td class="n">${money(r.mid)}</td></tr>`;
        })
        .join("")}</tbody>
</table></div>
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
    const cheapestHere = list.filter((s) => info.get(s.id).net > 0).sort((a, b) => info.get(a.id).net - info.get(b.id).net)[0];
    const bestPaid = list.filter((s) => info.get(s.id).pay != null).sort((a, b) => info.get(b.id).pay - info.get(a.id).pay)[0];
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

    const stateFaq = faq([
      cheapestHere && [
        `What is the cheapest college in ${name}?`,
        `${cheapestHere.name} has the lowest average net price of the ${name} colleges in the federal data: ${money(info.get(cheapestHere.id).net)} a year after grants and scholarships.`,
      ],
      ranked[0] && [
        `Which college in ${name} pays for itself fastest?`,
        `${ranked[0].name}. Four years at its average net price equals about ${yrs(info.get(ranked[0].id).years).replace(" yrs", "")} years of its typical graduate's salary (${money(
          info.get(ranked[0].id).pay
        )} four years after graduation).`,
      ],
      bestPaid && [
        `Which college in ${name} has the highest-paid graduates?`,
        `${bestPaid.name}, where the typical major's graduates earned ${money(info.get(bestPaid.id).pay)} a year four years after graduation.`,
      ],
    ]);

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
${stateFaq.html}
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
          stateFaq.ld,
        ].filter(Boolean),
      })
    );
  }

  pages.set(
    "/states/",
    page({
      path: "/states/",
      title: "Colleges by State: Cost and Salary | Tuition Value",
      description: `Compare colleges in every state by average net price and graduate salary. Federal College Scorecard and IPEDS data.`,
      generatedAt,
      band: `<p class="crumbs"><a href="/colleges/">Colleges</a></p>
<h1>Colleges by state</h1>
<p class="lede">Pick a state to compare every college in it by price, graduate pay and value.</p>`,
      body: `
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

      // Only colleges that actually cost less than this one.
      const cheapestInState = net != null ? pricedInState.filter((r) => r.s.tuition.netPriceAvg < net).slice(0, 3) : [];
      const topHere = own.filter((p) => p.major !== major).sort((a, b) => b.earnings4yr - a.earnings4yr)[0];
      const majorRankHere = [...own].sort((a, b) => b.earnings4yr - a.earnings4yr).findIndex((p) => p.major === major) + 1;
      const bestInState = inState.reduce((a, b) => (b.pay > a.pay ? b : a));
      const comboFaq = faq([
        years != null && [
          `Is ${major} at ${s.name} worth the cost?`,
          `By one simple measure, four years at the average net price (${money(net * 4)}) equals ${years.toFixed(
            1
          )} years of a graduate's median salary. Whether that's worth it depends on what you'd pay with your family's income, how much you borrow, and your alternatives; these figures describe past graduates, not a prediction for any one student.`,
        ],
        cheapestInState.length >= 1 && [
          `What are cheaper colleges for ${major} in ${stateName(s.state)}?`,
          `By average net price, the lowest-cost ${stateName(s.state)} options for ${major} are ${cheapestInState
            .map((r) => `${r.s.name} (${money(r.s.tuition.netPriceAvg)} a year; graduates earn ${money(r.pay)})`)
            .join(", ")}.`,
        ],
        stateRank !== 1 && [
          `Where does ${major} pay the most in ${stateName(s.state)}?`,
          `${bestInState.s.name}, where graduates earned a median of ${money(bestInState.pay)} four years after graduation.`,
        ],
        topHere && [
          `Which major pays the most at ${s.name}?`,
          majorRankHere === 1
            ? `${major} does. The next highest-paid major with federal data is ${topHere.major}, at ${money(topHere.earnings4yr)}.`
            : `${topHere.major}, at a median of ${money(topHere.earnings4yr)}. ${major} ranks ${ordinal(majorRankHere)} of ${own.length} majors at the college with salary data.`,
        ],
      ]);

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

${comboFaq.html}

${cta(`<strong>See what ${esc(s.name)} would cost you.</strong> Add your residency and family income, then compare it with other schools.`, `/?t=${encodeURIComponent(s.id)}#calculator`)}

${
  peers.length
    ? `<h2>${esc(major)} at other ${esc(stateName(s.state))} colleges</h2>
<ul class="links">${peers.map((r) => `<li><a href="${hasCombo(r.s, major) ? comboPath(r.s, major) : schoolPath(r.s)}">${esc(r.s.name)}</a> · ${money(r.pay)}</li>`).join("")}</ul>`
    : ""
}
${
  otherMajors.length
    ? `<h2>Other majors at ${esc(s.name)}</h2>
<ul class="links">${otherMajors.map((p) => `<li><a href="${comboPath(s, p.major)}">${esc(p.major)}</a> · ${money(p.earnings4yr)}</li>`).join("")}</ul>`
    : ""
}
<p class="note" style="margin-top:24px"><a href="${schoolPath(s)}">All of ${esc(s.name)}</a> · <a href="${majorPath(major)}">${esc(major)} at every college</a> · <a href="/guides/how-to-calculate-college-roi/">How to calculate college ROI</a></p>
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
            comboFaq.ld,
          ].filter(Boolean),
        })
      );
    }
  }

  for (const [path, html] of renderGuides({ schools, majorList, schoolsByMajor, nationalMedian, info, majorPath, schoolPath, generatedAt })) pages.set(path, html);

  return pages;
}

// ---------- guides: explainers built from the same data ----------
// Each guide answers one question people search for ("how to calculate
// college ROI", "is college worth it", ...) with numbers computed from
// salaries.json at build time, so the prose and figures stay in step with
// the data. Wording is careful not to claim more than the data shows.

const GUIDES_UPDATED = "2026-12-09";

export const GUIDES = [
  {
    slug: "how-to-calculate-college-roi",
    title: "How to Calculate College ROI (With Real Federal Data)",
    h1: "How to calculate college ROI",
    lede: "A simple, honest way to compare what a degree costs with what it pays, step by step, using federal data.",
    blurb: "The four-step method we use: net price, four-year cost, salary for the school and major, and years of pay.",
  },
  {
    slug: "is-college-worth-it",
    title: "Is College Worth It Financially? What Federal Data Shows | Tuition Value",
    h1: "Is college worth it financially?",
    lede: "What federal cost and salary data can and can't tell you, and the questions that decide the answer for one student.",
    blurb: "Why the answer depends on the school, the major and the price you pay, with numbers for each.",
  },
  {
    slug: "college-roi-by-major",
    title: "College ROI by Major: Salary vs. Cost for Every Major",
    h1: "College ROI by major",
    lede: "Median salary four years after graduation, typical net price, and years of pay for every major in the federal data.",
    blurb: "Every major ranked by years of pay: four years of net price compared with the median salary.",
  },
  {
    slug: "public-vs-private-college-cost",
    title: "Public vs. Private College: Cost and Salary Compared | Tuition Value",
    h1: "Public vs. private college: cost and salary",
    lede: "Sticker price, net price by family income, and graduates' pay at public and private colleges.",
    blurb: "Net price by family income and typical salaries at public, private nonprofit and for-profit colleges.",
  },
];

const guidePath = (slug) => `/guides/${slug}/`;

function guidePage({ guide, body, generatedAt, faqLd }) {
  const path = guidePath(guide.slug);
  const others = GUIDES.filter((g) => g !== guide);
  const band = `<p class="crumbs"><a href="/guides/">Guides</a></p>
<h1>${esc(guide.h1)}</h1>
<p class="lede">${esc(guide.lede)}</p>`;
  const full = `${body}
<h2>More guides</h2>
<ul class="links">${others.map((g) => `<li><a href="${guidePath(g.slug)}">${esc(g.h1)}</a></li>`).join("")}</ul>
<p class="note" style="margin-top:24px">How every number here is produced: <a href="/methodology.html">methodology</a>. Informational only, not financial advice.</p>
`;
  return [
    path,
    page({
      path,
      title: guide.title,
      description: guide.lede + " " + guide.blurb,
      band,
      body: full,
      generatedAt,
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: guide.h1,
          description: guide.lede,
          datePublished: GUIDES_UPDATED,
          dateModified: GUIDES_UPDATED,
          author: { "@type": "Organization", name: "Tuition Value", url: SITE + "/" },
          publisher: { "@type": "Organization", name: "Tuition Value", url: SITE + "/" },
          mainEntityOfPage: SITE + path,
          image: DEFAULT_OG.src,
        },
        breadcrumbLd([
          ["Guides", "/guides/"],
          [guide.h1, path],
        ]),
        faqLd,
      ].filter(Boolean),
    }),
  ];
}

function renderGuides({ schools, majorList, schoolsByMajor, nationalMedian, info, majorPath, schoolPath, generatedAt }) {
  const out = [];
  const G = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));
  const pct = (x) => `${Math.round(x * 100)}%`;
  const y1 = (x) => x.toFixed(1);

  // Every program with both a price and a salary: years of pay = 4 × net ÷ salary.
  const ratios = [];
  for (const s of schools) {
    const net = s.tuition?.netPriceAvg;
    if (!(net > 0)) continue;
    for (const p of s.programs) if (p.earnings4yr) ratios.push((net * 4) / p.earnings4yr);
  }
  const rq = (q) => quantile(ratios, q);
  const shareUnder1 = ratios.filter((r) => r < 1).length / ratios.length;
  const shareOver3 = ratios.filter((r) => r > 3).length / ratios.length;

  // By type of college.
  const CONTROLS = ["Public", "Private nonprofit", "Private for-profit"];
  const byControl = CONTROLS.map((c) => {
    const list = schools.filter((s) => s.control === c);
    const vals = (f) => list.map(f).filter((v) => v != null && v > 0);
    const inc = Object.fromEntries(
      Object.keys(INCOME_LABELS).map((k) => {
        const v = vals((s) => s.tuition?.netPriceByIncome?.[k]);
        return [k, v.length ? median(v) : null];
      })
    );
    const prem = list
      .filter((s) => s.tuition?.outOfStateSticker != null && s.tuition?.inStateSticker != null)
      .map((s) => s.tuition.outOfStateSticker - s.tuition.inStateSticker);
    const pays = vals((s) => info.get(s.id).pay);
    const yrsList = vals((s) => info.get(s.id).years);
    const net = vals((s) => s.tuition?.netPriceAvg);
    const sticker = vals((s) => s.tuition?.inStateSticker);
    return {
      c,
      count: list.length,
      net: net.length ? median(net) : null,
      sticker: sticker.length ? median(sticker) : null,
      pay: pays.length ? median(pays) : null,
      years: yrsList.length ? median(yrsList) : null,
      inc,
      premium: prem.length ? median(prem) : null,
    };
  });
  const ctrl = Object.fromEntries(byControl.map((r) => [r.c, r]));

  // Worked example: the largest public college offering the most common major, with a price.
  const commonMajor = [...majorList].sort((a, b) => b.schoolCount - a.schoolCount)[0].major;
  const example = schools
    .filter((s) => s.control === "Public" && s.tuition?.netPriceAvg > 0 && s.tuition?.inStateSticker > 0 && s.programs.some((p) => p.major === commonMajor && p.earnings4yr))
    .sort((a, b) => (b.size ?? 0) - (a.size ?? 0))[0];
  const exPay = example.programs.find((p) => p.major === commonMajor).earnings4yr;
  const exNet = example.tuition.netPriceAvg;
  const exYears = (exNet * 4) / exPay;

  // ----- how to calculate college ROI -----
  {
    const faqData = faq([
      [
        "What is a good college ROI?",
        `There's no official cutoff. As a reference point, across ${num(ratios.length)} college-and-major programs with federal price and salary data, the middle program's four-year net price equals ${y1(
          rq(0.5)
        )} years of its graduates' median salary. A quarter are under ${y1(rq(0.25))} years and a quarter are over ${y1(rq(0.75))}.`,
      ],
      [
        "How long does it take to pay back college?",
        `It depends on how much of your pay goes toward it. "Years of pay" counts whole salaries: if four years cost 1.5 years of pay and you put 10% of your gross pay toward that cost, it takes about 15 years of work, before interest. Loans with interest take longer.`,
      ],
      [
        "Should I use sticker price or net price?",
        `Net price, if you expect any grants. It is what families paid after grants and scholarships. At the typical public college in our data the average net price is ${money(
          ctrl.Public.net
        )} a year against an in-state sticker price of ${money(ctrl.Public.sticker)}.`,
      ],
    ]);
    const body = `
<div class="prose">
<p>"Return on investment" for college usually means comparing what a degree costs with what it lets you earn. A full ROI calculation would compare a lifetime of earnings with the degree against a lifetime without it, subtract tuition, interest and the wages you gave up while in school, and adjust for the fact that people who go to college differ from those who don't. No public dataset lets you do that for each college and major.</p>
<p>What you can do is a simpler, transparent comparison that uses the same federal measures for every school. This is the method behind <a href="/">the Tuition Value calculator</a>.</p>

<h2>Step 1: Start with net price, not sticker price</h2>
<p>The sticker price is the published cost of attendance. The <strong>net price</strong> is what families actually paid after grants and scholarships, and it depends heavily on family income. Federal IPEDS data reports net price for five income brackets at most colleges.</p>
<p>The gap is large. At the typical public college in our data, the in-state sticker price is ${money(ctrl.Public.sticker)} a year but the average net price is ${money(
      ctrl.Public.net
    )}. At the typical private nonprofit college it's ${money(ctrl["Private nonprofit"].sticker)} versus ${money(ctrl["Private nonprofit"].net)}.</p>

<h2>Step 2: Multiply by the years you'll pay</h2>
<p>Multiply the yearly net price by four for a bachelor's degree. Our numbers don't add yearly tuition increases, and many students take longer than four years, so treat this as a floor rather than a ceiling.</p>

<h2>Step 3: Find the salary for that school <em>and</em> major</h2>
<p>Use earnings for the specific program, not the school as a whole: the same college can produce graduates whose pay differs by tens of thousands of dollars depending on the major. The College Scorecard reports the median salary of each program's graduates four years after they finished, from IRS tax records. Every college page on this site <a href="/colleges/">lists that figure for each major</a>.</p>

<h2>Step 4: Divide cost by salary</h2>
<p>Four-year net price divided by the median salary gives <strong>years of pay</strong>: how many years of a typical graduate's full, pre-tax salary the degree cost. Lower is better.</p>
<div class="table"><table>
<thead><tr><th>Worked example</th><th class="n">Value</th></tr></thead>
<tbody>
<tr><td>College</td><td class="n"><a href="${schoolPath(example)}">${esc(example.name)}</a></td></tr>
<tr><td>Major</td><td class="n"><a href="${majorPath(commonMajor)}">${esc(commonMajor)}</a></td></tr>
<tr><td>Average net price per year</td><td class="n">${money(exNet)}</td></tr>
<tr><td>Four years at that price</td><td class="n">${money(exNet * 4)}</td></tr>
<tr><td>Median salary, year 4</td><td class="n">${money(exPay)}</td></tr>
<tr><td>Years of pay</td><td class="n"><strong>${y1(exYears)}</strong></td></tr>
</tbody></table></div>

<h2>How to read the result</h2>
<p>Across ${num(ratios.length)} college-and-major programs with both numbers, years of pay ranges widely:</p>
<div class="table"><table>
<thead><tr><th>Programs</th><th class="n">Years of pay</th></tr></thead>
<tbody>
<tr><td>Lowest 10% cost less than</td><td class="n">${y1(rq(0.1))}</td></tr>
<tr><td>Lowest 25% cost less than</td><td class="n">${y1(rq(0.25))}</td></tr>
<tr><td>Middle program</td><td class="n">${y1(rq(0.5))}</td></tr>
<tr><td>Highest 25% cost more than</td><td class="n">${y1(rq(0.75))}</td></tr>
<tr><td>Highest 10% cost more than</td><td class="n">${y1(rq(0.9))}</td></tr>
</tbody></table></div>
<p>About ${pct(shareUnder1)} of programs cost less than one year of their graduates' median pay over four years; about ${pct(shareOver3)} cost more than three.</p>

<h2>What this leaves out</h2>
<ul>
<li><strong>Taxes and living costs.</strong> Years of pay uses gross salary. Only part of take-home pay can go toward college costs.</li>
<li><strong>Loan interest.</strong> Borrowing adds interest on top of the net price.</li>
<li><strong>Not finishing, or finishing late.</strong> The salary data covers graduates only.</li>
<li><strong>Pay growth.</strong> Year-4 pay understates fields where earnings rise later, such as medicine and law.</li>
<li><strong>Who enrolls.</strong> Differences partly reflect students' backgrounds, not only what the college does.</li>
</ul>
<p>Use years of pay to compare options against each other, not as a prediction of what you will earn. The <a href="/methodology.html">methodology page</a> covers each limit in detail.</p>
</div>
${faqData.html}
${cta(`<strong>Calculate it for your options.</strong> Pick colleges and majors, add your family income, and compare up to five side by side.`)}
`;
    out.push(guidePage({ guide: G["how-to-calculate-college-roi"], body, generatedAt, faqLd: faqData.ld }));
  }

  // ----- is college worth it -----
  {
    // Same major, different colleges: spread of median pay for the most common majors.
    const topMajors = [...majorList].sort((a, b) => b.schoolCount - a.schoolCount).slice(0, 6);
    const spreadRows = topMajors
      .map((m) => {
        const pays = schoolsByMajor.get(m.major).map((r) => r.pay);
        return `<tr><td><a href="${majorPath(m.major)}">${esc(m.major)}</a></td><td class="n">${num(pays.length)}</td><td class="n">${money(quantile(pays, 0.1))}</td><td class="n">${money(
          median(pays)
        )}</td><td class="n">${money(quantile(pays, 0.9))}</td></tr>`;
      })
      .join("");

    // Same major, cheaper vs pricier colleges (controls for major).
    const rows = schoolsByMajor.get(commonMajor).filter((r) => r.s.tuition?.netPriceAvg > 0);
    const nets = rows.map((r) => r.s.tuition.netPriceAvg);
    const lo = quantile(nets, 0.25);
    const hi = quantile(nets, 0.75);
    const cheap = rows.filter((r) => r.s.tuition.netPriceAvg <= lo);
    const dear = rows.filter((r) => r.s.tuition.netPriceAvg >= hi);
    const cheapPay = median(cheap.map((r) => r.pay));
    const dearPay = median(dear.map((r) => r.pay));
    const cheapNet = median(cheap.map((r) => r.s.tuition.netPriceAvg));
    const dearNet = median(dear.map((r) => r.s.tuition.netPriceAvg));

    const faqData = faq([
      [
        "Is college worth the debt?",
        `It depends on how much you borrow relative to what graduates of your program earn. Across ${num(
          ratios.length
        )} programs in federal data, the middle one's four-year net price equals ${y1(rq(0.5))} years of its graduates' median salary, but the range runs from under ${y1(rq(0.1))} to over ${y1(
          rq(0.9)
        )} years. Compare your specific options before borrowing.`,
      ],
      [
        "Is an expensive college worth it?",
        `Not automatically. For ${commonMajor}, the most common major in the data, graduates of the most expensive quarter of colleges (median net price ${money(dearNet)} a year) earned a median of ${money(
          dearPay
        )} four years out, compared with ${money(cheapPay)} at the least expensive quarter (median net price ${money(cheapNet)}). Compare the specific programs you're considering.`,
      ],
    ]);

    const body = `
<div class="prose">
<p>Whether college is worth it depends on which college, which major, and what you pay. Federal data can't settle the general question for you, but it can show how much those three choices matter.</p>

<h2>What the data can and can't answer</h2>
<p>The College Scorecard reports what graduates of each program earned four years after finishing. It doesn't report what the same people would have earned without the degree, and it only covers graduates, not students who started and didn't finish. So it can't measure the full value of a degree for a given person.</p>
<p>What it can do is compare options on equal terms: the same salary measure and the same price measure for every college and major. That's usually the decision a student actually faces.</p>

<h2>The major matters, and so does the school</h2>
<p>Graduates in the same major earn very different amounts depending on where they studied. For the most common majors, here's the median salary four years after graduation at colleges in the 10th, 50th and 90th percentiles:</p>
<div class="table"><table>
<thead><tr><th>Major</th><th class="n">Colleges</th><th class="n">10th pct.</th><th class="n">Median</th><th class="n">90th pct.</th></tr></thead>
<tbody>${spreadRows}</tbody>
</table></div>
<p>Part of that gap reflects location and who enrolls, not only the college. Still, it means a school-wide or nationwide average says little about a specific program.</p>

<h2>Is an expensive college worth it?</h2>
<p>A higher price doesn't guarantee higher pay. Take ${esc(commonMajor)}, offered at ${num(rows.length)} colleges with price data:</p>
<div class="table"><table>
<thead><tr><th>Colleges</th><th class="n">Median net price / yr</th><th class="n">Median salary, year 4</th></tr></thead>
<tbody>
<tr><td>Least expensive quarter</td><td class="n">${money(cheapNet)}</td><td class="n">${money(cheapPay)}</td></tr>
<tr><td>Most expensive quarter</td><td class="n">${money(dearNet)}</td><td class="n">${money(dearPay)}</td></tr>
</tbody></table></div>
<p>The pricier group pays ${money(Math.abs(dearPay - cheapPay))} ${dearPay >= cheapPay ? "more" : "less"} a year four years out, at a cost of about ${money(
      (dearNet - cheapNet) * 4
    )} more over four years${
      dearPay > cheapPay ? `, or about ${y1(((dearNet - cheapNet) * 4) / (dearPay - cheapPay))} years of that pay difference` : ""
    }. An expensive college can still be the right choice, for its aid, its program or its network, but it's worth checking what its graduates in your major actually earn.</p>

<h2>Questions that decide it for you</h2>
<ul>
<li><strong>What will you actually pay?</strong> Use the net price for your family's income bracket, not the sticker price. Our <a href="/">calculator</a> does this.</li>
<li><strong>What do graduates of this program earn?</strong> Check the specific <a href="/majors/">major</a> at the specific <a href="/colleges/">college</a>.</li>
<li><strong>How does that compare with your other options?</strong> Years of pay lets you put a cheaper school and a pricier one side by side. See <a href="${guidePath(
      "how-to-calculate-college-roi"
    )}">how to calculate it</a>.</li>
<li><strong>How much will you borrow?</strong> Loan interest raises the real cost above the net price.</li>
<li><strong>Are you likely to finish?</strong> Salary figures describe graduates only.</li>
</ul>
<p>None of this predicts your own salary. It describes past graduates, measured the same way everywhere.</p>
</div>
${faqData.html}
${cta(`<strong>Compare your actual options.</strong> See the net price for your income and what graduates earned, for up to five college-and-major choices.`)}
`;
    out.push(guidePage({ guide: G["is-college-worth-it"], body, generatedAt, faqLd: faqData.ld }));
  }

  // ----- college ROI by major -----
  {
    const MIN = 10; // colleges with both price and salary, so the medians mean something
    const rows = majorList
      .map((m) => {
        const priced = schoolsByMajor.get(m.major).filter((r) => r.s.tuition?.netPriceAvg > 0);
        if (priced.length < MIN) return null;
        return {
          major: m.major,
          n: priced.length,
          pay: nationalMedian.get(m.major),
          net: median(priced.map((r) => r.s.tuition.netPriceAvg)),
          years: median(priced.map((r) => (r.s.tuition.netPriceAvg * 4) / r.pay)),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.years - b.years || b.pay - a.pay);
    const best = rows.slice(0, 3);
    const worst = rows.slice(-3).reverse();
    const table = rows
      .map(
        (r, i) =>
          `<tr><td class="rank">${i + 1}</td><td><a href="${majorPath(r.major)}">${esc(r.major)}</a></td><td class="n">${money(r.pay)}</td><td class="n">${money(r.net)}</td><td class="n">${y1(
            r.years
          )}</td><td class="n st">${num(r.n)}</td></tr>`
      )
      .join("");
    const faqData = faq([
      [
        "Which college major has the best ROI?",
        `By years of pay (four years of net price divided by median salary four years after graduation), ${best[0].major} ranks first among ${rows.length} majors: ${y1(
          best[0].years
        )} years at the middle college, with a median salary of ${money(best[0].pay)}.`,
      ],
      [
        "Which majors have the lowest ROI?",
        `By the same measure, ${worst.map((r) => `${r.major} (${y1(r.years)} years)`).join(", ")} are at the bottom. The ranking compares cost with pay four years out only; it doesn't measure a field's other value or later pay growth.`,
      ],
    ]);
    const body = `
<div class="prose">
<p>This table ranks every major offered at ${MIN} or more colleges with price data by <strong>years of pay</strong>: four years of net price divided by graduates' median salary four years after graduation, at the middle college offering that major. Lower means the degree cost fewer years of a typical graduate's pay. <a href="${guidePath(
      "how-to-calculate-college-roi"
    )}">How the measure works.</a></p>
<p>Two cautions. Majors where many graduates continue to medical, law or doctoral programs (biology, chemistry, psychology) are represented mostly by graduates who didn't, because anyone enrolled in school is excluded. And price is set by the college, not the major, so differences in net price here reflect which colleges tend to offer each major.</p>
</div>
<div class="table"><table>
<thead><tr><th><span class="sr-only">Rank</span></th><th>Major</th><th class="n">Median salary, year 4</th><th class="n">Median net price / yr</th><th class="n">Years of pay</th><th class="n st">Colleges</th></tr></thead>
<tbody>${table}</tbody>
</table></div>
${faqData.html}
${cta(`<strong>See the numbers for a specific college.</strong> The same major can cost and pay very differently from one school to the next.`)}
`;
    out.push(guidePage({ guide: G["college-roi-by-major"], body, generatedAt, faqLd: faqData.ld }));
  }

  // ----- public vs private -----
  {
    const label = { Public: "Public", "Private nonprofit": "Private nonprofit", "Private for-profit": "Private for-profit" };
    const summaryRows = byControl
      .map(
        (r) =>
          `<tr><td>${label[r.c]}</td><td class="n st">${num(r.count)}</td><td class="n">${money(r.sticker)}</td><td class="n">${money(r.net)}</td><td class="n">${money(r.pay)}</td><td class="n">${
            r.years != null ? y1(r.years) : "n/a"
          }</td></tr>`
      )
      .join("");
    const incRows = Object.entries(INCOME_LABELS)
      .map(([k, l]) => `<tr><td>${l}</td>${byControl.map((r) => `<td class="n">${r.inc[k] != null ? money(r.inc[k]) : "n/a"}</td>`).join("")}</tr>`)
      .join("");
    const pub = ctrl.Public;
    const fpPrograms = schools.filter((s) => s.control === "Private for-profit").flatMap((s) => s.programs.filter((p) => p.earnings4yr));
    const pri = ctrl["Private nonprofit"];
    const faqData = faq([
      [
        "Is public or private college cheaper?",
        `For most families, public colleges in their own state. The typical public college's average net price is ${money(pub.net)} a year versus ${money(
          pri.net
        )} at the typical private nonprofit, and public colleges are cheaper in every income bracket in the federal data. Individual private colleges with generous aid can cost less than a public one, so compare net prices for your income.`,
      ],
      [
        "Do private college graduates earn more?",
        `Not by much at the typical college. The middle program at the typical private nonprofit college pays ${money(pri.pay)} four years after graduation, compared with ${money(
          pub.pay
        )} at the typical public college. Results vary widely by school and major.`,
      ],
    ]);
    const body = `
<div class="prose">
<p>Public and private colleges price themselves differently: private colleges usually post higher sticker prices and then discount them with grants. Here's how the ${num(
      schools.length
    )} colleges in the federal data compare once grants are counted.</p>
<h2>Cost and pay by type of college</h2>
<p>Medians across colleges of each type. Sticker price is in-state for public colleges. Salary is the middle program's median four years after graduation. Years of pay is four years of net price divided by that salary, for colleges with at least three majors reporting.</p>
</div>
<div class="table"><table>
<thead><tr><th>Type</th><th class="n st">Colleges</th><th class="n">Sticker / yr</th><th class="n">Net price / yr</th><th class="n">Salary, year 4</th><th class="n">Years of pay</th></tr></thead>
<tbody>${summaryRows}</tbody>
</table></div>
<div class="prose">
<h2>Net price by family income</h2>
<p>What families paid after grants and scholarships, median across colleges of each type. Public-college figures are for in-state students.</p>
</div>
<div class="table"><table>
<thead><tr><th>Family income</th>${byControl.map((r) => `<th class="n">${label[r.c]}</th>`).join("")}</tr></thead>
<tbody>${incRows}</tbody>
</table></div>
<div class="prose">
<h2>Out-of-state students at public colleges</h2>
<p>The net-price figures above describe in-state students. Out of state, the typical public college charges ${money(
      pub.premium
    )} more a year in sticker price, and need-based aid rarely covers that premium. That can make an out-of-state public college cost as much as a private one. The <a href="/">calculator</a> adds the premium when you choose out-of-state.</p>
<h2>Reading these numbers</h2>
<p>These are medians across many very different colleges. A specific private college with strong aid can cost less than a specific public one, and pay differences mostly reflect majors and who enrolls. For-profit colleges are a smaller group (${num(ctrl["Private for-profit"].count)} in the data, reporting salaries for ${num(
      fpPrograms.length
    )} programs), and their mix of majors differs from other colleges', which shapes their typical salary. Compare the actual schools on your list.</p>
</div>
${faqData.html}
${cta(`<strong>Compare a public and a private option yourself.</strong> Add your residency and family income to see what each would cost you.`)}
`;
    out.push(guidePage({ guide: G["public-vs-private-college-cost"], body, generatedAt, faqLd: faqData.ld }));
  }

  // ----- guides index -----
  out.push([
    "/guides/",
    page({
      path: "/guides/",
      title: "College ROI Guides: Cost, Salary and Value | Tuition Value",
      description: "Plain-language guides to college ROI: how to calculate it, whether college is worth it, ROI by major, and public vs. private cost, using federal data.",
      band: `<h1>College ROI guides</h1>
<p class="lede">Plain-language explainers on what college costs and what it pays, built from the same federal data as the calculator.</p>`,
      body: `<ul class="guide-list">${GUIDES.map(
        (g) => `<li><a href="${guidePath(g.slug)}"><strong>${esc(g.h1)}</strong></a><p>${esc(g.blurb)}</p></li>`
      ).join("")}</ul>
${cta(`<strong>Ready to compare real options?</strong> Pick a college and major to see the cost and the payoff.`)}`,
      generatedAt,
      jsonLd: [
        breadcrumbLd([["Guides", "/guides/"]]),
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "College ROI guides",
          url: SITE + "/guides/",
          hasPart: GUIDES.map((g) => ({ "@type": "Article", headline: g.h1, url: SITE + guidePath(g.slug) })),
        },
      ],
    }),
  ]);
  return out;
}

// Sitemap covering the hand-written pages plus every generated one.
export function renderSitemap(generatedPaths, { lastmod }) {
  const fixed = [
    ["/", "weekly", "1.0"],
    ["/calculator/", "weekly", "0.9"],
    ["/colleges/", "monthly", "0.8"],
    ["/majors/", "monthly", "0.8"],
    ["/guides/", "monthly", "0.8"],
    ["/methodology.html", "monthly", "0.6"],
    ["/terms.html", "yearly", "0.2"],
    ["/privacy.html", "yearly", "0.2"],
  ];
  const fixedSet = new Set(fixed.map((f) => f[0]));
  const rest = [...generatedPaths].filter((p) => !fixedSet.has(p)).sort().map((p) => [p, "monthly", "0.7"]);
  // lastmod: the data date for data pages; the writing date for guides;
  // none for hand-written pages, whose dates aren't tracked here.
  const handWritten = new Set(["/methodology.html", "/terms.html", "/privacy.html"]);
  const dateFor = (p) => (p.startsWith("/guides/") ? GUIDES_UPDATED : handWritten.has(p) ? null : lastmod);
  const urls = [...fixed, ...rest]
    .map(([p, freq, pri]) => {
      const d = dateFor(p);
      return `  <url><loc>${SITE}${p}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}<changefreq>${freq}</changefreq><priority>${pri}</priority></url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
