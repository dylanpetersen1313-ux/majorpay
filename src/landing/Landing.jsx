import { motion } from "framer-motion";
import { ArrowDown, ArrowRight } from "lucide-react";
import stats from "virtual:landing-stats";
import SiteNav from "../components/SiteNav";
import Footer from "../components/Footer";
import { CalculatorCard, CalculatorSkeleton } from "../components/Calculator";
import { SalaryDataProvider, useSalaryDataStatus } from "../lib/SalaryDataContext";
import { formatMoney } from "../lib/format";
import { CONTACT_EMAIL, TIKTOK_HANDLE, TIKTOK_URL } from "../lib/contact";

const EASE = [0.22, 1, 0.36, 1];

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
          {/* No entrance animation here: this headline is the page's largest
              paint, and index.html shows the same markup before React loads. */}
          <div>
            <p className="text-sm font-medium text-mint">College ROI calculator</p>
            <h1 className="mt-3 text-[40px] sm:text-[60px] font-semibold leading-[1.03] tracking-[-0.045em] max-w-3xl">
              Know the price.
              <br />
              <span className="text-mint">Know the payoff.</span>
            </h1>
            <p className="mt-6 text-lg text-white/75 max-w-xl leading-relaxed">
              See what a degree costs at a U.S. college and what graduates of that program earn four years later. Compare up to five options side
              by side.
            </p>
            <a
              href="/colleges/"
              className="group mt-7 inline-flex items-center gap-2 rounded-lg border border-white/30 px-4 py-2.5 text-[15px] font-semibold text-white hover:bg-white/10 hover:border-white/50 transition-colors"
            >
              Browse all colleges
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </a>
            <p className="mt-5 text-sm text-white/50">Free. No sign-up. U.S. Department of Education data.</p>
          </div>
        </div>
      </section>

      <section id="calculator" className="relative px-5 sm:px-8 scroll-mt-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.15 }}
          className="max-w-6xl mx-auto -mt-24 sm:-mt-28 relative"
        >
          {/* Above the calculator so phone visitors see it without scrolling past the card. */}
          <a
            href="#data"
            className="pulse-attn group mb-4 inline-flex items-center gap-2 rounded-lg border border-white/30 px-4 py-2.5 text-[15px] font-semibold text-white hover:bg-white/10 hover:border-white/50 transition-colors"
          >
            About the data: U.S. government sources
            <ArrowDown size={16} className="transition-transform group-hover:translate-y-0.5" />
          </a>
          <CalculatorLoader />
        </motion.div>
      </section>
    </>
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

// Each figure, who publishes it, and how much of it is ours.
const LEDGER = [
  {
    measure: "Salary",
    publisher: "U.S. Department of Education",
    source: extLink(SCORECARD_URL, "College Scorecard"),
    body: (
      <>
        Median earnings of a college's graduates in one major, in the fourth year after graduating, from the College Scorecard's field-of-study data (June
        10, 2026 release). The Department of Education matches graduates to IRS tax records (W-2 wages plus self-employment income), so these are
        measured earnings, not surveys or school reports. Figures are in 2024 dollars.
      </>
    ),
  },
  {
    measure: "Price",
    publisher: "National Center for Education Statistics, U.S. Department of Education",
    source: extLink(IPEDS_URL, "IPEDS"),
    body: (
      <>
        Sticker price and net price (what families paid after grants and scholarships), overall and by family income, from the Integrated
        Postsecondary Education Data System. Federal price data is released with a delay, so we project each college's reported prices to 2026–27
        using its own past increases, and label them as estimates.
      </>
    ),
  },
];

