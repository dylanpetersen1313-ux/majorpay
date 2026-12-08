import { useId, useMemo, useState } from "react";
import { Plus, X, ChevronDown } from "lucide-react";
import { useSalaryData } from "../lib/SalaryDataContext";
import { formatMoney } from "../lib/format";
import { INCOME_BRACKETS, INCOME_BRACKET_LABELS, getAnnualCost, getFourYearCost, getRoi, outOfStatePremium } from "../lib/cost";
import SearchSelect from "./SearchSelect";

// Shown before anything is picked, so the empty card doesn't read as "no data".
function Blank() {
  return <span className="text-ink/20">$ –</span>;
}

let nextId = 1;
function makeTab() {
  return { id: nextId++, schoolId: null, major: null, residency: null, incomeBracket: null };
}

function computeTabResult(tab, schoolsById) {
  const school = tab.schoolId != null ? schoolsById.get(tab.schoolId) : null;
  const program = school?.programs.find((p) => p.major === tab.major);
  const salary = program?.earnings4yr ?? null;
  const annualCost = school ? getAnnualCost(school, tab) : null;
  const fourYearCost = school ? getFourYearCost(school, tab) : null;
  const roi = getRoi(salary, fourYearCost);
  return { school, salary, annualCost, fourYearCost, roi };
}

// Says in plain words which price the annual cost is, since it changes with the inputs.
function costBasis(school, { residency, incomeBracket }) {
  const t = school?.tuition;
  if (!t) return null;
  const isPublic = school.control === "Public";
  if (incomeBracket && t.netPriceByIncome?.[incomeBracket] != null) {
    const base = `Net price for families earning ${INCOME_BRACKET_LABELS[incomeBracket]}`;
    if (residency === "out" && outOfStatePremium(t) > 0) return `${base}, plus the ${formatMoney(outOfStatePremium(t))} out-of-state premium`;
    if (isPublic && !residency) return `${base} (in-state)`;
    return base;
  }
  if (residency === "out" && t.outOfStateSticker != null) return "Out-of-state sticker price";
  if (residency === "in" && t.inStateSticker != null) return "In-state sticker price";
  return "Average net price, all incomes";
}

function TabLabel({ tab, schoolsById }) {
  const school = tab.schoolId != null ? schoolsById.get(tab.schoolId) : null;
  if (!school) return "New comparison";
  return school.name.length > 26 ? school.name.slice(0, 24) + "…" : school.name;
}

const label = "block text-[13px] font-medium text-ink-2 mb-1.5";
const field =
  "w-full h-11 rounded-lg border border-line-strong bg-paper text-[15px] text-ink transition-[border-color,box-shadow] hover:border-ink/30 focus:outline-none focus:border-green focus:shadow-[0_0_0_3px_rgba(27,122,79,0.15)]";

/* ------------------------------------------------------------------ */
/* Salary vs. yearly cost: two bars on one dollar scale, labeled        */
/* ------------------------------------------------------------------ */

