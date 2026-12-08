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

const money = (n) => (n == null ? null : `$${Math.round(n).toLocaleString("en-US")}`);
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
<nav class="nav" aria-label="Main"><a href="/colleges/">Colleges</a><a class="wide" href="/majors/">Majors</a><a class="wide" href="/methodology.html">Methodology</a><a class="nav-cta" href="/#calculator"><span class="long">Open calculator</span><span class="short">Calculator</span></a></nav>
</header>`;
}

export function siteFooter(generatedAt) {
  const built = generatedAt
    ? ` Data file built ${new Date(generatedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}.`
    : "";
  return `<footer class="site-footer">
<div class="wrap">
<div class="foot-grid">
<div class="foot-about"><a class="logo" href="/"><b>Tuition</b><span>Value</span></a><p>What college costs and what it pays, school by school and major by major, from U.S. Department of Education data.</p></div>
<div class="foot-cols">
<div><p>Explore</p><ul><li><a href="/calculator/">Cost calculator</a></li><li><a href="/colleges/">Colleges</a></li><li><a href="/majors/">Majors</a></li></ul></div>
<div><p>About the data</p><ul><li><a href="/methodology.html">Methodology</a></li><li><a href="/terms.html">Terms &amp; data disclaimer</a></li><li><a href="/privacy.html">Privacy</a></li></ul></div>
<div><p>Contact</p><ul><li><a href="mailto:tuitionvalue@gmail.com">tuitionvalue@gmail.com</a></li><li><a href="https://www.tiktok.com/@tuitionvalue" target="_blank" rel="noopener noreferrer">TikTok @tuitionvalue</a></li></ul></div>
</div>
</div>
<p class="fine">Data: U.S. Dept. of Education College Scorecard (earnings) and IPEDS (prices).${built} Not affiliated with the Dept. of Education or any school listed. Informational only, not financial or career advice. Individual pay varies a lot.</p>
</div>
</footer>`;
}

function page({ path, title, description, band, body, jsonLd = [], generatedAt, image }) {
  const url = SITE + path;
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
${image ? `<meta property="og:image" content="${esc(image.src)}">\n<meta name="twitter:card" content="summary_large_image">` : `<meta name="twitter:card" content="summary">`}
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

const cta = (text, href = "/#calculator") => `<div class="cta"><p>${text}</p><a class="btn" href="${href}">Open the calculator</a></div>`;

// Share button for the top of college and major pages. Phones get the
// system share sheet; desktops copy the page's link. Script: SHARE_SCRIPT.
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
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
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

    const band = `<div class="hero-grid${img ? " has-photo" : ""}">
<div>
<p class="crumbs"><a href="/colleges/">Colleges</a> › <a href="/colleges/#${s.state.toLowerCase()}">${esc(stateName(s.state))}</a></p>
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

${cta(`<strong>See what ${esc(s.name)} would cost you.</strong> Add your residency and family income, then compare it with up to four other schools.`, `/?t=${encodeURIComponent(s.id)}#calculator`)}

${
  nearby.length
    ? `<h2>Other colleges in ${esc(stateName(s.state))}</h2>
<ul class="links">${nearby.map((o) => `<li><a href="${schoolPath(o)}">${esc(o.name)}</a></li>`).join("")}</ul>
<p class="note"><a href="/colleges/#${s.state.toLowerCase()}">All ${byState.get(s.state).length} colleges in ${esc(stateName(s.state))}</a></p>`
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
        [s.name, path],
      ]),
    ];

    pages.set(path, page({ path, title: `${s.name}: Cost and Salary by Major | Tuition Value`, description, band, body, jsonLd, generatedAt, image: img }));
  }

  // ----- one page per major -----
  const schoolsByMajor = new Map(majorList.map((m) => [m.major, []]));
  for (const s of schools)
    for (const p of s.programs) if (p.earnings4yr != null && schoolsByMajor.has(p.major)) schoolsByMajor.get(p.major).push({ s, pay: p.earnings4yr });

  for (const m of majorList) {
    const rows = schoolsByMajor.get(m.major).sort((a, b) => b.pay - a.pay);
    if (!rows.length) continue;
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

${cta(`<strong>Compare ${esc(m.major)} at the schools you're considering.</strong> See the price for your family's income, side by side.`)}

<p class="note" style="margin-top:24px"><a href="/majors/">All ${majorList.length} majors</a></p>
`;

    const jsonLd = [
      breadcrumbLd([
        ["Majors", "/majors/"],
        [m.major, path],
      ]),
    ];
    pages.set(path, page({ path, title: `${m.major} Salary by College | Tuition Value`, description, band, body, jsonLd, generatedAt }));
  }

  // ----- index pages -----
  const states = [...byState.keys()].sort((a, b) => stateName(a).localeCompare(stateName(b)));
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
      .join("")}</ul></section>`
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
