// College search tests. Run with: npm test
// Uses Node's built-in test runner against the real data in public/salaries.json.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCollegeSearch, normalize } from "../src/lib/collegeSearch.js";
import { COLLEGE_ALIASES } from "../src/lib/collegeAliases.js";

const data = JSON.parse(readFileSync(new URL("../public/salaries.json", import.meta.url)));
const search = createCollegeSearch(data.schools);
const byId = new Map(data.schools.map((s) => [s.id, s]));
const top = (q) => search(q)[0]?.school.name;
const names = (q, n = 10) => search(q).slice(0, n).map((r) => r.school.name);

// The examples from the request: query → official name in the federal data.
const EXAMPLES = {
  UVA: "University of Virginia-Main Campus",
  UCLA: "University of California-Los Angeles",
  "UC Berkeley": "University of California-Berkeley",
  Berkeley: "University of California-Berkeley",
  MIT: "Massachusetts Institute of Technology",
  NYU: "New York University",
  UPenn: "University of Pennsylvania",
  "Penn State": "Pennsylvania State University-Main Campus",
  UNC: "University of North Carolina at Chapel Hill",
  "UNC Chapel Hill": "University of North Carolina at Chapel Hill",
  UConn: "University of Connecticut",
  UMich: "University of Michigan-Ann Arbor",
  Michigan: "University of Michigan-Ann Arbor",
  "Georgia Tech": "Georgia Institute of Technology-Main Campus",
  Caltech: "California Institute of Technology",
  "Notre Dame": "University of Notre Dame",
  Purdue: "Purdue University-Main Campus",
  "Texas A&M": "Texas A&M University-College Station",
  "Ohio State": "Ohio State University-Main Campus",
  Rutgers: "Rutgers University-New Brunswick",
  VT: "Virginia Polytechnic Institute and State University",
  "W&M": "William & Mary",
};

test("every requested example finds the right college first", () => {
  for (const [q, expected] of Object.entries(EXAMPLES)) assert.equal(top(q), expected, `"${q}"`);
});

test("USC shows both Southern California and South Carolina as exact matches", () => {
  const results = search("USC");
  const exact = results.filter((r) => r.exact).map((r) => r.school.name).sort();
  assert.deepEqual(exact, ["University of South Carolina-Columbia", "University of Southern California"]);
  // Both lead the list, ahead of anything that merely resembles "usc".
  assert.ok(results.slice(0, 2).every((r) => r.exact));
});

test("other shared abbreviations list every college that uses them", () => {
  const expectBoth = {
    MSU: ["Michigan State University", "Mississippi State University", "Montana State University", "Missouri State University-Springfield"],
    OSU: ["Ohio State University-Main Campus", "Oklahoma State University-Main Campus", "Oregon State University"],
    UW: ["University of Washington-Seattle Campus", "University of Wisconsin-Madison"],
    USF: ["University of South Florida", "University of San Francisco"],
    Miami: ["University of Miami", "Miami University-Oxford"],
    CMU: ["Carnegie Mellon University", "Central Michigan University"],
  };
  for (const [q, expected] of Object.entries(expectBoth)) {
    const exact = search(q).filter((r) => r.exact).map((r) => r.school.name);
    for (const name of expected) assert.ok(exact.includes(name), `"${q}" should include ${name}`);
  }
});

test("capitalization doesn't matter", () => {
  for (const q of ["uva", "Uva", "UVA", "uVa"]) assert.equal(top(q), EXAMPLES.UVA, q);
  assert.equal(top("GEORGIA TECH"), EXAMPLES["Georgia Tech"]);
  assert.equal(top("penn STATE"), EXAMPLES["Penn State"]);
});

test("punctuation, periods, hyphens and apostrophes are ignored", () => {
  assert.equal(top("U.V.A."), EXAMPLES.UVA);
  assert.equal(top("U.C.L.A"), EXAMPLES.UCLA);
  assert.equal(top("texas a & m"), EXAMPLES["Texas A&M"]);
  assert.equal(top("Texas A and M"), EXAMPLES["Texas A&M"]);
  assert.equal(top("William and Mary"), EXAMPLES["W&M"]);
  assert.equal(top("UW-Madison"), "University of Wisconsin-Madison");
  assert.equal(top("uw madison"), "University of Wisconsin-Madison");
  assert.equal(top("University of California, Berkeley"), "University of California-Berkeley");
  // Two colleges carry this name (Minnesota and New York); both lead the list.
  assert.deepEqual(names("St. John's University", 2).sort(), ["Saint Johns University", "St. John's University-New York"]);
  assert.equal(top("Texas Womans"), "Texas Woman's University");
});

test("extra spaces and missing spaces both work", () => {
  assert.equal(top("   penn    state  "), EXAMPLES["Penn State"]);
  assert.equal(top("pennstate"), EXAMPLES["Penn State"]);
  assert.equal(top("ucberkeley"), "University of California-Berkeley");
  assert.equal(top("georgiatech"), EXAMPLES["Georgia Tech"]);
  assert.equal(top("newyorkuniversity"), "New York University");
});

