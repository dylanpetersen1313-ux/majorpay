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
/* Our data and methodology: directly under the calculator              */
/* ------------------------------------------------------------------ */

const SCORECARD_URL = "https://collegescorecard.ed.gov/data/";
const IPEDS_URL = "https://nces.ed.gov/ipeds/";

// How much each figure can be trusted, said plainly next to it.
const KIND = {
  reported: { label: "Reported federal data", dot: "bg-green" },
  estimate: { label: "Our estimate, from federal data", dot: "bg-cost" },
  calculated: { label: "Our calculation", dot: "bg-ink" },
  excluded: { label: "Not applied yet", dot: "border border-muted bg-transparent" },
};

const extLink = (href, text) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={textLink}>
    {text}
  </a>
);

const LEDGER = [
  {
    measure: "Salary",
    kind: "reported",
    source: <>U.S. Department of Education, {extLink(SCORECARD_URL, "College Scorecard")}</>,
    body: (
      <>
        Median annual earnings of a school's bachelor's graduates in one specific major, measured in the fourth year after they finished. The
        Department of Education matches graduates to IRS tax records, so the figure is not self-reported and not supplied by the college. It
        counts graduates who received federal financial aid and who were working and not enrolled in school that year. The median is the
        middle graduate, so a handful of very high earners can't pull it up.
      </>
    ),
  },
  {
    measure: "Sticker and net price",
    kind: "reported",
    source: <>National Center for Education Statistics, {extLink(IPEDS_URL, "IPEDS")}</>,
    body: (
      <>
        IPEDS is the survey every college that takes part in federal student aid programs is required to complete, using the same definitions
        for every school. It supplies the published price (tuition, fees, room and board, in-state and out-of-state) and the net price: what
        full-time first-year students on financial aid paid after grants and scholarships, overall and by family income bracket.
      </>
    ),
  },
  {
    measure: "Prices for 2026–27",
    kind: "estimate",
    source: "Projected from each school's IPEDS history",
    body: (
      <>
        Federal price data is published with a lag, so the newest year isn't out yet. We project each school's prices forward using that
        school's own historical rate of increase in IPEDS. These are estimates, and the calculator notes it under every result.
      </>
    ),
  },
  {
    measure: "Four-year cost and salary minus yearly cost",
    kind: "calculated",
    source: "Same formula for every school",
    body: (
      <>
        Four-year cost is the yearly price you select times four. The comparison figure subtracts one year's share of that cost from the
        year-four salary. If you choose out-of-state at a public college with an income bracket, we add the school's out-of-state premium,
        because the income-based figures describe in-state students.
      </>
    ),
  },
  {
    measure: "Taxes",
    kind: "excluded",
    source: "Salaries are shown before tax",
    body: (
      <>
        Federal, state and payroll taxes take a real share of a paycheck, and state income tax varies widely: some states have none. Two
        identical salaries can leave graduates with different take-home pay. The calculator does not estimate taxes yet, so read every salary as
        gross income.
      </>
    ),
  },
  {
    measure: "Local cost of living",
    kind: "excluded",
    source: "Salaries are not adjusted for location",
    body: (
      <>
        $80,000 covers rent, food and transportation more comfortably in some cities than in others. The Scorecard records where graduates
        studied, not where they now live and work, and we don't adjust for local prices. If you expect to live somewhere expensive, the same
        salary will stretch less.
      </>
    ),
  },
];

function KindLabel({ kind }) {
  const k = KIND[kind];
  return (
    <span className="inline-flex items-center gap-2 text-[12.5px] font-medium text-ink-2">
      <span aria-hidden="true" className={`size-2 rounded-full ${k.dot}`} />
      {k.label}
    </span>
  );
}

const GOOGLE_POINTS = [
  [
    "Different numbers measure different things",
    "One salary figure may describe all alumni, another only recent graduates, another a single survey year. Some include bonuses or graduate degrees and some don't. Two numbers built on different definitions can't be compared directly.",
  ],
  [
    "Many figures are old or rest on small samples",
    "A salary quoted in an article or a profile may be several years old, or come from a few hundred people who chose to answer a survey. People who reply aren't always typical of everyone who graduated.",
  ],
  [
    "An average isn't what a typical graduate earns",
    "A few very high earners can lift an average well above what most graduates make. A school's own figure may also cover only graduates who responded or who found full-time work.",
  ],
  [
    "Gross pay isn't spending power",
    "A headline salary says nothing about taxes or about what things cost where the graduate lives. That's true of our salaries too, which is why we say so above rather than leaving it out.",
  ],
  [
    "Mismatched numbers lead to wrong conclusions",
    "Put one school's recent self-reported average next to another's older all-alumni median and the gap between them may say more about the data than about the schools.",
  ],
];

const LIMITS = [
  [
    "The data is a few years behind",
    "The salaries describe students who finished in 2017–18 and 2018–19, with earnings measured in 2022 and 2023 and adjusted to 2024 dollars. Job markets change.",
  ],
  [
    "Only federal aid recipients are counted",
    "Graduates who never received federal aid aren't in the earnings data. At colleges where few students use it, the median describes a smaller group.",
  ],
  [
    "Graduate students drop out of the data",
    "Anyone enrolled in school in the measurement year is excluded, which affects majors where many go on to medical, law or doctoral programs.",
  ],
  [
    "Some numbers are withheld",
    "The government suppresses earnings for programs with too few graduates, to protect privacy. We leave those out rather than estimate them.",
  ],
  [
    "Year four is early",
    "Some careers start slow and grow quickly, others level off. A single snapshot can understate or overstate a field's long-run pay.",
  ],
  [
    "Correlation, not cause",
    "Graduates differ in preparation, family resources and goals before they enroll. A high median doesn't mean a school produced it.",
  ],
];