// Why the numbers can be trusted, stated as checkable facts.
const TRUST = [
  {
    title: "Published by the government",
    body: "Both datasets are published by the U.S. Department of Education and free for anyone to download from the official .gov sites linked above. You can check any figure here against the source.",
  },
  {
    title: "Required reporting",
    body: "Colleges that take part in federal student aid programs are required to report to IPEDS, using the same federal definitions. That's why one college's price can be compared fairly with another's.",
  },
  {
    title: "Tax records, not surveys",
    body: "Salaries come from IRS earnings records matched by the Department of Education, not from graduates' self-reports, college marketing or salary websites.",
  },
  {
    title: "Nothing filled in",
    body: "When the government withholds a program's earnings to protect privacy because too few graduates are in the data, we leave it out. We never estimate missing salaries.",
  },
  {
    title: "Same math for every college",
    body: "Every salary is the same measure, four years after graduation. Every price uses the same IPEDS definitions. No college is treated differently.",
  },
  {
    title: "Open about the limits",
    body: "Earnings cover graduates who received federal aid, and the latest prices are projections. The methodology lists every limitation, including what the data can't tell you.",
  },
];

const fmtCount = (n) => n.toLocaleString("en-US");
const builtDate = stats.generatedAt
  ? new Date(stats.generatedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })
  : null;

function Methodology() {
  return (
    <>
      <section id="data" className="bg-canvas scroll-mt-16" aria-labelledby="methodology-title">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-20 sm:pt-28 pb-20 sm:pb-24">
          <Reveal className="grid gap-6 lg:grid-cols-[1fr_1.3fr] lg:gap-20 lg:items-end">
            <div>
              <p className={eyebrow}>About the data</p>
              <h2 id="methodology-title" className={`mt-3 ${sectionTitle} max-w-md`}>
                Every number is published by the U.S. government.
              </h2>
            </div>
            <div className="space-y-4 text-ink-2 leading-relaxed max-w-xl">
              <p>
                Tuition Value doesn't survey anyone, scrape salary websites, or take figures from colleges. Every salary and price comes from two
                datasets the U.S. Department of Education publishes for the public: the College Scorecard and IPEDS.
              </p>
              <p>We apply the same definitions and the same arithmetic to every college, so a comparison between two schools compares like with like.</p>
            </div>
          </Reveal>

          <Reveal className="mt-12">
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden rounded-xl border border-line bg-line">
              {[
                [fmtCount(stats.schoolCount), "colleges"],
                [fmtCount(stats.majorCount), "majors"],
                [fmtCount(stats.programCount), "college-and-major programs with salary data"],
                [fmtCount(stats.pricedSchoolCount), "colleges with federal price data"],
              ].map(([value, label]) => (
                <div key={label} className="bg-paper px-5 py-5">
                  <dd className="text-[26px] sm:text-[30px] font-semibold tracking-[-0.03em] text-ink">{value}</dd>
                  <dt className="mt-1 text-[13px] leading-snug text-muted">{label}</dt>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal className="mt-12">
            <dl className="border-t border-ink/80">
              {LEDGER.map(({ measure, publisher, source, body }) => (
                <div key={measure} className="grid gap-2 lg:grid-cols-[15rem_1fr_12rem] lg:gap-10 py-6 border-b border-line">
                  <dt>
                    <span className="block text-[17px] font-semibold tracking-[-0.015em] text-ink">{measure}</span>
                    <span className="mt-1 block text-[12.5px] font-medium text-muted">Published by the {publisher}</span>
                  </dt>
                  <dd className="text-ink-2 leading-relaxed text-[15.5px] max-w-[60ch]">{body}</dd>
                  <dd className="text-[14px] text-muted lg:pt-0.5">{source}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal className="mt-16">
            <h3 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-ink">Why you can rely on these numbers</h3>
            <ul className="mt-6 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {TRUST.map(({ title, body }) => (
                <li key={title} className="border-t border-line pt-4">
                  <p className="text-[15.5px] font-semibold text-ink">{title}</p>
                  <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{body}</p>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal className="mt-12 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-line pt-6">
            <a href="/methodology.html" className={`${textLink} text-[15.5px]`}>
              Read the full methodology: files, formulas and limitations
            </a>
            <p className="text-[13px] text-muted max-w-md">
              {builtDate && <>Data file built {builtDate}. </>}Tuition Value is independent and not affiliated with the Department of Education or any
              college.
            </p>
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
        </SalaryDataProvider>
        <FinalCta />
      </main>
      <Footer generatedAt={stats.generatedAt} showCredit={false} />
    </div>
  );
}