test("words like University and College can be left out or added", () => {
  assert.equal(top("Harvard"), "Harvard University");
  assert.equal(top("Harvard College"), "Harvard University");
  assert.equal(top("university of virginia"), EXAMPLES.UVA);
  assert.equal(top("virginia university"), EXAMPLES.UVA);
  assert.equal(top("Duke"), "Duke University");
  assert.equal(top("University of Texas Austin"), "The University of Texas at Austin");
});

test("common misspellings still find the college", () => {
  const typos = {
    harverd: "Harvard University",
    standford: "Stanford University",
    Berkley: "University of California-Berkeley",
    cincinatti: "University of Cincinnati-Main Campus",
    "carnegie melon": "Carnegie Mellon University",
    "john hopkins": "Johns Hopkins University",
    "Pensylvania State": "Pennsylvania State University-Main Campus",
    Vanderbuilt: "Vanderbilt University",
    "Gonzaga Univeristy": "Gonzaga University",
  };
  for (const [q, expected] of Object.entries(typos)) assert.equal(top(q), expected, `"${q}"`);
});

test("an exact alias is never buried under looser matches", () => {
  // Each exact match must come before every non-exact result.
  for (const q of ["UVA", "MIT", "UCLA", "NYU", "VT", "W&M", "USC", "UNC"]) {
    const results = search(q);
    const firstLoose = results.findIndex((r) => !r.exact);
    const lastExact = results.map((r) => r.exact).lastIndexOf(true);
    assert.ok(lastExact >= 0, `"${q}" has an exact match`);
    assert.ok(firstLoose === -1 || lastExact < firstLoose, `"${q}" exact matches come first`);
  }
});

test("similarly named colleges are told apart", () => {
  // Several "Columbia College"s exist; each result is a distinct record.
  const columbia = search("Columbia College");
  assert.ok(columbia.length >= 3);
  assert.equal(new Set(columbia.map((r) => r.school.id)).size, columbia.length);
  // Both Wheaton Colleges show up, so the location line tells them apart.
  const wheaton = names("Wheaton College");
  assert.ok(wheaton.includes("Wheaton College") && wheaton.includes("Wheaton College (Massachusetts)"));
  // Campus names pick the right campus.
  assert.equal(top("UMass Lowell"), "University of Massachusetts-Lowell");
  assert.equal(top("UC Davis"), "University of California-Davis");
  assert.equal(top("Cal State Long Beach"), "California State University-Long Beach");
  assert.equal(top("Rutgers Newark"), "Rutgers University-Newark");
  assert.equal(top("Penn State Erie"), "Pennsylvania State University-Penn State Erie-Behrend College");
});

test("nonsense returns nothing, and empty queries return nothing", () => {
  assert.deepEqual(search("zzzzqqq"), []);
  assert.deepEqual(search("xqzvbnm university"), []);
  assert.deepEqual(search(""), []);
  assert.deepEqual(search("   "), []);
  assert.deepEqual(search("..."), []);
});

test("results are the original records, not copies", () => {
  // Search only points at existing schools, so prices and earnings are untouched.
  for (const r of search("Texas")) assert.equal(r.school, byId.get(r.school.id));
});

test("search is fast enough to run on every keystroke", () => {
  const t = performance.now();
  for (let i = 0; i < 20; i++) search("pensylvania state univ");
  assert.ok((performance.now() - t) / 20 < 25, "under 25 ms per search");
});

// Alias data integrity: every alias must point at a real college in the data.
test("every alias ID exists in the data with the recorded official name", () => {
  for (const [id, name] of COLLEGE_ALIASES) {
    assert.ok(byId.has(id), `${id} (${name}) is not in public/salaries.json`);
    assert.equal(byId.get(id).name, name, `${id} was renamed in the data; rerun scripts/build-college-aliases.mjs`);
  }
});

test("no alias belongs to two colleges unless that's a known, real overlap", () => {
  const KNOWN_SHARED = new Set([
    "asu", "cmu", "csu", "isu", "ksu", "miami", "msu", "osu", "ou", "psu", "sdsu", "tsu", "ttu",
    "ua", "ucm", "uh", "um", "umd", "uofa", "usc", "usd", "usf", "ut", "uw", "wsu",
  ]);
  const owners = new Map();
  for (const [id, , aliases] of COLLEGE_ALIASES) {
    for (const a of aliases) {
      const k = normalize(a).replace(/ /g, "");
      if (!owners.has(k)) owners.set(k, new Set());
      owners.get(k).add(id);
    }
  }
  const shared = [...owners].filter(([, ids]) => ids.size > 1).map(([k]) => k).sort();
  assert.deepEqual(shared, [...KNOWN_SHARED].sort());
});

test("the data still has one record per IPEDS ID", () => {
  assert.equal(byId.size, data.schools.length);
});
