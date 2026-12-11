import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { Search, ChevronDown } from "lucide-react";

// A typeable dropdown: click to see all options, type to filter.
// With requireQuery, nothing is listed until the user starts typing
// (used for colleges, where a partial list of 1,900+ would mislead).
// Keyboard: arrows move, Enter picks, Escape closes.
// options: [{ id, label, sub? }]
// search (optional): query → options in ranked order, replacing the built-in
// name filter (the college box uses it for abbreviations and typos).
// noun (optional): what's being searched, for the "no matches" line.
export default function SearchSelect({ options, value, onSelect, placeholder, disabled, requireQuery = false, id, search, noun }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const listId = useId();

  const selected = options.find((o) => o.id === value);
  // Let typing stay smooth: the list catches up a beat later if a search is slow.
  const deferredQuery = useDeferredValue(query);
  const editing = deferredQuery.trim() && !(selected && deferredQuery === selected.label);

  const visible = useMemo(() => {
    // The box starts out holding the current pick; until it's edited,
    // treat it like an empty search.
    if (!editing) return requireQuery ? [] : options.slice(0, 50);
    if (search) return search(deferredQuery);
    const q = deferredQuery.trim().toLowerCase();
    // Best matches first: exact name, then names that start with the text,
    // then a word that starts with it, then anywhere. Ties keep list order.
    const rank = (label) => {
      const l = label.toLowerCase();
      if (l === q) return 0;
      if (l.startsWith(q)) return 1;
      if (new RegExp(`[^a-z0-9]${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(l)) return 2;
      return 3;
    };
    return options
      .filter((o) => o.label.toLowerCase().includes(q))
      .map((o, i) => [rank(o.label), i, o])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])
      .slice(0, 50)
      .map(([, , o]) => o);
  }, [deferredQuery, editing, options, requireQuery, search]);

  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const showList = open && visible.length > 0;
  const showNone = open && editing && visible.length === 0 && noun;

  function pick(o) {
    onSelect(o.id);
    setQuery("");
    setOpen(false);
  }

  function onKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, visible.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && showList) {
      e.preventDefault();
      pick(visible[active]);
      e.currentTarget.blur();
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <Search size={16} strokeWidth={2} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
      <input
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        value={open ? query : selected?.label ?? ""}
        onChange={(e) => {
          // Reopen on any edit: after a pick the box stays focused but closed,
          // and typing or deleting there used to be ignored.
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={(e) => {
          // Keep the current pick in the box, selected, so Backspace clears it
          // and typing replaces it.
          const input = e.target;
          setOpen(true);
          setQuery(selected?.label ?? "");
          requestAnimationFrame(() => input.select());
        }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full h-11 rounded-lg border border-line-strong bg-paper pl-9 pr-8 text-[15px] text-ink placeholder:text-muted/80 truncate transition-[border-color,box-shadow] hover:border-ink/30 focus:outline-none focus:border-green focus:shadow-[0_0_0_3px_rgba(27,122,79,0.15)] disabled:bg-canvas disabled:text-muted disabled:cursor-not-allowed disabled:hover:border-line-strong"
      />
      {!requireQuery && (
        <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
      )}
      {showNone && (
        <p
          role="status"
          className="absolute z-30 mt-1.5 w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-sm text-muted shadow-[0_12px_32px_-8px_rgba(23,32,27,0.18),0_2px_6px_rgba(23,32,27,0.06)]"
        >
          No {noun}s match “{deferredQuery.trim()}”. Try the full name or a different spelling.
        </p>
      )}
      {showList && (
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          className="absolute z-30 mt-1.5 w-full max-h-72 overflow-y-auto rounded-lg border border-line bg-paper py-1 shadow-[0_12px_32px_-8px_rgba(23,32,27,0.18),0_2px_6px_rgba(23,32,27,0.06)]"
        >
          {visible.map((o, i) => (
            <li key={o.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                tabIndex={-1}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(o);
                }}
                className={`w-full text-left px-3 py-2 text-sm leading-snug transition-colors ${i === active ? "bg-canvas text-ink" : "text-ink"}`}
              >
                <span className={o.id === value ? "font-medium text-green" : ""}>{o.label}</span>
                {o.sub && <span className="block text-xs text-muted mt-0.5">{o.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
