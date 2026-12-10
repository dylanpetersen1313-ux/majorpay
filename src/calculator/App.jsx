import { Analytics } from "@vercel/analytics/react";
import { SalaryDataProvider, useSalaryData, useSalaryDataStatus } from "../lib/SalaryDataContext";
import SiteNav from "../components/SiteNav";
import { CalculatorCard, CalculatorSkeleton } from "../components/Calculator";
import Footer from "../components/Footer";

function CalculatorFooter() {
  const { generatedAt } = useSalaryData();
  return <Footer generatedAt={generatedAt} />;
}

function Body() {
  const { ready, error } = useSalaryDataStatus();
  return (
    <>
      <main>
        <section className="on-dark relative bg-forest-gradient text-white">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-28 pb-28 sm:pt-32 sm:pb-32">
            <p className="text-sm font-medium text-mint">College cost calculator</p>
            <h1 className="mt-3 text-[34px] sm:text-[44px] font-semibold leading-[1.08] tracking-[-0.035em] max-w-2xl">
              What a degree costs, and what it pays.
            </h1>
            <p className="mt-4 text-white/70 max-w-xl">
              Pick a college and a major. Add residency and family income for a closer price. Compare up to five.
            </p>
          </div>
        </section>
        <section className="relative px-5 sm:px-8 pb-24">
          <div className="max-w-6xl mx-auto -mt-20 relative">{ready ? <CalculatorCard /> : <CalculatorSkeleton error={!!error} />}</div>
        </section>
      </main>
      {ready ? <CalculatorFooter /> : <Footer />}
    </>
  );
}

function App() {
  return (
    <SalaryDataProvider>
      <div className="min-h-screen bg-canvas text-ink">
        <SiteNav overlay cta={null} />
        <Body />
      </div>
      <Analytics />
    </SalaryDataProvider>
  );
}

export default App;
