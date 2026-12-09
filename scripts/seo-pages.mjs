// Builds one static HTML page per college and per major from salaries.json,
// plus index pages and a sitemap. These exist so search engines (and people
// searching things like "rutgers computer science salary") land on a real
// page with the numbers on it, instead of an empty calculator.
//
// Pure functions: renderSite(data, images) returns a Map of "path" -> HTML.
// vite.config.js writes them out after the build. Styles live in
// public/site.css, shared with the methodology, terms and privacy pages.

export const SITE = "https://tuitionvalue.com";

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

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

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

export function siteNav() {
  return `<header class="wrap top">
<a class="logo" href="/" aria-label="Tuition Value home"><b>Tuition</b><span>Value</span></a>
<nav class="nav" aria-label="Main"><a href="/colleges/">Colleges</a><a class="wide" href="/majors/">Majors</a><a class="wide" href="/rankings/">Rankings</a><a class="wide" href="/methodology.html">Methodology</a><a class="nav-cta" href="/#calculator"><span class="long">Open calculator</span><span class="short">Calculator</span></a></nav>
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
<div><p>Explore</p><ul><li><a href="/calculator/">Cost calculator</a></li><li><a href="/colleges/">Colleges</a></li><li><a href="/majors/">Majors</a></li><li><a href="/rankings/">Rankings</a></li><li><a href="/states/">Colleges by state</a></li></ul></div>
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
${siteNav()}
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

export function renderSite(data, images = {}) {
  const { schools, generatedAt } = data;
  const pages = new Map();
  const majorList = data.majors; // majors offered at 5+ schools (what the site counts as "majors")
  // A few federal major names differ only by punctuation ("Multi/..." vs
  // "Multi-/..."), so number any repeats instead of overwriting.
  const usedMajorSlugs = new Set();
  const majorSlug = new Map(
    majorList.map((m) => {
      let slug = slugify(m.major);
      for (let i = 2; usedMajorSlugs.has(slug); i++) slug = `${slugify(m.major)}-${i}`;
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
  const majorPath = (m) => `/majors/${majorSlug.get(m)}/`;
  const majorLink = (m) => (majorSlug.has(m) ? `<a href="${majorPath(m)}">${esc(m)}</a>` : esc(m));

  const byState = new Map();
  for (const s of schools) {
    if (!byState.has(s.state)) byState.set(s.state, []);
    byState.get(s.state).push(s);
  }
  for (const list of byState.values()) list.sort((a, b) => a.name.localeCompare(b.name));
  const stateName = (st) => STATES[st] ?? st;
  const statePath = (st) => `/states/${slugify(stateName(st))}/`;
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
        const left = annual != null ? p.earnings4yr - annual : null;
        return `<tr><td>${majorLink(p.major)}</td><td class="barcell" aria-hidden="true"><span class="bar" style="width:${Math.max(
          2,
          Math.round((p.earnings4yr / maxPay) * 120)
        )}px"></span></td><td class="n">${money(p.earnings4yr)}</td>${annual != null ? `<td class="n">${money(left)}</td>` : ""}</tr>`;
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
    if (top) descBits.push(`median salaries for ${programs.length} majors, up to ${money(top.earnings4yr)}`);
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
<p class="note">Median annual earnings four years after graduation${
        annual != null ? `. "Salary minus yearly cost" subtracts the ${t?.netPriceAvg != null ? "average net price" : "yearly price"} (${money(annual)}).` : "."
      }</p>
<div class="table"><table>
<thead><tr><th>Major</th><th class="barcell"></th><th class="n">Salary, year 4</th>${annual != null ? `<th class="n">Salary minus yearly cost</th>` : ""}</tr></thead>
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
      collegeFaq.ld,
    ].filter(Boolean);

    pages.set(path, page({ path, title: `${s.name}: Cost and Salary by Major | Tuition Value`, description, band, body, jsonLd, generatedAt, image: img }));
  }

  // ----- one page per major -----
  const schoolsByMajor = new Map(majorList.map((m) => [m.major, []]));
  for (const s of schools)
    for (const p of s.programs) if (p.earnings4yr != null && schoolsByMajor.has(p.major)) schoolsByMajor.get(p.major).push({ s, pay: p.earnings4yr });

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
        return `<tr data-name="${esc(s.name)}" data-pay="${pay}"><td class="rank">${i + 1}</td><td><a href="${schoolPath(s)}">${esc(s.name)}</a></td><td class="st muted">${esc(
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
<p class="lede">Median earnings four years after a bachelor's degree, at ${rows.length} colleges.</p>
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

<p class="note" style="margin-top:24px">${hasCheapest(m.major) ? `<a href="${cheapestPath(m.major)}">Cheapest colleges for ${esc(m.major)}</a> · ` : ""}<a href="/rankings/highest-paying-majors/">Highest-paying majors</a> · <a href="/majors/">All ${majorList.length} majors</a></p>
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
<p class="note" style="margin-top:24px"><a href="${path}">${esc(m.major)} salary by college</a> · <a href="/rankings/">All rankings</a></p>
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
${searchBox({ label: "Search colleges", placeholder: "Search by college, city or state", noun: "college" })}
<nav class="jump" aria-label="Jump to a state" data-hide-on-search>${states.map((st) => `<a href="#${st.toLowerCase()}">${esc(st)}</a>`).join("")}</nav>
${states
  .map(
    (st) => `<section class="state" data-group><h2 id="${st.toLowerCase()}">${esc(stateName(st))}<span class="count" data-hide-on-search>${byState.get(st).length}</span></h2>