function Methodology() {
  return (
    <>
      <section className="bg-canvas" aria-labelledby="methodology-title">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-24 sm:pt-32 pb-20 sm:pb-24">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:items-end">
            <Reveal>
              <p className={eyebrow}>Our data and methodology</p>
              <h2 id="methodology-title" className={`mt-3 ${sectionTitle} max-w-md`}>
                Where these numbers come from, and what we do with them.
              </h2>
            </Reveal>
            <Reveal delay={0.05}>
              <p className="text-ink-2 leading-relaxed max-w-xl">
                Every salary and price in the calculator comes from two federal datasets that use the same definitions for every college. We then
                apply one formula to all of them. Below is exactly which source supports which number, which figures are our own estimates, and
                what the calculator doesn't account for yet.
              </p>
            </Reveal>
          </div>

          <Reveal className="mt-14">
            <div className="hidden lg:grid grid-cols-[13rem_1fr_15rem] gap-10 pb-3 text-[12.5px] font-medium text-muted">
              <span>Figure</span>
              <span>What it is</span>
              <span>Source</span>
            </div>
            <dl className="border-t border-ink/80">
              {LEDGER.map((row) => (
                <div key={row.measure} className="grid gap-3 lg:grid-cols-[13rem_1fr_15rem] lg:gap-10 py-7 border-b border-line">
                  <dt>
                    <span className="block text-[17px] font-semibold tracking-[-0.015em] text-ink">{row.measure}</span>
                    <span className="mt-2 block">
                      <KindLabel kind={row.kind} />
                    </span>
                  </dt>
                  <dd className="text-ink-2 leading-relaxed text-[15.5px] max-w-[62ch]">{row.body}</dd>
                  <dd className="text-[14px] text-muted leading-relaxed lg:pt-0.5">{row.source}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal className="mt-16">
            <p className="text-[13px] font-medium text-muted">The comparison, written out</p>
            <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2 text-[20px] sm:text-[26px] font-semibold tracking-[-0.025em] text-ink">
              <span className="text-green">Salary in year four</span>
              <span className="text-muted font-normal">−</span>
              <span>
                <span className="text-cost">Four-year cost</span> <span className="text-muted font-normal">÷ 4</span>
              </span>
              <span className="text-muted font-normal">=</span>
              <span>Salary minus yearly cost</span>
            </div>
            <p className="mt-4 text-[15px] text-ink-2 leading-relaxed max-w-2xl">
              It's a one-year snapshot for ranking options against each other, not a lifetime return. It leaves out loan interest, raises after
              year four, taxes and the income you give up while in school, so it works best for comparing schools and majors, not for predicting
              your own finances.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="on-dark relative bg-forest-gradient text-white" aria-labelledby="google-title">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-28 grid gap-12 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
          <Reveal>
            <p className="text-sm font-medium text-mint">Why not just search for it?</p>
            <h2 id="google-title" className="mt-3 text-[28px] sm:text-[36px] font-semibold leading-[1.1] tracking-[-0.03em] max-w-md">
              A salary figure is only useful next to one measured the same way.
            </h2>
            <p className="mt-5 text-white/70 leading-relaxed max-w-md">
              Search for a college's graduate salary and you'll find figures from many places: news stories, salary websites, school pages,
              surveys. Any of them can be accurate for what it measures. The trouble starts when you compare them.
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <ol className="border-t border-white/15">
              {GOOGLE_POINTS.map(([title, body], i) => (
                <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-2 py-6 border-b border-white/10">
                  <span className="text-sm font-medium text-white/40 tabular pt-0.5">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <h3 className="text-[17px] font-semibold tracking-[-0.015em]">{title}</h3>
                    <p className="mt-1.5 text-white/70 leading-relaxed text-[15.5px]">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-8 text-white/85 leading-relaxed text-[15.5px] max-w-xl">
              Here, every salary is the same federal measure, taken the same number of years after graduation, for every school and major. Every
              price comes from the same federal survey, and the same arithmetic produces every result. That consistency is what makes a side-by-side
              comparison meaningful.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="bg-paper border-b border-line" aria-labelledby="limits-title">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:items-end">
            <Reveal>
              <p className={eyebrow}>Limitations</p>
              <h2 id="limits-title" className={`mt-3 ${sectionTitle} max-w-md`}>
                What the data can't tell you.
              </h2>
            </Reveal>
            <Reveal delay={0.05}>
              <p className="text-ink-2 leading-relaxed max-w-xl">
                Government data is consistent, but it isn't complete. These are the gaps worth knowing before you lean on any single number.
              </p>
            </Reveal>
          </div>
          <Reveal className="mt-12">
            <dl className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {LIMITS.map(([title, body]) => (
                <div key={title} className="border-t border-line py-6">
                  <dt className="font-semibold text-ink tracking-[-0.01em]">{title}</dt>
                  <dd className="mt-1.5 text-[15px] text-ink-2 leading-relaxed">{body}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-[15px]">
            <a href="/methodology.html" className={textLink}>
              Full methodology, files and field names
            </a>
            {extLink(SCORECARD_URL, "College Scorecard data")}
            {extLink(IPEDS_URL, "IPEDS data")}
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
        <Hero />
        <Methodology />
        <HowItWorks />
        <Spread />
        <FinalCta />
      </main>
      <Footer generatedAt={stats.generatedAt} showCredit={false} />
    </div>
  );
}
