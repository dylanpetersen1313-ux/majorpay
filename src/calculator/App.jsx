import { Analytics } from '@vercel/analytics/react';
import { SalaryDataProvider, useSalaryData, useSalaryDataStatus } from "../lib/SalaryDataContext";
import Nav from "../components/Nav";
import Calculator from "../components/Calculator";
import Footer from "../components/Footer";

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-forest-gradient">
      <Nav />
      <p className="px-6 py-24 text-sm text-white/60 max-w-5xl mx-auto">Loading salary and price data…</p>
    </div>
  );
}

function CalculatorFooter() {
  const { generatedAt } = useSalaryData();
  return <Footer generatedAt={generatedAt} />;
}

function ErrorScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-forest-gradient px-6">
      <p className="text-sm text-white/70 max-w-sm text-center">
        Couldn't load the salary data. Try refreshing the page.
      </p>
    </div>
  );
}

function Page() {
  const { ready, error } = useSalaryDataStatus();
  if (error) return <ErrorScreen />;
  if (!ready) return <LoadingScreen />;

  return (
    <div className="relative min-h-screen bg-forest-gradient text-ink grain">
      <Nav />
      <main>
        <Calculator />
      </main>
      <CalculatorFooter />
    </div>
  );
}

function App() {
  return (
    <SalaryDataProvider>
      <Page />
      <Analytics />
    </SalaryDataProvider>
  );
}

export default App;
