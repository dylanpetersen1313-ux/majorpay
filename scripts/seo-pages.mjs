// Builds one static HTML page per college and per major from salaries.json,
// plus index pages and a sitemap. These exist so search engines (and people
// searching things like "rutgers computer science salary") land on a real
// page with the numbers on it, instead of an empty calculator.
//
// Pure functions: renderSite(data) returns a Map of "path/inside/dist" -> HTML.
// vite.config.js writes them out after the build.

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

// ---------- shared page shell ----------

const STYLE = `
:root{color-scheme:dark}
html{background-color:#0b2b20;background-image:radial-gradient(900px 620px at 88% -8%,rgba(29,107,78,.6),transparent 62%),radial-gradient(760px 560px at -10% 55%,rgba(29,107,78,.28),transparent 60%),linear-gradient(180deg,#0f3527 0%,#0b2b20 55%,#08231a 100%);min-height:100vh;box-sizing:border-box}
*,*::before,*::after{box-sizing:inherit}
body{font-family:Inter,-apple-system,"Segoe UI",Roboto,sans-serif;background:transparent;color:#fff;line-height:1.6;max-width:880px;margin:0 auto;padding:28px 20px 72px;-webkit-font-smoothing:antialiased}
h1,h2{font-family:Fraunces,Georgia,serif;font-weight:400;color:#fff}
h1{font-size:clamp(32px,5.6vw,50px);letter-spacing:-.02em;line-height:1.05;margin:0 0 10px}
h2{margin:44px 0 10px;font-size:23px;letter-spacing:-.01em}
p,li,td{color:rgba(255,255,255,.74);font-size:15px}
strong,b{color:#fff;font-weight:600}
a{color:#b6f0cd;text-underline-offset:3px;text-decoration-color:rgba(182,240,205,.4)}
a:hover{text-decoration-color:#b6f0cd}
.top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:40px;flex-wrap:wrap}
.logo{font-family:Fraunces,Georgia,serif;font-size:21px;color:#fff;text-decoration:none}
.logo em{color:#b6f0cd}
.nav{display:flex;gap:18px;align-items:center;font-size:14px}
.nav a{color:rgba(255,255,255,.75);text-decoration:none}
.nav a:hover{color:#fff}
.nav .cta{background:#b6f0cd;color:#0b2b20;font-weight:700;border-radius:999px;padding:7px 14px}
.nav .cta:hover{background:#fff;color:#0b2b20}
.crumbs{font-size:13px;color:rgba(255,255,255,.5);margin-bottom:14px}
.crumbs a{color:rgba(255,255,255,.65)}
.sub{color:rgba(255,255,255,.6);font-size:16px;margin:0}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:28px 0 8px}
.stat{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);border-radius:14px;padding:16px 18px}
.stat .v{font-family:Fraunces,Georgia,serif;font-size:30px;line-height:1.1;color:#fff;font-variant-numeric:tabular-nums}
.stat .v.mint{color:#b6f0cd}
.stat .l{font-size:13px;color:rgba(255,255,255,.55);margin-top:6px;line-height:1.35}
.scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{border-collapse:collapse;width:100%;margin:10px 0;font-variant-numeric:tabular-nums}
th{color:#fff;font-weight:500;font-size:13px;text-align:left;white-space:nowrap}
th,td{border-bottom:1px solid rgba(255,255,255,.1);padding:9px 14px 9px 0;vertical-align:top}
td.n,th.n{text-align:right;white-space:nowrap}
td.rank{color:rgba(255,255,255,.4);width:2.5em}
.muted{color:rgba(255,255,255,.4)}
.cta-box{margin:44px 0 0;border:1px solid rgba(182,240,205,.3);background:rgba(182,240,205,.06);border-radius:16px;padding:20px 22px}
.cta-box p{margin:0 0 12px;color:rgba(255,255,255,.8)}
.btn{display:inline-block;background:#fff;color:#0b2b20;font-weight:600;text-decoration:none;border-radius:999px;padding:10px 18px;font-size:15px}
.btn:hover{background:#b6f0cd}
.links{columns:2 220px;column-gap:28px;padding:0;list-style:none;margin:8px 0}
.links li{margin:0 0 6px;break-inside:avoid;font-size:14px}
.links .muted{font-size:13px}
.small{font-size:13px;color:rgba(255,255,255,.5)}
footer{margin-top:56px;padding-top:20px;border-top:1px solid rgba(255,255,255,.1)}
footer p{font-size:13px;color:rgba(255,255,255,.5);margin:6px 0}
footer a{color:rgba(255,255,255,.7)}
::selection{background:#b6f0cd;color:#0b2b20}
@media (max-width:600px){.st{display:none}th,th.n{white-space:normal}th,td{padding-right:10px}td.rank{width:1.8em}.stat .v{font-size:26px}}
`;

