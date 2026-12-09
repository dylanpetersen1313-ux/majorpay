import { useEffect, useState } from "react";

export function Logo({ className = "" }) {
  return (
    <a href="/" className={`text-[17px] tracking-[-0.02em] text-white ${className}`} aria-label="Tuition Value home">
      <span className="font-semibold">Tuition</span>
      <span className="font-normal text-mint">Value</span>
    </a>
  );
}

const LINKS = [
  { href: "/colleges/", label: "Colleges" },
  { href: "/majors/", label: "Majors" },
  { href: "/rankings/", label: "Rankings" },
  { href: "/methodology.html", label: "Methodology" },
];

// Top navigation. `overlay` keeps it transparent over the dark top band until
// the page scrolls (home page); otherwise it's solid. `cta` is the calculator
// button's link, or null to hide it (on the calculator page itself).
export default function SiteNav({ overlay = false, cta = "/#calculator" }) {
  const [scrolled, setScrolled] = useState(!overlay);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  return (
    <header
      className={`on-dark ${overlay ? "fixed" : "relative"} inset-x-0 top-0 z-50 transition-[background-color,border-color] duration-300 border-b ${
        scrolled ? "bg-forest/95 backdrop-blur-md border-white/10" : "bg-transparent border-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-3">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-2 text-sm" aria-label="Main">
          {LINKS.map((l, i) => (
            <a
              key={l.href}
              href={l.href}
              className={`${i === 0 ? "inline-block" : "hidden md:inline-block"} rounded-md px-3 py-2 text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors`}
            >
              {l.label}
            </a>
          ))}
          {cta && (
            <a
              href={cta}
              className="ml-1 sm:ml-2 inline-flex items-center whitespace-nowrap rounded-lg bg-white px-3.5 sm:px-4 py-2 text-sm font-semibold text-forest shadow-[0_1px_0_rgba(255,255,255,0.4)_inset] hover:bg-mint transition-colors"
            >
              <span className="hidden min-[400px]:inline">Open calculator</span>
              <span className="min-[400px]:hidden">Calculator</span>
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}
