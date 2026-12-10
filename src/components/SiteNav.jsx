import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";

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
  { href: "/guides/", label: "Guides" },
  { href: "/methodology.html", label: "Methodology" },
];

// Top navigation. `overlay` keeps it transparent over the dark top band until
// the page scrolls (home page); otherwise it's solid. `cta` is the calculator
// button's link, or null to hide it (on the calculator page itself).
// Section the current page belongs to, shown bold (aria-current="page").
const isCurrent = (href) => typeof window !== "undefined" && window.location.pathname.startsWith(href);

export default function SiteNav({ overlay = false, cta = "/#calculator" }) {
  const [scrolled, setScrolled] = useState(!overlay);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // Close the phone menu on Escape or a tap outside it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    const onDown = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen]);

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
        scrolled || menuOpen ? "bg-forest/95 backdrop-blur-md border-white/10" : "bg-transparent border-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-3">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-2 text-sm" aria-label="Main">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              aria-current={isCurrent(l.href) ? "page" : undefined}
              className="hidden md:inline-block rounded-md px-3 py-2 text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors aria-[current=page]:text-white aria-[current=page]:font-semibold"
            >
              {l.label}
            </a>
          ))}
          <div ref={menuRef} className="md:hidden">
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              onClick={() => setMenuOpen((o) => !o)}
              className={`inline-flex items-center gap-1.5 min-h-10 rounded-md px-3 py-2 text-white/85 hover:text-white hover:bg-white/[0.08] transition-colors ${
                menuOpen ? "bg-white/[0.08] text-white" : ""
              }`}
            >
              {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
              Menu
            </button>
            {menuOpen && (
              <div
                id="site-menu"
                className="absolute left-5 right-5 top-[60px] z-50 grid rounded-xl border border-white/10 bg-forest-2 p-2 shadow-[0_16px_40px_rgba(0,0,0,0.35)]"
              >
                {LINKS.map((l) => (
                  <a
                    key={l.href}
                    href={l.href}
                    aria-current={isCurrent(l.href) ? "page" : undefined}
                    className="rounded-lg px-3 py-3.5 text-base text-white/85 hover:text-white hover:bg-white/[0.06] aria-[current=page]:text-white aria-[current=page]:font-semibold"
                  >
                    {l.label}
                  </a>
                ))}
              </div>
            )}
          </div>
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
