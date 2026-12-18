import { CONTACT_EMAIL, TIKTOK_HANDLE, TIKTOK_URL } from "../lib/contact";
import { Logo } from "./SiteNav";

const COLUMNS = [
  {
    title: "Explore",
    links: [
      ["Cost calculator", "/calculator/"],
      ["Colleges", "/colleges/"],
      ["Majors", "/majors/"],
      ["Colleges by state", "/states/"],
    ],
  },
  {
    title: "About the data",
    links: [
      ["Methodology", "/methodology.html"],
      ["Terms & data disclaimer", "/terms.html"],
      ["Privacy", "/privacy.html"],
    ],
  },
  {
    title: "Contact",
    links: [
      [CONTACT_EMAIL, `mailto:${CONTACT_EMAIL}`],
      [`TikTok ${TIKTOK_HANDLE}`, TIKTOK_URL, true],
    ],
  },
];

export default function Footer({ generatedAt, showCredit = true }) {
  const date = generatedAt
    ? new Date(generatedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })
    : null;

  return (
    <footer className="on-dark relative bg-[#09251b] text-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 pb-12">
        <div className="grid gap-10 md:grid-cols-[1.3fr_2fr]">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-3 text-sm text-white/60 leading-relaxed">
              What college costs and what it pays, school by school and major by major, from U.S. Department of Education data.
            </p>
            {showCredit && <p className="mt-4 text-sm text-white/60">Created by Matthew Petersen, Dylan Petersen, and Antonio Carlucci.</p>}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8">
            {COLUMNS.map((col, i) => (
              <div key={col.title} className={i === COLUMNS.length - 1 ? "col-span-2 sm:col-span-1" : undefined}>
                <p className="text-xs font-medium text-white/60">{col.title}</p>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {col.links.map(([text, href, external]) => (
                    <li key={href}>
                      <a
                        href={href}
                        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className="text-white/80 hover:text-white transition-colors [overflow-wrap:anywhere]"
                      >
                        {text}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* The rule above the fine print runs the full width of the screen. */}
      <div className="border-t border-white/10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-10">
          <p className="text-xs text-white/60 leading-relaxed max-w-[58ch]">
            Data: U.S. Dept. of Education College Scorecard (earnings) and IPEDS (prices).{date && ` Data file built ${date}.`} Not affiliated with the Dept.
            of Education or any school listed. Informational only, not financial or career advice. Individual pay varies.
          </p>
        </div>
      </div>
    </footer>
  );
}
