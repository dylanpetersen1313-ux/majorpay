import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowRight } from "lucide-react";
import stats from "virtual:landing-stats";
import SiteNav from "../components/SiteNav";
import Footer from "../components/Footer";
import { CalculatorCard, CalculatorSkeleton } from "../components/Calculator";
import { SalaryDataProvider, useSalaryData, useSalaryDataStatus } from "../lib/SalaryDataContext";
import SearchSelect from "../components/SearchSelect";
import { formatMoney } from "../lib/format";
import { CONTACT_EMAIL, TIKTOK_HANDLE, TIKTOK_URL } from "../lib/contact";

const EASE = [0.22, 1, 0.36, 1];
const fmt = (n) => n.toLocaleString("en-US");
const compact = (n) => `$${Math.round(n / 1000)}K`;

// Gentle fade-up as a block scrolls into view. Nothing else moves.
function Reveal({ children, delay = 0, className = "" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, ease: EASE, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const sectionTitle = "text-[28px] sm:text-[36px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink";
const eyebrow = "text-sm font-medium text-green";
const textLink = "font-medium text-green underline underline-offset-4 decoration-green/30 hover:decoration-green transition-colors";

/* ------------------------------------------------------------------ */
/* Top: headline on the brand gradient, calculator overlapping below    */
/* ------------------------------------------------------------------ */

function CalculatorLoader() {
  const { ready, error } = useSalaryDataStatus();
  return ready ? <CalculatorCard /> : <CalculatorSkeleton error={!!error} />;
}

function Hero() {
  return (
    <>
      <section className="on-dark relative bg-forest-gradient text-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-28 sm:pt-36 pb-32 sm:pb-40">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}>
            <h1 className="text-[40px] sm:text-[60px] font-semibold leading-[1.03] tracking-[-0.045em] max-w-3xl">
              Know the price.
              <br />
              <span className="text-mint">Know the payoff.</span>
            </h1>
            <p className="mt-6 text-lg text-white/75 max-w-xl leading-relaxed">
              See what a degree costs at a U.S. college and what graduates of that program earn four years later. Compare up to five options side
              by side.
            </p>
            <p className="mt-5 text-sm text-white/50">Free. No sign-up. U.S. Department of Education data.</p>
          </motion.div>
        </div>
      </section>

      <section id="calculator" className="relative px-5 sm:px-8 scroll-mt-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.15 }}
          className="max-w-6xl mx-auto -mt-24 sm:-mt-28 relative"
        >
          <CalculatorLoader />
          <a
            href="#data"
            className="pulse-attn group mt-5 inline-flex items-center gap-2 rounded-lg border border-line-strong bg-paper px-4 py-2.5 text-[15px] font-semibold text-forest hover:border-forest/40 hover:bg-canvas-2 transition-colors"
          >
            About the data
            <ArrowDown size={16} className="transition-transform group-hover:translate-y-0.5" />
          </a>
        </motion.div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Chart: same major, very different pay                               */
/* ------------------------------------------------------------------ */

// Salary spread for one major across colleges: low / median / high plus a
// histogram in $10k bins. Same rules as the build-time version in vite.config.js.
function spreadFor(schools, major) {
  const rows = [];
  for (const s of schools)
    for (const p of s.programs) if (p.major === major && p.earnings4yr != null) rows.push({ pay: p.earnings4yr, name: s.name });
  if (!rows.length) return null;
  rows.sort((a, b) => a.pay - b.pay);
  const pays = rows.map((r) => r.pay);
  const m = Math.floor(pays.length / 2);
  const median = Math.round(pays.length % 2 ? pays[m] : (pays[m - 1] + pays[m]) / 2);
  const size = 10000;
  const lo = Math.floor(pays[0] / size) * size;
  const hi = Math.ceil((pays.at(-1) + 1) / size) * size;
  const bins = [];
  for (let x = lo; x < hi; x += size) bins.push({ from: x, to: x + size, count: 0 });
  for (const v of pays) bins[Math.floor((v - lo) / size)].count++;
  return { major, schools: rows.length, min: pays[0], max: pays.at(-1), median, minName: rows[0].name, maxName: rows.at(-1).name, bins };
}

// Round axis steps so small and large majors both get readable gridlines.
const niceStep = (max, steps, most) => steps.find((s) => Math.ceil(max / s) <= most) ?? steps.at(-1);

function SalaryHistogram({ spread }) {
  const { bins, median, major, schools } = spread;
  const lo = bins[0].from;
  const hi = bins[bins.length - 1].to;
  const pos = (x) => ((x - lo) / (hi - lo)) * 100;
  const maxCount = Math.max(...bins.map((b) => b.count));
  const yStep = niceStep(maxCount, [1, 2, 5, 10, 20, 25, 50, 100], 4);
  const yMax = Math.ceil(maxCount / yStep) * yStep;
  const gridlines = [];
  for (let g = yStep; g <= yMax; g += yStep) gridlines.push(g);
  const xStep = niceStep(hi - lo, [10000, 20000, 25000, 50000, 100000], 6);
  const ticks = [];
  for (let x = Math.ceil(lo / xStep) * xStep; x <= hi; x += xStep) ticks.push(x);
  const [hover, setHover] = useState(null);
  const medianRight = pos(median) > 50;

  return (
    <figure>
      <figcaption>
        <p className="text-[15px] font-semibold text-ink">{major}: median salary four years after graduation, by college</p>
        <p className="mt-1 text-sm text-muted">
          Each bar counts the colleges whose graduates' median falls in a $10,000 range. {fmt(schools)} {schools === 1 ? "college" : "colleges"}.
        </p>
      </figcaption>

      <div className="mt-12 grid grid-cols-[2rem_1fr] gap-2">
        {/* y-axis labels */}
        <div className="relative h-56 sm:h-64 text-[11px] text-muted tabular" aria-hidden="true">
          {gridlines.map((g) => (
            <span key={g} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(g / yMax) * 100}%` }}>
              {g}
            </span>
          ))}
          <span className="absolute right-0 bottom-0 translate-y-1/2">0</span>
        </div>

        <div>
          <div className="relative h-56 sm:h-64 border-b border-ink/25" onMouseLeave={() => setHover(null)}>
            {gridlines.map((g) => (
              <div key={g} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(g / yMax) * 100}%` }} aria-hidden="true" />
            ))}

            {/* median marker */}
            <div className="absolute top-0 bottom-0 border-l border-ink/50 pointer-events-none" style={{ left: `${pos(median)}%` }} aria-hidden="true">
              <span
                className={`absolute -top-6 whitespace-nowrap text-xs font-medium text-ink ${medianRight ? "right-1" : "left-1"}`}
              >
                Median {formatMoney(median)}
              </span>
            </div>

            <div className="absolute inset-0 grid items-end" style={{ gridTemplateColumns: `repeat(${bins.length}, minmax(0, 1fr))` }}>
              {bins.map((b, i) => (
                <div key={b.from} className="relative h-full flex items-end justify-center px-px" onMouseEnter={() => setHover(i)}>
                  {b.count > 0 && (
                    <div
                      className={`w-full max-w-[24px] rounded-t-[4px] transition-[height,background-color] duration-300 ${hover === i ? "bg-forest" : "bg-green"}`}
                      style={{ height: `max(3px, ${(b.count / yMax) * 100}%)` }}
                    />
                  )}
                </div>
              ))}
            </div>

            {hover != null && bins[hover] && (
              <div
                className="absolute z-10 -translate-x-1/2 pointer-events-none rounded-md bg-ink text-white px-2.5 py-1.5 text-xs shadow-lg whitespace-nowrap"
                style={{
                  left: `clamp(70px, ${pos(bins[hover].from + 5000)}%, calc(100% - 70px))`,
                  bottom: `calc(${(bins[hover].count / yMax) * 100}% + 10px)`,
                }}
              >
                <span className="font-medium">
                  {compact(bins[hover].from)}–{compact(bins[hover].to)}
                </span>
                <span className="text-white/70">
                  {" "}
                  · {bins[hover].count} {bins[hover].count === 1 ? "college" : "colleges"}
                </span>
              </div>
            )}
          </div>

          {/* x-axis */}
          <div className="relative h-6 mt-2 text-[11px] text-muted tabular" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} className="absolute -translate-x-1/2" style={{ left: `${pos(t)}%` }}>
                {compact(t)}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Same data as a table for screen readers */}
      <div className="sr-only">
        <table>
          <caption>Number of colleges by {major} median salary range</caption>
          <thead>
            <tr>
              <th>Salary range</th>
              <th>Colleges</th>
            </tr>
          </thead>
          <tbody>
            {bins.map((b) => (
              <tr key={b.from}>
                <td>
                  {formatMoney(b.from)} to {formatMoney(b.to)}
                </td>
                <td>{b.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function Spread() {
  const data = useSalaryData();
  const [major, setMajor] = useState(stats.spread.major);
  // Until the full data file arrives, show the build-time numbers for the default major.
  const spread = useMemo(() => (data ? spreadFor(data.schools, major) : null) ?? { ...stats.spread, minName: null, maxName: null }, [data, major]);
  const majorOptions = useMemo(
    () => (data ? [...data.topMajors].map((m) => m.major).sort((a, b) => a.localeCompare(b)).map((m) => ({ id: m, label: m })) : []),
    [data]
  );
  const figures = [
    ["Lowest", spread.min, spread.minName],
    ["Median", spread.median, null],
    ["Highest", spread.max, spread.maxName],
  ];
  return (
    <section className="bg-paper border-y border-line">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-24 sm:py-32">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr] lg:gap-20 items-end">
          <Reveal>
            <p className={eyebrow}>Why the school matters</p>
            <h2 className={`mt-3 ${sectionTitle} max-w-md`}>Same major. Very different paychecks.</h2>
            <p className="mt-5 text-ink-2 leading-relaxed max-w-md">
              Four years after graduating, {spread.major} graduates' median pay ranges from {formatMoney(spread.min)} to {formatMoney(spread.max)}{" "}
              depending on the college.
            </p>
            <div className="mt-6 max-w-sm">
              <label htmlFor="spread-major" className="block text-[13px] font-medium text-ink-2 mb-1.5">
                Try another major
              </label>
              <SearchSelect
                id="spread-major"
                options={majorOptions}
                value={major}
                onSelect={setMajor}
                placeholder={data ? "Search majors" : "Loading majors…"}
                disabled={!data}
              />
            </div>
          </Reveal>
          <Reveal delay={0.05}>
            <dl className="grid grid-cols-3 border-y border-line divide-x divide-line" aria-live="polite">
              {figures.map(([name, value, who]) => (
                <div key={name} className="py-5 px-3 sm:px-5 first:pl-0">
                  <dt className="text-xs sm:text-[13px] text-muted">
                    {name}
                    <span className="hidden sm:inline"> college</span>
                  </dt>
                  <dd className="mt-1.5 text-[19px] sm:text-[28px] font-semibold tracking-[-0.03em] text-ink tabular">{formatMoney(value)}</dd>
                  {who && <dd className="mt-1 text-xs sm:text-[13px] text-ink-2 leading-snug">{who}</dd>}
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        <Reveal className="mt-16">
          <SalaryHistogram spread={spread} />
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Our data and methodology: directly under the calculator              */
/* ------------------------------------------------------------------ */

const SCORECARD_URL = "https://collegescorecard.ed.gov/data/";
const IPEDS_URL = "https://nces.ed.gov/ipeds/";

const extLink = (href, text) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={textLink}>
    {text}
  </a>
);

// Each figure, where it comes from, and how much of it is ours.
const LEDGER = [
  {
    measure: "Salary",
    kind: "Reported federal data",
    source: extLink(SCORECARD_URL, "College Scorecard"),
    body: "Median earnings of a college's graduates in one major, four years after graduating. Measured from IRS tax records, not surveys or school reports.",
  },
  {
    measure: "Price",
    kind: "Federal data, projected to 2026–27",
    source: extLink(IPEDS_URL, "IPEDS"),
    body: "Sticker price and net price (what families paid after grants), by income. Federal price data is released with a delay, so we project each school's reported prices to 2026–27 using its own past increases.",
  },
];



function Methodology() {
  return (
    <>
      <section id="data" className="bg-canvas scroll-mt-16" aria-labelledby="methodology-title">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-20 sm:pt-28 pb-20 sm:pb-24">
          <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:items-end">
            <div>
              <p className={eyebrow}>Our data and methodology</p>
              <h2 id="methodology-title" className={`mt-3 ${sectionTitle} max-w-md`}>
                Where the numbers come from.
              </h2>
            </div>
            <p className="text-ink-2 leading-relaxed max-w-xl">
              Two U.S. Department of Education datasets, with the same definitions for every college, and the same arithmetic applied to all of
              them.
            </p>
          </Reveal>

          <Reveal className="mt-12">
            <dl className="border-t border-ink/80">
              {LEDGER.map(({ measure, kind, source, body }) => (
                <div key={measure} className="grid gap-2 lg:grid-cols-[15rem_1fr_12rem] lg:gap-10 py-6 border-b border-line">
                  <dt>
                    <span className="block text-[17px] font-semibold tracking-[-0.015em] text-ink">{measure}</span>
                    <span className="mt-1 block text-[12.5px] font-medium text-muted">{kind}</span>
                  </dt>
                  <dd className="text-ink-2 leading-relaxed text-[15.5px] max-w-[60ch]">{body}</dd>
                  <dd className="text-[14px] text-muted lg:pt-0.5">{source}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      <section className="on-dark relative bg-forest-gradient text-white" aria-labelledby="google-title">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-24 grid gap-10 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
          <Reveal>
            <h2 id="google-title" className="text-[28px] sm:text-[36px] font-semibold leading-[1.1] tracking-[-0.03em] max-w-md">
              Why not just Google it?
            </h2>
          </Reveal>
          <Reveal delay={0.05} className="space-y-5 text-[16px] leading-relaxed text-white/70 max-w-[62ch]">
            <p>
              Search a school's cost and you usually get its sticker price, often for a different year than the next school you look up. Sticker
              price is what almost nobody on aid pays. What a family actually pays depends on income, and that net price is rarely easy to find
              school by school.
            </p>
            <p>
              Search "average salary for [major] at [school]" and you get numbers from self-reported salary sites, school marketing pages and
              articles, each measured differently: different years after graduation, different definitions of "graduate," often no sample size at
              all. Two of those numbers can't be fairly compared.
            </p>
            <p className="text-white">
              Here, every salary is the same federal tax-record measure, four years out, for every school and major. Every cost is the same IPEDS
              price data, and when you give an income it's the net price families in that bracket actually paid. The math is identical for every
              result, so you're comparing like with like.
            </p>
          </Reveal>
        </div>
      </section>

    </>
  );
}

/* ------------------------------------------------------------------ */
/* Closing band                                                         */
/* ------------------------------------------------------------------ */

function FinalCta() {
  return (
    <section className="on-dark relative bg-forest-gradient text-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-24 sm:py-28 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <Reveal>
          <h2 className="text-[32px] sm:text-[44px] font-semibold leading-[1.06] tracking-[-0.04em] max-w-xl">Run the numbers before you sign anything.</h2>
          <p className="mt-5 text-white/70 max-w-lg leading-relaxed">
            The typical college in our data has an average net price of {formatMoney(stats.medianNetPrice)} a year. See what yours costs, and what it
            pays.
          </p>
        </Reveal>
        <Reveal delay={0.05} className="lg:justify-self-end">
          <a
            href="#calculator"
            className="group inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-[15px] font-semibold text-forest hover:bg-mint transition-colors"
          >
            Open the calculator
            <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" />
          </a>
          <p className="mt-5 text-sm text-white/55">
            Questions? Email{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-white">
              {CONTACT_EMAIL}
            </a>{" "}
            or find us on TikTok at{" "}
            <a
              href={TIKTOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-white"
            >
              {TIKTOK_HANDLE}
            </a>
            .
          </p>
        </Reveal>
      </div>
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="border-t border-white/10" />
      </div>
    </section>
  );
}

export default function Landing() {
  return (
    <div className="bg-canvas">
      <SiteNav overlay cta="#calculator" />
      <main>
        <SalaryDataProvider>
          <Hero />
          <Methodology />
          <Spread />
        </SalaryDataProvider>
        <FinalCta />
      </main>
      <Footer generatedAt={stats.generatedAt} showCredit={false} />
    </div>
  );
}
