import { lazy, Suspense } from "react";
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
/* Map: price and pay by state                                          */
/* ------------------------------------------------------------------ */

// The state outlines are ~40 KB, so the map loads separately from the calculator.
const StateMap = lazy(() => import("./StateMap"));

function StatesMap() {
  return (
    <section className="bg-paper border-b border-line" aria-labelledby="map-title">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-20 sm:py-28">
        <Reveal className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:gap-14 lg:items-end">
          <div>
            <p className={eyebrow}>By state</p>
            <h2 id="map-title" className={`mt-3 ${sectionTitle} max-w-md`}>
              What college costs, and pays, where you live.
            </h2>
          </div>
          <p className="text-ink-2 leading-relaxed max-w-xl">
            The same federal data, summarized for every state. Switch between price and salary, then open a state to compare its colleges.
          </p>
        </Reveal>
        <Reveal className="mt-12">
          <Suspense fallback={<div className="aspect-[959/593] lg:ml-[33%] rounded-lg bg-canvas" aria-hidden="true" />}>
            <StateMap states={stats.states} />
          </Suspense>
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
        <SalaryDataProvider>
          <Hero />
          <Methodology />
        </SalaryDataProvider>
        <StatesMap />
        <FinalCta />
      </main>
      <Footer generatedAt={stats.generatedAt} showCredit={false} />
    </div>
  );
}
