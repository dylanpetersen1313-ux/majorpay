import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { MAP_VIEWBOX, DC_CIRCLE, INSET_LINES, STATE_PATHS } from "./usStatePaths";
import { formatMoney } from "../lib/format";

// One green, light to dark: low values light, high values dark.
const RAMP = ["#dcefe3", "#a6d8b9", "#6cb88c", "#2f8a5e", "#135a3c"];
const DARK_FROM = 3; // steps from here on take white text

const METRICS = {
  net: { label: "Net price per year", short: "Net price", note: "Median of each college's average net price after grants and scholarships." },
  pay: { label: "Typical salary", short: "Typical salary", note: "Median of each college's typical salary: the middle of its majors, four years after graduation." },
};

// Territories aren't on the base map, so they get small labeled boxes in open water.
const TERRITORIES = [
  ["PR", 902, 438],
  ["VI", 902, 478],
  ["MP", 902, 518],
];

const compactMoney = (n) => `$${Math.round(n / 1000)}K`;

// Five classes with about the same number of states in each.
function quantileBreaks(values) {
  const v = [...values].sort((a, b) => a - b);
  return [1, 2, 3, 4].map((k) => v[Math.floor((k / 5) * v.length)]);
}

export default function StateMap({ states }) {
  const [metric, setMetric] = useState("net");
  const [active, setActive] = useState(null);

  const byCode = useMemo(() => new Map(states.map((s) => [s.code, s])), [states]);
  const values = states.map((s) => s[metric]).filter((v) => v != null);
  const breaks = quantileBreaks(values);
  const step = (v) => (v == null ? -1 : breaks.filter((b) => v >= b).length);
  const fill = (code) => {
    const i = step(byCode.get(code)?.[metric]);
    return i < 0 ? "#e4e0d7" : RAMP[i];
  };
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const legend = RAMP.map((color, i) => ({ color, from: i === 0 ? lo : breaks[i - 1], to: i === 4 ? hi : breaks[i] }));

  const current = active ? byCode.get(active) : null;

  // Hovering (mouse) or focusing (keyboard) previews a state's numbers.
  // Clicking or tapping always opens that state's colleges page.
  const handlers = (code) => ({
    onPointerEnter: (e) => {
      if (e.pointerType === "mouse") setActive(code);
    },
    onFocus: () => setActive(code),
  });

  const stateLink = (code, children) => {
    const s = byCode.get(code);
    if (!s) return null;
    const v = s[metric];
    return (
      <a
        key={code}
        href={s.path}
        aria-label={`${s.name}: ${METRICS[metric].short} ${v != null ? formatMoney(v) : "not available"}. Open the ${s.name} page.`}
        className="outline-none"
        {...handlers(code)}
      >
        {children}
      </a>
    );
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_2fr] lg:grid-rows-[auto_1fr] lg:gap-x-14 lg:gap-y-0 lg:items-start">
      <div className="lg:col-start-1 lg:row-start-1">
        <div className="inline-grid grid-cols-2 rounded-lg border border-line-strong p-1 text-[14px] font-medium" role="group" aria-label="Color the map by">
          {Object.entries(METRICS).map(([key, m]) => (
            <button
              key={key}
              type="button"
              aria-pressed={metric === key}
              onClick={() => setMetric(key)}
              className={`rounded-md px-3.5 py-2 transition-colors ${metric === key ? "bg-forest text-white" : "text-ink-2 hover:text-ink"}`}
            >
              {m.short}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-muted leading-relaxed max-w-xs">{METRICS[metric].note}</p>
      </div>

      <figure className="lg:col-start-2 lg:row-start-1 lg:row-span-2">
        <svg viewBox={MAP_VIEWBOX} className="w-full h-auto" role="group" aria-label={`Map of U.S. states colored by ${METRICS[metric].label.toLowerCase()}`}>
          <g stroke="#ffffff" strokeWidth="1" strokeLinejoin="round">
            {Object.entries(STATE_PATHS).map(([code, d]) =>
              stateLink(code, <path d={d} fill={fill(code)} className="transition-[fill] duration-300 cursor-pointer" />)
            )}
          </g>
          <path d={INSET_LINES} fill="none" stroke="#cfcabe" strokeWidth="1.5" aria-hidden="true" />

          {/* outline of the hovered or selected state, drawn on top */}
          {active && STATE_PATHS[active] && (
            <path d={STATE_PATHS[active]} fill="none" stroke="#17201b" strokeWidth="2" strokeLinejoin="round" pointerEvents="none" />
          )}

          {stateLink(
            "DC",
            <circle cx={DC_CIRCLE.cx} cy={DC_CIRCLE.cy} r={DC_CIRCLE.r + 2} fill={fill("DC")} stroke={active === "DC" ? "#17201b" : "#ffffff"} strokeWidth={active === "DC" ? 2 : 1.5} className="cursor-pointer" />
          )}
          {TERRITORIES.map(([code, x, y]) =>
            stateLink(
              code,
              <g className="cursor-pointer">
                <rect x={x} y={y} width="30" height="30" rx="4" fill={fill(code)} stroke={active === code ? "#17201b" : "#ffffff"} strokeWidth={active === code ? 2 : 1} />
                <text
                  x={x + 15}
                  y={y + 19.5}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="600"
                  fill={step(byCode.get(code)?.[metric]) >= DARK_FROM ? "#ffffff" : "#17201b"}
                  pointerEvents="none"
                >
                  {code}
                </text>
              </g>
            )
          )}
        </svg>

        <figcaption className="mt-5">
          <p className="text-[13px] text-muted">{METRICS[metric].label}, median by state</p>
          <ol className="mt-2 grid grid-cols-5 gap-1 max-w-md">
            {legend.map((l) => (
              <li key={l.color}>
                <span className="block h-2.5 rounded-[2px]" style={{ background: l.color }} aria-hidden="true" />
                <span className="mt-1.5 block text-[11px] text-ink-2 tabular">
                  {compactMoney(l.from)}–{compactMoney(l.to)}
                </span>
              </li>
            ))}
          </ol>
        </figcaption>
      </figure>

      <div className="lg:col-start-1 lg:row-start-2 lg:mt-8 border-t border-ink/80 pt-5 lg:min-h-[188px]" aria-live="polite">
        {current ? (
          <>
            <p className="text-[22px] font-semibold tracking-[-0.02em] text-ink">{current.name}</p>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
              <div>
                <dt className="text-[13px] text-muted">Net price per year</dt>
                <dd className={`mt-0.5 text-[20px] font-semibold tabular tracking-[-0.02em] ${metric === "net" ? "text-ink" : "text-ink-2"}`}>
                  {current.net != null ? formatMoney(current.net) : "n/a"}
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-muted">Typical salary</dt>
                <dd className={`mt-0.5 text-[20px] font-semibold tabular tracking-[-0.02em] ${metric === "pay" ? "text-ink" : "text-ink-2"}`}>
                  {current.pay != null ? formatMoney(current.pay) : "n/a"}
                </dd>
              </div>
            </dl>
            <a href={current.path} className="group mt-5 inline-flex items-center gap-1.5 text-[15px] font-semibold text-green hover:text-forest">
              Compare all {current.colleges} {current.colleges === 1 ? "college" : "colleges"}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </a>
          </>
        ) : (
          <p className="text-ink-2 leading-relaxed">
            <span className="hidden lg:inline">Hover over a state to see its numbers. Click it to see its colleges.</span>
            <span className="lg:hidden">Tap a state to see its colleges.</span>
          </p>
        )}
      </div>
    </div>
  );
}
