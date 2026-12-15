// Checks data/conferences.json against public/salaries.json:
// every unitid must be a school we have, no school in two conferences,
// and the listed name should still match ours. Also prints the conference
// schools that aren't in our data at all (no federal salary data).
// Run: node scripts/check-conferences.mjs
import { readFileSync } from "node:fs";

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const { conferences, notInData = [], season, asOf } = read("data/conferences.json");
const schools = new Map(read("public/salaries.json").schools.map((s) => [String(s.id), s.name]));

let problems = 0;
const seen = new Map();
for (const c of conferences) {
  for (const [id, name] of c.members) {
    const key = String(id);
    if (!schools.has(key)) {
      console.log(`NOT IN DATA  ${c.label}: ${name} (${id})`);
      problems++;
    } else if (schools.get(key) !== name) {
      console.log(`NAME CHANGED ${c.label}: ${id} is "${schools.get(key)}" in our data, "${name}" here`);
    }
    if (seen.has(key)) {
      console.log(`TWICE        ${name} (${id}) in ${seen.get(key)} and ${c.label}`);
      problems++;
    }
    seen.set(key, c.label);
  }
}

const total = conferences.reduce((n, c) => n + c.members.length, 0);
console.log(`\n${season} membership as of ${asOf}: ${total} schools matched across ${conferences.length} conferences.`);
for (const c of conferences) console.log(`  ${c.label.padEnd(24)} ${c.members.length}`);
if (notInData.length) console.log(`\nIn a listed conference but not in our data (no unitid match):\n  ${notInData.join("\n  ")}`);
if (problems) {
  console.log(`\n${problems} problem(s).`);
  process.exit(1);
}
