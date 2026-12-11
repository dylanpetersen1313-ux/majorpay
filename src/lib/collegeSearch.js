// College search that understands the names people actually type:
// abbreviations (UVA, UCLA), short names (Penn State, Georgia Tech),
// system names (UC Davis, UW-Madison), missing words ("university",
// "college"), stray punctuation, missing spaces and small typos.
//
// createCollegeSearch(schools) builds an index once; the returned function
// takes a query and returns ranked results. Plain JS, no React, so the same
// code runs in the calculator and in tests.

import { COLLEGE_ALIASES } from "./collegeAliases.js";

// Words that people add or leave out freely. A query still matches when
// these are missing from it or extra in it.
const FILLER = new Set(["university", "college", "institute", "of", "the", "at", "in", "and", "campus", "main", "school", "univ", "u"]);

// Spellings that mean the same word.
const SAME_WORD = { saint: "st", mount: "mt", fort: "ft", technology: "tech", technological: "tech" };

export function normalize(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // accents
    .replace(/&/g, " and ")
    .replace(/['’.]/g, "") // U.Va. → uva, St. John's → st johns
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const words = (norm) => (norm ? norm.split(" ").map((w) => SAME_WORD[w] ?? w) : []);
const compact = (norm) => words(norm).join("");

// Edit distance with swaps counted as one edit, stopping early past `max`.
function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(rows[i - 1][j] + 1, row[j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, rows[i - 2][j - 2] + 1);
      row.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    rows.push(row);
  }
  return rows[a.length][b.length];
}

// How many typos a word of this length can have and still count.
const typoAllowance = (len) => (len >= 8 ? 2 : len >= 4 ? 1 : 0);

// Closest any of `candidates` comes to `word`, counting `word` as a possible
// start of a longer word (people search while typing).
function closest(word, candidates, max) {
  let best = max + 1;
  for (const c of candidates) {
    if (c.startsWith(word)) return 0;
    const d = Math.min(
      editDistance(word, c, max),
      c.length > word.length ? editDistance(word, c.slice(0, word.length), max) : max + 1
    );
    if (d < best) best = d;
    if (best === 0) break;
  }
  return best;
}

// Match quality, best first.
const EXACT = 0; // the whole name or a known alias
const STARTS = 1; // a name or alias starts with what was typed
const WORDS = 2; // every typed word starts a word in the name or an alias
const LOOSE = 3; // the same, ignoring filler words like "university"
const INSIDE = 4; // the text appears somewhere in the name
const TYPO = 5; // close, allowing small spelling mistakes

export function createCollegeSearch(schools, aliasRows = COLLEGE_ALIASES) {
  const aliasesById = new Map(aliasRows.map(([id, , aliases]) => [String(id), aliases]));

  const index = schools.map((s) => {
    const aliases = aliasesById.get(String(s.id)) ?? [];
    const nameNorm = normalize(s.name);
    // "The University of Texas at Austin" should also start with "university of texas".
    const nameVariants = [nameNorm, nameNorm.replace(/^the /, "")];
    const aliasNorms = aliases.map(normalize);
    const forms = [...nameVariants, ...aliasNorms];
    const allWords = new Set(forms.flatMap(words));
    return {
      school: s,
      shortName: aliases[0] ?? null,
      nameNorm,
      nameWords: words(nameNorm),
      aliasNorms,
      fullForms: forms.map((f) => words(f).join(" ")),
      compactForms: forms.map(compact),
      // Each form with filler words dropped: "University of Virginia-Main
      // Campus" → "virginia", so "virginia university" or "Harvard College"
      // still count as naming the college outright.
      coreForms: forms.map((f) => words(f).filter((w) => !FILLER.has(w)).join("")).filter(Boolean),
      // Points where a word starts inside the run-together name, so "carolina"
      // can match inside "northcarolina" but "cla" can't match inside "eauclaire".
      wordStarts: words(nameNorm).map((_, i, all) => all.slice(i).join("")),
      allWords: [...allWords],
      meaningfulWords: [...allWords].filter((w) => !FILLER.has(w)),
      size: s.size ?? 0,
    };
  });

  return function search(query, { limit = 50 } = {}) {
    const qNorm = normalize(query);
    if (!qNorm) return [];
    const qWords = words(qNorm);
    const qFull = qWords.join(" ");
    const qCompact = qWords.join("");
    const qMeaningful = qWords.filter((w) => !FILLER.has(w));
    const qCore = qMeaningful.join("");
    // For typo matching, also drop misspelled filler ("univeristy", "colege").
    const isNearFiller = (w) => w.length >= 5 && [...FILLER].some((f) => f.length >= 5 && editDistance(w, f, typoAllowance(f.length)) <= typoAllowance(f.length));
    const qTypoWords = qMeaningful.filter((w) => !isNearFiller(w));

    const results = [];
    for (const e of index) {
      let rank = null;
      let typos = 0;
      let viaAlias = false;

      const exactAlias = e.aliasNorms.some((a) => words(a).join("") === qCompact);
      if (exactAlias || e.compactForms[0] === qCompact || e.compactForms[1] === qCompact) {
        rank = EXACT;
        viaAlias = exactAlias;
      } else if (
        e.fullForms.some((f) => f.startsWith(qFull)) ||
        (qCompact.length >= 4 && e.compactForms.some((f) => f.startsWith(qCompact))) ||
        (qCore && e.coreForms.includes(qCore))
      ) {
        rank = STARTS;
      } else if (qWords.every((w) => e.allWords.some((t) => t.startsWith(w)))) {
        rank = WORDS;
      } else if (qMeaningful.length && qMeaningful.every((w) => e.allWords.some((t) => t.startsWith(w)))) {
        rank = LOOSE;
      } else if (qCompact.length >= 4 && e.wordStarts.some((w) => w.startsWith(qCompact))) {
        rank = INSIDE;
      } else if (qTypoWords.length && qTypoWords.some((w) => w.length >= 4)) {
        // Every meaningful word must be close to a word in the name or an
        // alias; short words (under 4 letters) must match exactly.
        let ok = true;
        for (const w of qTypoWords) {
          const max = typoAllowance(w.length);
          const d = closest(w, e.meaningfulWords, max);
          if (d > max) {
            ok = false;
            break;
          }
          typos += d;
        }
        if (ok) rank = TYPO;
      }

      if (rank !== null) results.push({ school: e.school, rank, typos, viaAlias, shortName: e.shortName, size: e.size, name: e.nameNorm });
    }

    // Typo matches only fill in when there are few better ones, so a clean
    // match is never buried under near misses.
    const clean = results.filter((r) => r.rank < TYPO).length;
    return results
      .filter((r) => r.rank < TYPO || clean < 5)
      .sort((a, b) => a.rank - b.rank || a.typos - b.typos || b.size - a.size || a.name.localeCompare(b.name))
      .slice(0, limit)
      .map(({ school, rank, shortName }) => ({ school, shortName, exact: rank === EXACT }));
  };
}