<ul class="links">${byState
      .get(st)
      .map((s) => `<li data-q="${esc(`${s.name} ${s.city} ${stateName(st)} ${st}`)}"><a href="${schoolPath(s)}">${esc(s.name)}</a> <span class="muted">${esc(s.city)}</span></li>`)
      .join("")}</ul><p class="note state-more" data-hide-on-search><a href="${statePath(st)}">Compare all ${byState.get(st).length} colleges in ${esc(stateName(st))}</a></p></section>`
  )
  .join("\n")}
`,
    })
  );

  const majorsAlpha = [...majorList].sort((a, b) => a.major.localeCompare(b.major));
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
${searchBox({ label: "Search majors", placeholder: "Search majors, like nursing or computer", noun: "major" })}
${sortControl("name")}
<div class="table" data-group><table>
<thead><tr><th>Major</th><th class="n st">Colleges</th><th class="n">Middle salary, year 4</th></tr></thead>
<tbody data-sortable>${majorsAlpha
        .map((m) => {
          const pays = schoolsByMajor.get(m.major).map((r) => r.pay);
          return `<tr data-q="${esc(m.major)}" data-name="${esc(m.major)}" data-pay="${median(pays) ?? ""}"><td><a href="${majorPath(m.major)}">${esc(m.major)}</a></td><td class="n st">${num(pays.length)}</td><td class="n">${money(median(pays))}</td></tr>`;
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

  // ----- rankings -----
  const RANK_LIMIT = 100;
  const rankingCrumbs = `<p class="crumbs"><a href="/rankings/">Rankings</a></p>`;

  const valueList = byValue(schools).slice(0, RANK_LIMIT);
  pages.set(
    "/rankings/best-value-colleges/",
    page({
      path: "/rankings/best-value-colleges/",
      title: "Best Value Colleges: Lowest Cost for What Graduates Earn | Tuition Value",
      description: `The ${valueList.length} U.S. colleges where four years at the average net price costs the fewest years of graduate salary. Federal College Scorecard and IPEDS data.`,
      generatedAt,
      band: `${rankingCrumbs}
<h1>Best value colleges</h1>
<p class="lede">The ${valueList.length} colleges whose degree costs the fewest years of graduate pay: four years at the average net price, divided by the typical graduate's salary.</p>
${shareButton()}`,
      body: `
<h2>Top ${valueList.length} nationally</h2>
<p class="note">${VALUE_NOTE}</p>
<div class="table compact"><table>${valueHead(true)}<tbody>${valueList.map((s, i) => valueRow(s, i, { showState: true })).join("")}</tbody></table></div>
<p class="note" style="margin-top:14px">Best value by state: ${states.map((st) => `<a href="${statePath(st)}">${esc(st)}</a>`).join(" ")}</p>
${cta("<strong>Your price may be lower.</strong> Net price depends on family income. Enter yours to compare up to five colleges.")}
`,
      jsonLd: [breadcrumbLd([["Rankings", "/rankings/"], ["Best value colleges", "/rankings/best-value-colleges/"]])],
    })
  );

  const cheapList = schools
    .filter((s) => info.get(s.id).net > 0 && info.get(s.id).pay != null)
    .sort((a, b) => info.get(a.id).net - info.get(b.id).net)
    .slice(0, RANK_LIMIT);
  pages.set(
    "/rankings/lowest-net-price-colleges/",
    page({
      path: "/rankings/lowest-net-price-colleges/",
      title: "Lowest Net Price Colleges in the U.S. | Tuition Value",
      description: `The ${cheapList.length} U.S. colleges with the lowest average net price after grants and scholarships, with what their graduates earn. Federal IPEDS and College Scorecard data.`,
      generatedAt,
      band: `${rankingCrumbs}
<h1>Lowest net price colleges</h1>
<p class="lede">The ${cheapList.length} colleges with the lowest average price after grants and scholarships, with what their graduates earn.</p>
${shareButton()}`,
      body: `
<h2>Top ${cheapList.length} nationally</h2>
<p class="note">Net price is the average paid by students on financial aid. Typical salary is the middle of the college's majors, four years after graduation. Colleges reporting a net price of $0 or less are left out.</p>
<div class="table compact"><table>
<thead><tr><th><span class="sr-only">Rank</span></th><th>College</th><th class="st">State</th><th class="n">Net price per year</th><th class="n">Typical salary, year 4</th></tr></thead>
<tbody>${cheapList
        .map((s, i) => {
          const v = info.get(s.id);
          return `<tr><td class="rank">${i + 1}</td><td><a href="${schoolPath(s)}">${esc(s.name)}</a></td><td class="st muted">${esc(s.state)}</td><td class="n">${money(
            v.net
          )}</td><td class="n">${money(v.pay)}</td></tr>`;
        })
        .join("")}</tbody>
</table></div>
${cta("<strong>Find your own price.</strong> Enter your family income to see what these colleges would cost you.")}
`,
      jsonLd: [breadcrumbLd([["Rankings", "/rankings/"], ["Lowest net price colleges", "/rankings/lowest-net-price-colleges/"]])],
    })
  );

  const majorPay = majorList
    .map((m) => {
      const rows = schoolsByMajor.get(m.major);
      return { m, rows, med: rows.length ? median(rows.map((r) => r.pay)) : null, top: rows[0] };
    })
    .filter((x) => x.med != null)
    .sort((a, b) => b.med - a.med);
  const majorRankFaq = faq([
    [
      "What is the highest-paying college major?",
      `${majorPay[0].m.major}, with a median salary of ${money(majorPay[0].med)} four years after graduation at the middle college offering it (${majorPay[0].rows.length} colleges in the federal data).`,
    ],
    [
      "What is the lowest-paying college major?",
      `${majorPay.at(-1).m.major}, with a median salary of ${money(majorPay.at(-1).med)} four years after graduation at the middle college offering it.`,
    ],
  ]);
  pages.set(
    "/rankings/highest-paying-majors/",
    page({
      path: "/rankings/highest-paying-majors/",
      title: "Highest-Paying College Majors (Salary 4 Years Out) | Tuition Value",
      description: `All ${majorPay.length} college majors ranked by median salary four years after graduation, with the top-paying college for each. Federal College Scorecard data.`,
      generatedAt,
      band: `${rankingCrumbs}
<h1>Highest-paying majors</h1>
<p class="lede">${majorPay.length} majors ranked by what graduates earn four years after a bachelor's degree, at the middle college offering each.</p>
${shareButton()}`,
      body: `
<h2>Every major, ranked by salary</h2>
<p class="note">Middle salary is the median across colleges offering the major, so one college's numbers can't set the ranking. Majors offered at fewer than five colleges are left out.</p>
<div class="table compact"><table>
<thead><tr><th><span class="sr-only">Rank</span></th><th>Major</th><th class="n st">Colleges</th><th class="n">Middle salary, year 4</th><th class="st">Top-paying college</th></tr></thead>
<tbody>${majorPay
        .map(
          ({ m, rows, med, top }, i) =>
            `<tr><td class="rank">${i + 1}</td><td><a href="${majorPath(m.major)}">${esc(m.major)}</a></td><td class="n st">${num(rows.length)}</td><td class="n">${money(
              med
            )}</td><td class="st"><a href="${schoolPath(top.s)}">${esc(top.s.name)}</a> <span class="muted">${money(top.pay)}</span></td></tr>`
        )
        .join("")}</tbody>
</table></div>
${majorRankFaq.html}
${cta("<strong>Same major, different college, different pay.</strong> Compare what a major pays at the colleges you're considering.")}
`,
      jsonLd: [breadcrumbLd([["Rankings", "/rankings/"], ["Highest-paying majors", "/rankings/highest-paying-majors/"]]), majorRankFaq.ld],
    })
  );

  const cheapestMajors = majorList.filter((m) => hasCheapest(m.major)).sort((a, b) => a.major.localeCompare(b.major));
  pages.set(
    "/rankings/",
    page({
      path: "/rankings/",
      title: "College Rankings by Cost, Salary and Value | Tuition Value",
      description: "College rankings built only from federal data: best value colleges, lowest net price, highest-paying majors, and the cheapest colleges for each major.",
      generatedAt,
      band: `<p class="eyebrow">Rankings</p>
<h1>College rankings</h1>
<p class="lede">Built only from federal price and salary data. No surveys, no reputation scores.</p>`,
      body: `
<h2>National rankings</h2>
<ul class="links rank-links">
<li><a href="/rankings/best-value-colleges/">Best value colleges</a> <span class="muted">Fewest years of pay to cover four years of net price</span></li>
<li><a href="/rankings/lowest-net-price-colleges/">Lowest net price colleges</a> <span class="muted">Lowest average price after aid</span></li>
<li><a href="/rankings/highest-paying-majors/">Highest-paying majors</a> <span class="muted">Every major by salary four years out</span></li>
<li><a href="/states/">Best value by state</a> <span class="muted">Every college in each state, compared</span></li>
</ul>
<h2>Cheapest colleges by major</h2>
<ul class="links">${cheapestMajors.map((m) => `<li><a href="${cheapestPath(m.major)}">${esc(m.major)}</a></li>`).join("")}</ul>
`,
      jsonLd: [breadcrumbLd([["Rankings", "/rankings/"]])],
    })
  );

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
  const urls = [...fixed, ...rest]
    .map(([p, freq, pri]) => `  <url><loc>${SITE}${p}</loc><lastmod>${lastmod}</lastmod><changefreq>${freq}</changefreq><priority>${pri}</priority></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
