import { Mail } from "lucide-react";
import { CONTACT_EMAIL, TIKTOK_HANDLE, TIKTOK_URL } from "../lib/contact";

export default function Footer({ generatedAt, showCredit = true }) {
  const date = generatedAt
    ? new Date(generatedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
    : null;

  return (
    <footer className="relative text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-12 grid gap-8 md:grid-cols-[1fr_auto] text-xs text-white/50 leading-relaxed">
        <div>
          <a href="/" className="font-display text-lg text-white tracking-tight">
            Tuition <em className="text-mint">Value</em>
          </a>
          {showCredit && <p className="mt-3 text-sm text-white/75">Created by Matthew Petersen, Dylan Petersen, and Antonio Carlucci.</p>}
          <p className="mt-3 max-w-2xl">
            Data: U.S. Dept. of Education College Scorecard (earnings) and IPEDS (prices).{date && ` Data file built ${date}.`} Not affiliated with the
            Dept. of Education or any school listed. Informational only, not financial or career advice. Individual pay varies a lot.
          </p>
        </div>
        <div className="md:text-right space-y-2">
          <p className="text-white/50">Questions or data corrections?</p>
          <div className="flex flex-col items-start md:items-end gap-2">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3.5 py-1.5 text-[13px] text-white hover:bg-white/10"
            >
              <Mail size={14} /> {CONTACT_EMAIL}
            </a>
            <a
              href={TIKTOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-mint text-forest px-3.5 py-1.5 text-[13px] font-medium hover:bg-white"
            >
              TikTok {TIKTOK_HANDLE}
            </a>
          </div>
        </div>
        <nav className="md:col-span-2 flex flex-wrap gap-x-5 gap-y-2 pt-6 border-t border-white/10 text-white/70">
          <a href="/calculator/" className="hover:text-white">Calculator</a>
          <a href="/colleges/" className="hover:text-white">Colleges</a>
          <a href="/majors/" className="hover:text-white">Majors</a>
          <a href="/methodology.html" className="hover:text-white">Methodology</a>
          <a href="/terms.html" className="hover:text-white">Terms &amp; data disclaimer</a>
          <a href="/privacy.html" className="hover:text-white">Privacy</a>
        </nav>
      </div>
    </footer>
  );
}
