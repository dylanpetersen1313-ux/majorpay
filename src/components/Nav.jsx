import { ArrowLeft } from "lucide-react";

export default function Nav() {
  return (
    <header className="bg-forest text-white border-b border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <a href="/" className="font-display text-xl tracking-tight">
          Tuition <em className="text-mint">Value</em>
        </a>
        <nav className="flex items-center gap-5 text-sm text-white/70">
          <a href="/methodology.html" className="hover:text-white">
            Methodology
          </a>
          <a href="/terms.html" className="hover:text-white hidden sm:inline">
            Terms
          </a>
          <a href="/" className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1.5 text-white hover:bg-white/10">
            <ArrowLeft size={14} /> Home
          </a>
        </nav>
      </div>
    </header>
  );
}
