import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowUp, ArrowDown, Calculator } from "lucide-react";
import stats from "virtual:landing-stats";
import Footer from "../components/Footer";
import { CalculatorCard } from "../components/Calculator";
import { SalaryDataProvider, useSalaryDataStatus } from "../lib/SalaryDataContext";
import { formatMoney } from "../lib/format";
import { CONTACT_EMAIL, TIKTOK_HANDLE, TIKTOK_URL } from "../lib/contact";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const CALCULATOR = "#calculator";

const EASE = [0.22, 1, 0.36, 1];
const fmt = (n) => n.toLocaleString("en-US");

/* ------------------------------------------------------------------ */
/* Nav                                                                 */
/* ------------------------------------------------------------------ */

function LandingNav() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <motion.header
      initial={{ y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
        solid ? "bg-forest/85 backdrop-blur-md border-b border-white/10" : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between text-white">
        <a href="/" className="font-display text-xl tracking-tight">
          Tuition <em className="text-mint">Value</em>
        </a>
        <nav className="flex items-center gap-6 text-sm">
          <a href="/methodology.html" className="hidden sm:inline text-white/70 hover:text-white transition-colors">Methodology</a>
          <a
            href={CALCULATOR}
            className="group relative inline-flex items-center gap-2 rounded-full bg-mint text-forest pl-4 pr-3 sm:pl-5 sm:pr-4 py-2.5 text-[15px] font-bold tracking-tight ring-2 ring-mint/40 ring-offset-2 ring-offset-transparent shadow-[0_0_32px_-4px_rgba(182,240,205,0.75)] hover:bg-white hover:shadow-[0_0_44px_-2px_rgba(182,240,205,0.95)] transition-all"
          >
            <span className="absolute inset-0 rounded-full bg-mint/60 animate-ping opacity-30 group-hover:opacity-0 pointer-events-none" aria-hidden="true" />
            <Calculator size={17} strokeWidth={2.5} className="relative" />
            <span className="relative">Cost calculator</span>
            <ArrowUp size={17} strokeWidth={2.5} className="relative transition-transform group-hover:-translate-y-0.5" />
          </a>
        </nav>
      </div>
    </motion.header>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function RevealLine({ children, delay, className = "" }) {
  return (
    <span className="block overflow-hidden pb-[0.22em] -mb-[0.14em] pr-[0.12em]">
      <motion.span
        className={`block ${className}`}
        initial={{ y: "110%" }}
        animate={{ y: "0%" }}
        transition={{ duration: 1.1, ease: EASE, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function CalculatorLoader() {
  const { ready, error } = useSalaryDataStatus();
  if (ready) return <CalculatorCard />;
  return (
    <div className="rounded-3xl bg-paper shadow-[0_40px_100px_-40px_rgba(0,0,0,0.6)] p-6 sm:p-10 min-h-[360px] flex items-center justify-center">
      <p className={`text-sm text-ink/55 ${error ? "" : "animate-pulse"}`}>
        {error ? "Couldn't load the salary data. Try refreshing the page." : "Loading salary and price data…"}
      </p>
    </div>
  );
}

function Hero() {
  return (
    <section id="calculator" className="relative scroll-mt-0 pt-28 sm:pt-32 pb-20 sm:pb-28 text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.3 }}
          className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/10 backdrop-blur px-3.5 py-1.5 text-xs sm:text-[13px] text-white/85"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-mint" />
          Federal data · {fmt(stats.schoolCount)} colleges and growing
          <span className="hidden sm:inline"> · {fmt(stats.majorCount)} majors</span>
        </motion.p>

        <div className="mt-5 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 lg:gap-10">
          <h1 className="font-display font-normal tracking-[-0.03em] leading-[0.95] text-[clamp(2.6rem,6.4vw,5.6rem)]">
            <RevealLine delay={0.35}>Know the price.</RevealLine>
            <RevealLine delay={0.5} className="italic text-mint">Know the payoff.</RevealLine>
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.7 }}
            className="text-white/65 max-w-sm lg:text-right lg:pb-3"
          >
            Pick a school and a major to see what it costs and what graduates earn. Compare up to five.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.6 }}
          className="mt-10 sm:mt-12"
        >
          <SalaryDataProvider>
            <CalculatorLoader />
          </SalaryDataProvider>
        </motion.div>

        <a href="#about" className="mt-12 inline-flex items-center gap-2 text-sm text-white/55 hover:text-white transition-colors">
          What is Tuition Value?
          <ArrowDown size={15} />
        </a>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Section marker: numbered label + hairline that separates sections   */
/* now that the background runs continuously down the page.            */
/* ------------------------------------------------------------------ */

function SectionMarker({ n, label }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.8, ease: EASE }}
      className="flex items-center gap-4 text-xs font-semibold uppercase tracking-[0.22em]"
    >
      <span className="tabular text-mint">{n}</span>
      <span className="text-white/60">{label}</span>
      <motion.span
        initial={{ scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 1.2, ease: EASE, delay: 0.1 }}
        className="h-px flex-1 origin-left bg-gradient-to-r from-white/25 via-white/10 to-transparent"
      />
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* About: what the site is                                             */
/* ------------------------------------------------------------------ */

const ABOUT_POINTS = [
  { value: fmt(stats.schoolCount), label: "colleges and universities" },
  { value: fmt(stats.majorCount), label: "majors with salary data" },
  { value: "5", label: "options compared side by side" },
];

function About() {
  return (
    <section id="about" className="relative text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
      <SectionMarker n="01" label="About Tuition Value" />
      <div className="mt-10 sm:mt-14 grid lg:grid-cols-[0.85fr_1.15fr] gap-12 lg:gap-20">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, ease: EASE }}
        >
          <h2 className="font-display text-[clamp(2.2rem,4.5vw,3.8rem)] leading-[1.02] tracking-[-0.02em]">
            A free college cost and <em className="text-mint">salary calculator.</em>
          </h2>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}
          className="space-y-5 text-lg text-white/70 leading-relaxed"
        >
          <p>
            Tuition Value shows what a degree costs and what it pays, school by school and major by major. Pick a college and a major to see the
            yearly price, the total over four years, and the median salary graduates of that program earn four years after finishing.
          </p>
          <p>
            Add your residency and family income to see the price you would actually pay, not just the sticker price. Then compare up to five
            options side by side.
          </p>
          <p>
            Every number comes from the U.S. Department of Education: earnings from the College Scorecard and prices from IPEDS. It is free, there is
            no sign-up, and we are not affiliated with any school.
          </p>

          <dl className="pt-6 grid grid-cols-3 gap-4 border-t border-white/10">
            {ABOUT_POINTS.map((p) => (
              <div key={p.label}>
                <dt className="sr-only">{p.label}</dt>
                <dd className="font-display tabular text-3xl sm:text-4xl text-white">{p.value}</dd>
                <dd className="mt-1 text-sm text-white/50 leading-snug">{p.label}</dd>
              </div>
            ))}
          </dl>
        </motion.div>
      </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Statement: words light up as you scroll                             */
/* ------------------------------------------------------------------ */

const STATEMENT =
  "College is priced like a mystery and sold like a promise. We put the real price next to the real paycheck, school by school, major by major.";

function Statement() {
  const root = useRef(null);

  useGSAP(
    () => {
      const words = gsap.utils.toArray("[data-word]");
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          words,
          { opacity: 0.2 },
          {
            opacity: 1,
            stagger: 0.12,
            ease: "none",
            scrollTrigger: { trigger: root.current, start: "top 75%", end: "bottom 60%", scrub: 0.6 },
          }
        );
      });
    },
    { scope: root }
  );

  return (
    <section ref={root} className="relative text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
        <SectionMarker n="02" label="Why this exists" />
        <p className="mt-10 sm:mt-14 font-display text-[clamp(2rem,5.2vw,4.6rem)] leading-[1.06] tracking-[-0.02em]">
          {STATEMENT.split(" ").map((w, i) => (
            <span key={i} data-word className="inline-block mr-[0.24em]">
              {w}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Same major, different school                                        */
/* ------------------------------------------------------------------ */

function CountUp({ value, className }) {
  const el = useRef(null);
  useGSAP(() => {
    const obj = { v: 0 };
    const render = () => {
      if (el.current) el.current.textContent = formatMoney(obj.v);
    };
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      render();
      gsap.to(obj, {
        v: value,
        duration: 2,
        ease: "power3.out",
        onUpdate: render,
        scrollTrigger: { trigger: el.current, start: "top 85%", once: true },
      });
    });
    mm.add("(prefers-reduced-motion: reduce)", () => {
      obj.v = value;
      render();
    });
  });
  return (
    <span ref={el} className={className}>
      {formatMoney(value)}
    </span>
  );
}

function Spread() {
  const { spread } = stats;
  return (
    <section className="relative text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
        <SectionMarker n="03" label="Same major. Different school." />

        <div className="mt-10 sm:mt-14 grid md:grid-cols-[1fr_auto_1fr] items-end gap-6 md:gap-10">
          <div>
            <CountUp value={spread.min} className="block font-display tabular text-[clamp(3rem,8vw,7rem)] leading-none tracking-[-0.03em] text-white/35" />
            <p className="mt-3 text-sm text-white/55">Lowest median, {spread.major}</p>
          </div>
          <div className="hidden md:block h-px w-24 bg-white/20 mb-12" />
          <div>
            <CountUp value={spread.max} className="block font-display tabular text-[clamp(3rem,8vw,7rem)] leading-none tracking-[-0.03em] text-mint" />
            <p className="mt-3 text-sm text-white/55">Highest median, {spread.major}</p>
          </div>
        </div>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}
          className="mt-12 max-w-2xl text-lg sm:text-xl text-white/70 leading-relaxed"
        >
          Across {fmt(spread.schools)} schools, {spread.major} graduates' median pay four years out spans that whole range. Where you go changes what a
          degree pays. So does what you pay to get there.
        </motion.p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Closing call to action                                              */
/* ------------------------------------------------------------------ */

function FinalCta() {
  return (
    <section className="relative text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-20 sm:pt-28">
        <SectionMarker n="04" label="Before you decide" />
      </div>
      <div className="relative max-w-5xl mx-auto px-4 sm:px-8 pt-16 pb-28 sm:pt-20 sm:pb-36 text-center">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.9, ease: EASE }}
          className="font-display text-[clamp(2.6rem,7vw,6rem)] leading-[0.98] tracking-[-0.03em]"
        >
          Run the numbers <em className="text-mint">before</em> you sign anything.
        </motion.h2>
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, delay: 0.2 }}
          className="mt-6 text-white/60 max-w-xl mx-auto"
        >
          The typical school in our data has an average net price of {formatMoney(stats.medianNetPrice)} a year. See what yours costs, and what it pays.
        </motion.p>
        <motion.a
          href={CALCULATOR}
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.3 }}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.98 }}
          className="mt-10 inline-flex items-center gap-2 rounded-full bg-white text-forest px-8 py-4 text-base font-semibold hover:bg-mint transition-colors"
        >
          Back to the calculator
          <ArrowUp size={18} />
        </motion.a>
        <p className="mt-10 text-sm text-white/55">
          Questions? Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-mint">
            {CONTACT_EMAIL}
          </a>{" "}
          or follow{" "}
          <a href={TIKTOK_URL} target="_blank" rel="noopener noreferrer" className="text-mint underline underline-offset-4 decoration-mint/40 hover:decoration-mint">
            {TIKTOK_HANDLE}
          </a>{" "}
          on TikTok.
        </p>
      </div>
    </section>
  );
}

export default function Landing() {
  return (
    <div className="relative bg-page-gradient">
      <LandingNav />
      <main>
        <Hero />
        <About />
        <Statement />
        <Spread />
        <FinalCta />
      </main>
      <Footer generatedAt={stats.generatedAt} showCredit={false} />
    </div>
  );
}
