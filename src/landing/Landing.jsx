import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import stats from "virtual:landing-stats";
import SiteNav from "../components/SiteNav";
import Footer from "../components/Footer";
import { CalculatorCard, CalculatorSkeleton } from "../components/Calculator";
import { SalaryDataProvider, useSalaryDataStatus } from "../lib/SalaryDataContext";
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
          <SalaryDataProvider>
            <CalculatorLoader />
          </SalaryDataProvider>
        </motion.div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                         */
/* ------------------------------------------------------------------ */

const STEPS = [
  ["Choose a college and a major", "Search any of the colleges in the federal data, then pick from the majors that school reports salaries for."],
  [
    "Add what changes the price",
    "Residency and family income turn the sticker price into an estimate of what families like yours actually paid after grants and scholarships.",
  ],
  ["Compare up to five", "Add other schools or majors and see salary, yearly cost, and total cost lined up in one table."],
];

function HowItWorks() {
  return (
    <section className="bg-canvas">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-24 sm:py-32 grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
        <Reveal>
          <p className={eyebrow}>How it works</p>
          <h2 className={`mt-3 ${sectionTitle} max-w-md`}>A college decision, priced out in a minute.</h2>
          <p className="mt-5 text-ink-2 leading-relaxed max-w-md">
            Tuition Value puts two federal numbers side by side: what a school costs, and what its graduates in a given major earn. It covers{" "}
            {fmt(stats.majorCount)} majors.
          </p>
        </Reveal>
        <Reveal delay={0.05}>
          <ol className="border-t border-line">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-2 py-6 border-b border-line">
                <span className="text-sm font-medium text-muted tabular pt-0.5">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="text-lg font-semibold tracking-[-0.015em] text-ink">{title}</h3>
                  <p className="mt-1.5 text-ink-2 leading-relaxed">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Chart: same major, very different pay                               */
/* ------------------------------------------------------------------ */

function SalaryHistogram({ spread }) {
  const { bins, median, major, schools } = spread;
  const lo = bins[0].from;
  const hi = bins[bins.length - 1].to;
  const pos = (x) => ((x - lo) / (hi - lo)) * 100;
  const maxCount = Math.max(...bins.map((b) => b.count));
  const yMax = Math.ceil(maxCount / 25) * 25;
  const gridlines = [yMax / 3, (2 * yMax) / 3, yMax].map(Math.round);
  const ticks = [];
  for (let x = Math.ceil(lo / 50000) * 50000; x <= hi; x += 50000) ticks.push(x);
  const [hover, setHover] = useState(null);

  return (
    <figure>
      <figcaption>
        <p className="text-[15px] font-semibold text-ink">{major}: median salary four years after graduation, by college</p>
        <p className="mt-1 text-sm text-muted">
          Each bar counts the colleges whose graduates' median falls in a $10,000 range. {fmt(schools)} colleges.
        </p>
      </figcaption>

      <div className="mt-8 grid grid-cols-[2rem_1fr] gap-2">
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
              <span className="absolute top-0 left-2 whitespace-nowrap text-xs font-medium text-ink bg-paper/90 pr-1">Median {formatMoney(median)}</span>
            </div>

            <div className="absolute inset-0 grid items-end" style={{ gridTemplateColumns: `repeat(${bins.length}, minmax(0, 1fr))` }}>
              {bins.map((b, i) => (
                <div key={b.from} className="relative h-full flex items-end justify-center px-px" onMouseEnter={() => setHover(i)}>
                  {b.count > 0 && (
                    <div
                      className={`w-full max-w-[24px] rounded-t-[4px] transition-colors ${hover === i ? "bg-forest" : "bg-green"}`}
                      style={{ height: `max(3px, ${(b.count / yMax) * 100}%)` }}
                    />
                  )}
                </div>
              ))}
            </div>

            {hover != null && (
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
  const { spread } = stats;
  const figures = [
    ["Lowest college", spread.min],
    ["Median college", spread.median],
    ["Highest college", spread.max],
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
              depending on the college. What you pay to get there varies just as much.
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <dl className="grid grid-cols-3 border-y border-line divide-x divide-line">
              {figures.map(([name, value]) => (
                <div key={name} className="py-5 px-3 sm:px-5 first:pl-0">
                  <dt className="text-xs sm:text-[13px] text-muted">{name}</dt>
                  <dd className="mt-1.5 text-[19px] sm:text-[28px] font-semibold tracking-[-0.03em] text-ink">{formatMoney(value)}</dd>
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
/* Where the numbers come from                                          */
/* ------------------------------------------------------------------ */

const SOURCES = [
  [
    "Salaries",
    "Median earnings four years after a bachelor's degree, from the College Scorecard. The Department of Education measures them with IRS tax records, so they are not self-reported.",
  ],
  [
    "Prices",
    "Sticker price, average net price, and net price by family income, from IPEDS, the federal survey every college that takes federal aid must answer.",
  ],
  ["Missing data", "When the government withholds a number to protect privacy, we leave it out. We never estimate or fill in a salary."],
  ["Independence", "Tuition Value is free, needs no account, and is not paid by or affiliated with any school."],
];

function Sources() {
  return (
    <section className="bg-canvas">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-24 sm:py-32 grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
        <Reveal>
          <p className={eyebrow}>The data</p>
          <h2 className={`mt-3 ${sectionTitle} max-w-md`}>Where the numbers come from.</h2>
          <p className="mt-5 text-ink-2 leading-relaxed max-w-md">
            Every figure comes from the U.S. Department of Education and is calculated the same way for every school, so comparisons are fair.
          </p>
          <div className="mt-6 flex flex-col items-start gap-2.5 text-[15px]">
            <a href="/methodology.html" className={textLink}>
              Read the full methodology
            </a>
            <a href="/colleges/" className={textLink}>
              Browse colleges
            </a>
            <a href="/majors/" className={textLink}>
              Browse majors
            </a>
          </div>
        </Reveal>
        <Reveal delay={0.05}>
          <dl className="border-t border-line">
            {SOURCES.map(([term, body]) => (
              <div key={term} className="grid sm:grid-cols-[9rem_1fr] gap-1 sm:gap-6 py-6 border-b border-line">
                <dt className="font-semibold text-ink">{term}</dt>
                <dd className="text-ink-2 leading-relaxed">{body}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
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
        <Hero />
        <HowItWorks />
        <Spread />
        <Sources />
        <FinalCta />
      </main>
      <Footer generatedAt={stats.generatedAt} showCredit={false} />
    </div>
  );
}