function page({ path, title, description, body, jsonLd = [], generatedAt }) {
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
<meta name="theme-color" content="#0b2b20">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;1,9..144,400&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${STYLE}</style>
${ld}
<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>
<script defer src="/_vercel/insights/script.js"></script>
</head>
<body>
<header class="top">
<a class="logo" href="/">Tuition <em>Value</em></a>
<nav class="nav"><a href="/colleges/">Colleges</a><a href="/majors/">Majors</a><a class="cta" href="/">Cost calculator</a></nav>
</header>
<main>
${body}
</main>
<footer>
<p>Salaries: U.S. Department of Education College Scorecard, median earnings four years after a bachelor's degree. Prices: IPEDS, ${esc(
    "projected to the current academic year"
  )}. Data file built ${esc(new Date(generatedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }))}.</p>
<p><a href="/methodology.html">Methodology</a> · <a href="/terms.html">Terms &amp; data disclaimer</a> · <a href="/privacy.html">Privacy</a> · Not affiliated with any school. Informational only, not financial advice.</p>
</footer>
</body>
</html>
`;
}

const breadcrumbLd = (items) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + path })),
});

// ---------- the site ----------

export function renderSite(data) {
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
    const annual = typicalAnnualCost(t);
    const programs = [...s.programs].filter((p) => p.earnings4yr != null).sort((a, b) => b.earnings4yr - a.earnings4yr);
    const isPublic = s.control === "Public";
    const where = `${s.city}, ${stateName(s.state)}`;
    const top = programs[0];
    const low = programs[programs.length - 1];
    const medianPay = programs.length ? median(programs.map((p) => p.earnings4yr)) : null;

    const stats = [];
    if (t?.netPriceAvg != null) stats.push([money(t.netPriceAvg), "Average net price per year, after grants and scholarships"]);
    if (isPublic && t?.inStateSticker != null) stats.push([money(t.inStateSticker), "In-state sticker price per year"]);
    if (isPublic && t?.outOfStateSticker != null && t.outOfStateSticker !== t.inStateSticker)
      stats.push([money(t.outOfStateSticker), "Out-of-state sticker price per year"]);
    if (!isPublic && t?.inStateSticker != null) stats.push([money(t.inStateSticker), "Sticker price per year"]);
    if (annual != null) stats.push([money(annual * 4), `Four years at ${t?.netPriceAvg != null ? "the average net price" : "that price"}`]);
    if (top) stats.push([money(top.earnings4yr), `Highest median salary: ${top.major}`, true]);

    const summary = [];
    if (programs.length) {
      summary.push(
        `${esc(s.name)} is a ${esc(s.control.toLowerCase())} college in ${esc(where)}. Federal data reports median salaries for ${
          programs.length
        } of its bachelor's programs, measured four years after graduation.`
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
          t.inStateSticker != null ? `, compared with a sticker price of ${money(isPublic ? t.inStateSticker : t.inStateSticker)}${isPublic ? " in-state" : ""}` : ""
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
        return `<tr><td>${majorLink(p.major)}</td><td class="n">${money(p.earnings4yr)}</td>${
          annual != null ? `<td class="n">${money(left)}</td>` : ""
        }</tr>`;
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

    const body = `
<p class="crumbs"><a href="/colleges/">Colleges</a> › <a href="/colleges/#${s.state.toLowerCase()}">${esc(stateName(s.state))}</a></p>
<h1>${esc(s.name)}</h1>
<p class="sub">${esc(where)} · ${esc(s.control)}${s.size ? ` · ${num(s.size)} undergraduates` : ""}</p>

${stats.length ? `<div class="stats">${stats.map(([v, l, mint]) => `<div class="stat"><div class="v${mint ? " mint" : ""}">${v}</div><div class="l">${esc(l)}</div></div>`).join("")}</div>` : ""}

${summary.map((p) => `<p>${p}</p>`).join("\n")}

${
  programs.length
    ? `<h2>Salary by major</h2>
<p class="small">Median annual earnings four years after graduation${
        annual != null ? `. "Salary minus yearly cost" subtracts the ${t?.netPriceAvg != null ? "average net price" : "yearly price"} (${money(annual)}).` : "."
      }</p>
<div class="scroll"><table>
<thead><tr><th>Major</th><th class="n">Salary, year 4</th>${annual != null ? `<th class="n">Salary minus yearly cost</th>` : ""}</tr></thead>
<tbody>${majorRows}</tbody>
</table></div>`
    : ""
}

${
  incomeRows && incomeRows.length
    ? `<h2>Cost by family income</h2>
<p class="small">Average net price, what families in each income bracket paid after grants and scholarships, ${priceYear} (estimated).${
        isPublic ? " These figures are for in-state students; out-of-state students at public schools usually pay more." : ""
      }</p>
<div class="scroll"><table>
<thead><tr><th>Family income</th><th class="n">Per year</th><th class="n">Four years</th></tr></thead>
<tbody>${incomeRows.join("")}</tbody>
</table></div>`
    : ""
}

<div class="cta-box">
<p><strong>See what ${esc(s.name)} would cost you.</strong> Add your residency and family income, then compare it with up to four other schools.</p>
<a class="btn" href="/">Open the cost calculator →</a>
</div>

${
  nearby.length
    ? `<h2>Other colleges in ${esc(stateName(s.state))}</h2>