function SalaryCostBars({ salary, annualCost }) {
  if (salary == null || annualCost == null) return null;
  const max = Math.max(salary, annualCost);
  const rows = [
    { name: "Median salary, year 4", value: salary, color: "bg-green" },
    { name: "Yearly cost", value: annualCost, color: "bg-cost" },
  ];
  return (
    <figure className="mt-8" aria-label={`Median salary ${formatMoney(salary)} compared with yearly cost ${formatMoney(annualCost)}`}>
      <figcaption className="text-[13px] font-medium text-ink-2 mb-3">Salary compared with yearly cost</figcaption>
      <div className="space-y-2.5">
        {rows.map((r) => (
          <div key={r.name} className="grid grid-cols-[7.5rem_1fr] sm:grid-cols-[10rem_1fr] items-center gap-3" title={`${r.name}: ${formatMoney(r.value)}`}>
            <span className="text-[13px] text-muted truncate">{r.name}</span>
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`h-3 shrink-0 rounded-r-[4px] ${r.color} transition-[width] duration-500 ease-out`}
                style={{ width: `max(4px, calc((100% - 5.5rem) * ${r.value / max}))` }}
              />
              <span className="text-[13px] font-medium text-ink tabular whitespace-nowrap">{formatMoney(r.value)}</span>
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------------ */
/* One comparison: inputs, then results                                */
/* ------------------------------------------------------------------ */

function CalculatorForm({ tab, onChange, schools, schoolsById }) {
  const school = tab.schoolId != null ? schoolsById.get(tab.schoolId) : null;
  const result = useMemo(() => computeTabResult(tab, schoolsById), [tab, schoolsById]);
  const uid = useId();

  const schoolOptions = useMemo(
    () => schools.map((s) => ({ id: s.id, label: s.name, sub: `${s.city}, ${s.state}` })),
    [schools]
  );
  const majorOptions = useMemo(
    () => (school ? [...school.programs].sort((a, b) => a.major.localeCompare(b.major)).map((p) => ({ id: p.major, label: p.major })) : []),
    [school]
  );

  const isPrivate = school?.control && school.control !== "Public";
  const basis = costBasis(school, tab);
  const ready = school && tab.major;

  return (
    <div>
      {/* Inputs */}
      <div className="px-5 sm:px-8 pt-6 pb-7 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
        <div>
          <label htmlFor={`${uid}-college`} className={label}>
            College
          </label>
          <SearchSelect
            id={`${uid}-college`}
            options={schoolOptions}
            value={tab.schoolId}
            onSelect={(id) => onChange({ ...tab, schoolId: id, major: null })}
            placeholder="Search by name"
            requireQuery
          />
        </div>
        <div>
          <label htmlFor={`${uid}-major`} className={label}>
            Major
          </label>
          <SearchSelect
            id={`${uid}-major`}
            options={majorOptions}
            value={tab.major}
            onSelect={(major) => onChange({ ...tab, major })}
            placeholder={school ? `Choose from ${school.programs.length} majors` : "Choose a college first"}
            disabled={!school}
          />
        </div>
        <div>
          <span className={label} id={`${uid}-res`}>
            Residency
          </span>
          <div role="group" aria-labelledby={`${uid}-res`} className="grid grid-cols-2 h-11 rounded-lg border border-line-strong bg-paper p-1 gap-1">
            {[
              { id: "in", label: "In-state" },
              { id: "out", label: "Out-of-state" },
            ].map((opt) => {
              const on = tab.residency === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={on}
                  disabled={isPrivate}
                  onClick={() => onChange({ ...tab, residency: on ? null : opt.id })}
                  className={`rounded-md text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    on ? "bg-forest text-white" : "text-ink-2 hover:bg-canvas"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {isPrivate && <p className="text-xs text-muted mt-1.5">Private school: everyone pays the same price.</p>}
        </div>
        <div>
          <label htmlFor={`${uid}-income`} className={label}>
            Family income <span className="font-normal text-muted">(optional)</span>
          </label>
          <div className="relative">
            <select
              id={`${uid}-income`}
              value={tab.incomeBracket ?? ""}
              onChange={(e) => onChange({ ...tab, incomeBracket: e.target.value || null })}
              className={`${field} appearance-none pl-3 pr-9 cursor-pointer`}
            >
              <option value="">Skip: use sticker or average price</option>
              {INCOME_BRACKETS.map((b) => (
                <option key={b} value={b}>
                  {INCOME_BRACKET_LABELS[b]}
                </option>
              ))}
            </select>
            <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="border-t border-line bg-canvas/70 px-5 sm:px-8 py-7 sm:py-8" aria-live="polite">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
          <div>
            <p className="text-[13px] font-medium text-ink-2">Median salary, 4 years after graduation</p>
            <p className="mt-2 text-[44px] sm:text-[56px] font-semibold leading-none tracking-[-0.035em] text-ink">
              {!ready ? <Blank /> : result.salary == null ? <span className="text-ink/30">n/a</span> : formatMoney(result.salary)}
            </p>
            <p className="mt-3 text-sm text-muted">
              {ready ? `${tab.major} at ${school.name}` : "Choose a college and a major to see what graduates earn and what it costs."}
            </p>
          </div>

          <dl className="self-end divide-y divide-line border-y border-line">
            {[
              ["Annual tuition", school ? formatMoney(result.annualCost) ?? "n/a" : null],
              ["Total tuition", school ? formatMoney(result.fourYearCost) ?? "n/a" : null, "4 years"],
              ["Salary minus yearly cost", ready ? formatMoney(result.roi) ?? "n/a" : null, null, true],
            ].map(([name, value, hint, accent]) => (
              <div key={name} className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-sm text-ink-2">
                  {name}
                  {hint && <span className="text-muted"> · {hint}</span>}
                </dt>
                <dd className={`text-lg font-semibold tabular tracking-[-0.01em] ${accent && ready && result.roi != null ? "text-green" : "text-ink"}`}>{value ?? <Blank />}</dd>
              </div>
            ))}
          </dl>
        </div>

        <SalaryCostBars salary={result.salary} annualCost={result.annualCost} />

        <div className="mt-6 space-y-1 text-xs text-muted leading-relaxed">
          {school && tab.major && result.salary == null && (
            <p>No 4-year salary is published for this program. The Dept. of Education withholds it when too few graduates are in the data.</p>
          )}
          {basis && (
            <p>
              Cost used: {basis.charAt(0).toLowerCase() + basis.slice(1)}, {school.tuition.priceYear} (recent years projected from IPEDS trends).
            </p>
          )}
          {school && !school.tuition && <p>We don't have cost data for this school.</p>}
          {ready && result.roi != null && (
            <p>
              Salary minus yearly cost is a one-year snapshot for comparing options, not a lifetime return.{" "}
              <a href="/methodology.html" className="underline underline-offset-2 decoration-line-strong hover:text-ink hover:decoration-ink">
                How it's calculated
              </a>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Side-by-side table once two or more picks are complete              */
/* ------------------------------------------------------------------ */

function ComparisonTable({ tabs, schoolsById }) {
  const rows = tabs.map((tab) => ({ tab, ...computeTabResult(tab, schoolsById) }));
  const cell = (v) => formatMoney(v) ?? <span className="text-ink/30">n/a</span>;
  const best = Math.max(...rows.map((r) => r.roi ?? -Infinity));
  const th = "px-4 py-3 font-medium whitespace-nowrap";

  return (
    <div className="rounded-xl border border-line bg-paper text-ink overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted bg-canvas/60">
              <th className={th}>College</th>
              <th className={th}>Major</th>
              <th className={`${th} text-right`}>Salary, yr 4</th>
              <th className={`${th} text-right`}>Annual tuition</th>
              <th className={`${th} text-right`}>Total tuition</th>
              <th className={`${th} text-right`}>Salary minus yearly cost</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ tab, school, salary, annualCost, fourYearCost, roi }) => (
              <tr key={tab.id} className="border-b border-line last:border-0 hover:bg-canvas/50 transition-colors">
                <td className="px-4 py-3 font-medium text-ink max-w-[13rem] truncate">{school?.name ?? "n/a"}</td>
                <td className="px-4 py-3 text-ink-2 max-w-[12rem] truncate">{tab.major ?? "n/a"}</td>
                <td className="px-4 py-3 text-right tabular">{cell(salary)}</td>
                <td className="px-4 py-3 text-right tabular">{cell(annualCost)}</td>
                <td className="px-4 py-3 text-right tabular">{cell(fourYearCost)}</td>
                <td className={`px-4 py-3 text-right tabular font-semibold ${roi != null && roi === best ? "text-green" : "text-ink"}`}>{cell(roi)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-4 py-3 border-t border-line text-xs text-muted">
        Last column: the year-4 salary minus a quarter of total tuition (4 years). Highest in green. A rough payoff check, not a forecast.{" "}
        <a href="/methodology.html" className="underline underline-offset-2 decoration-line-strong hover:text-ink hover:decoration-ink">
          How it's calculated
        </a>
        .
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The calculator card, with up to five comparisons                    */
/* ------------------------------------------------------------------ */

const cardClass =
  "rounded-xl bg-paper text-ink border border-black/5 shadow-[0_24px_60px_-24px_rgba(6,26,18,0.45),0_2px_6px_rgba(6,26,18,0.06)] overflow-hidden";

export function CalculatorCard() {
  const { schools, schoolsById } = useSalaryData();
  const [tabs, setTabs] = useState([makeTab()]);
  const [activeId, setActiveId] = useState(tabs[0].id);

  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const complete = tabs.filter((t) => t.schoolId != null && t.major);

  function updateTab(updated) {
    setTabs((ts) => ts.map((t) => (t.id === updated.id ? updated : t)));
  }

  function addTab() {
    if (tabs.length >= 5) return;
    const t = makeTab();
    setTabs((ts) => [...ts, t]);
    setActiveId(t.id);
  }

  function removeTab(id) {
    setTabs((ts) => {
      const next = ts.filter((t) => t.id !== id);
      if (next.length === 0) {
        const fresh = makeTab();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (activeId === id) setActiveId(next[0].id);
      return next;
    });
  }

  return (
    <>
      <div className={cardClass}>
        <div className="flex items-stretch gap-1 border-b border-line px-3 sm:px-6 overflow-x-auto" role="tablist" aria-label="Comparisons">
          {tabs.map((tab) => {
            const on = activeId === tab.id;
            return (
              <div
                key={tab.id}
                className={`relative flex items-center gap-0.5 whitespace-nowrap border-b-2 -mb-px transition-colors ${
                  on ? "border-green text-ink" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                <button type="button" role="tab" aria-selected={on} onClick={() => setActiveId(tab.id)} className="py-3.5 pl-2 pr-1 text-sm font-medium">
                  <TabLabel tab={tab} schoolsById={schoolsById} />
                </button>
                <button
                  type="button"
                  onClick={() => removeTab(tab.id)}
                  aria-label="Remove this comparison"
                  className="rounded p-1 text-muted/70 hover:text-ink hover:bg-canvas transition-colors"
                >
                  <X size={13} />
                </button>
              </div>
            );
          })}
          {tabs.length < 5 && (
            <button
              type="button"
              onClick={addTab}
              className="flex items-center gap-1.5 px-2 py-3.5 text-sm font-medium text-green hover:text-forest whitespace-nowrap transition-colors"
            >
              <Plus size={15} aria-hidden="true" />
              <span className="sm:hidden">Compare</span>
              <span className="hidden sm:inline">Compare another</span>
            </button>
          )}
        </div>

        <CalculatorForm tab={activeTab} onChange={updateTab} schools={schools} schoolsById={schoolsById} />
      </div>

      {complete.length >= 2 && (
        <section className="mt-12" aria-labelledby="side-by-side">
          <h2 id="side-by-side" className="text-xl font-semibold tracking-[-0.02em] text-ink mb-4">
            Side by side
          </h2>
          <ComparisonTable tabs={complete} schoolsById={schoolsById} />
        </section>
      )}
    </>
  );
}

// Placeholder with the card's shape while the salary data downloads.
export function CalculatorSkeleton({ error = false }) {
  return (
    <div className={cardClass} aria-busy={!error}>
      <div className="border-b border-line px-6 py-3.5">
        <div className="skeleton h-4 w-32" />
      </div>
      <div className="px-5 sm:px-8 pt-6 pb-7 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i}>
            <div className="skeleton h-3 w-20 mb-2.5" />
            <div className="skeleton h-11 w-full rounded-lg" />
          </div>
        ))}
      </div>
      <div className="border-t border-line bg-canvas/70 px-5 sm:px-8 py-8">
        {error ? (
          <p className="text-sm text-ink-2">Couldn't load the salary data. Please refresh the page.</p>
        ) : (
          <>
            <div className="skeleton h-3 w-56 mb-3" />
            <div className="skeleton h-12 w-48" />
            <p className="sr-only">Loading salary and price data…</p>
          </>
        )}
      </div>
    </div>
  );
}