<ul class="links">${nearby.map((o) => `<li><a href="${schoolPath(o)}">${esc(o.name)}</a></li>`).join("")}</ul>
<p class="small"><a href="/colleges/#${s.state.toLowerCase()}">All ${byState.get(s.state).length} colleges in ${esc(stateName(s.state))}</a></p>`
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
      },
      breadcrumbLd([
        ["Colleges", "/colleges/"],
        [s.name, path],
      ]),
    ];

    pages.set(path, page({ path, title: `${s.name}: Cost and Salary by Major | Tuition Value`, description, body, jsonLd, generatedAt }));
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
        return `<tr><td class="rank">${i + 1}</td><td><a href="${schoolPath(s)}">${esc(s.name)}</a></td><td class="st">${esc(s.state)}</td><td class="n">${money(pay)}</td><td class="n">${
          annual != null ? money(annual) : '<span class="muted">n/a</span>'
        }</td></tr>`;
      })
      .join("");

    const description = `${m.major} salary by college: median pay four years after graduation at ${rows.length} schools, from ${money(lo.pay)} to ${money(
      hi.pay
    )}, with yearly net price. Federal College Scorecard data.`;

    const body = `
<p class="crumbs"><a href="/majors/">Majors</a></p>
<h1>${esc(m.major)}: salary by college</h1>
<p class="sub">Median earnings four years after a bachelor's degree, at ${rows.length} colleges</p>

<div class="stats">
<div class="stat"><div class="v mint">${money(hi.pay)}</div><div class="l">Highest: ${esc(hi.s.name)}</div></div>
<div class="stat"><div class="v">${money(med)}</div><div class="l">Middle college</div></div>
<div class="stat"><div class="v">${money(lo.pay)}</div><div class="l">Lowest: ${esc(lo.s.name)}</div></div>
<div class="stat"><div class="v">${num(rows.length)}</div><div class="l">Colleges with salary data</div></div>
</div>

<p>Four years after graduating, ${esc(m.major)} graduates at the middle college in the federal data earned ${money(med)} a year. The gap between the
highest-paying college, <a href="${schoolPath(hi.s)}">${esc(hi.s.name)}</a> (${money(hi.pay)}), and the lowest, <a href="${schoolPath(lo.s)}">${esc(
      lo.s.name
    )}</a> (${money(lo.pay)}), is ${money(hi.pay - lo.pay)}. Where you study changes what the same degree pays, and so does what you pay to get it.</p>

<h2>Every college, ranked by salary</h2>
<p class="small">Yearly cost is the average net price after grants and scholarships. Pick your income in the calculator for a closer estimate.</p>
<div class="scroll"><table>
<thead><tr><th></th><th>College</th><th class="st">State</th><th class="n">Salary, year 4</th><th class="n">Yearly cost</th></tr></thead>
<tbody>${tableRows}</tbody>
</table></div>

<div class="cta-box">
<p><strong>Compare ${esc(m.major)} at the schools you're considering.</strong> See the price for your family's income, side by side.</p>
<a class="btn" href="/">Open the cost calculator →</a>
</div>

<p class="small" style="margin-top:28px"><a href="/majors/">All ${majorList.length} majors</a></p>
`;

    const jsonLd = [
      breadcrumbLd([
        ["Majors", "/majors/"],
        [m.major, path],
      ]),
    ];
    pages.set(path, page({ path, title: `${m.major} Salary by College | Tuition Value`, description, body, jsonLd, generatedAt }));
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
      body: `
<h1>Colleges</h1>
<p class="sub">Colleges with federal salary data, by state. Each page shows the price and the median salary for every major.</p>
<p class="small" style="margin-top:18px">${states.map((st) => `<a href="#${st.toLowerCase()}">${esc(st)}</a>`).join(" · ")}</p>
${states
  .map(
    (st) => `<h2 id="${st.toLowerCase()}">${esc(stateName(st))} <span class="muted" style="font-size:15px">${byState.get(st).length}</span></h2>
<ul class="links">${byState
      .get(st)
      .map((s) => `<li><a href="${schoolPath(s)}">${esc(s.name)}</a> <span class="muted">${esc(s.city)}</span></li>`)
      .join("")}</ul>`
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
      body: `
<h1>Majors</h1>
<p class="sub">${majorList.length} majors offered at five or more colleges. Each page ranks every college by what its graduates earn four years out.</p>
<div class="scroll"><table>
<thead><tr><th>Major</th><th class="n">Colleges</th><th class="n">Middle salary, year 4</th></tr></thead>
<tbody>${majorsAlpha
        .map((m) => {
          const pays = schoolsByMajor.get(m.major).map((r) => r.pay);
          return `<tr><td><a href="${majorPath(m.major)}">${esc(m.major)}</a></td><td class="n">${num(pays.length)}</td><td class="n">${money(median(pays))}</td></tr>`;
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
