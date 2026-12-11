// Builds public/salaries.json from the College Scorecard bulk download.
//
//   node scripts/process-bulk-data.mjs <folder with the Scorecard CSVs> "<release label>"
//   e.g. node scripts/process-bulk-data.mjs ~/Downloads/College_Scorecard_Raw_Data_11022026 "October 2026"
//
// Reads Most-Recent-Cohorts-Institution.csv and Most-Recent-Cohorts-Field-of-Study.csv.
// Columns are found by name, so a release that adds or reorders columns still works.
//
// Earnings: EARN_MDN_4YR only (median pay in the 4th year after a bachelor's degree);
// programs without it are left out, so every salary measures the same point in a career.
// Prices: each college's `tuition` object is carried over from the current
// public/salaries.json by IPEDS unit ID. The Scorecard files hold older,
// tuition-only prices; the site's prices come from scripts/merge-tuition.mjs.
import fs from "fs";
import path from "path";
import readline from "readline";

const [dir, releaseLabel] = process.argv.slice(2);
if (!dir || !releaseLabel) {
  console.error('Usage: node scripts/process-bulk-data.mjs <scorecard folder> "<release label, e.g. October 2026>"');
  process.exit(1);
}

const CONTROL_LABEL = { 1: "Public", 2: "Private nonprofit", 3: "Private for-profit" };
const SUPPRESSED = new Set(["", "NULL", "PS", "PrivacySuppressed", "NA"]);

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else inQuotes = !inQuotes;
    } else if (c === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

const num = (v) => {
  if (v == null || SUPPRESSED.has(v)) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const cleanMajor = (title) => title.replace(/\.$/, "").replace(/,\s*(General|Other)$/i, "").trim();

// Streams a CSV, calling onRow with a getter that looks columns up by name.
async function eachRow(file, columns, onRow) {
  const rl = readline.createInterface({ input: fs.createReadStream(path.join(dir, file)) });
  let index = null;
  for await (const line of rl) {
    if (!index) {
      const header = parseCsvLine(line.replace(/^﻿/, ""));
      index = Object.fromEntries(columns.map((c) => [c, header.indexOf(c)]));
      const missing = columns.filter((c) => index[c] < 0);
      if (missing.length) throw new Error(`${file} has no column(s): ${missing.join(", ")}`);
      continue;
    }
    if (!line.trim()) continue;
    const cols = parseCsvLine(line);
    onRow((name) => cols[index[name]]);
  }
}

const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
};

async function main() {
  const outPath = new URL("../public/salaries.json", import.meta.url);
  const previous = JSON.parse(fs.readFileSync(outPath, "utf8"));
  const tuitionById = new Map(previous.schools.filter((s) => s.tuition).map((s) => [s.id, s.tuition]));

  const institutions = new Map();
  await eachRow("Most-Recent-Cohorts-Institution.csv", ["UNITID", "INSTNM", "CITY", "STABBR", "CONTROL", "UGDS"], (get) => {
    institutions.set(get("UNITID"), {
      name: get("INSTNM"),
      city: get("CITY"),
      state: get("STABBR"),
      control: get("CONTROL"),
      size: num(get("UGDS")),
    });
  });
  console.log("institutions:", institutions.size);

  const schoolsById = new Map();
  const majorPay = new Map();
  let kept = 0;
  await eachRow("Most-Recent-Cohorts-Field-of-Study.csv", ["UNITID", "CIPDESC", "CREDLEV", "EARN_MDN_4YR"], (get) => {
    if (get("CREDLEV") !== "3") return; // bachelor's degrees only
    const earn4 = num(get("EARN_MDN_4YR"));
    if (earn4 == null) return;
    const id = get("UNITID");
    const inst = institutions.get(id);
    if (!inst?.name) return;
    const major = cleanMajor(get("CIPDESC"));
    if (!major || /^Reserved/i.test(major)) return;

    if (!schoolsById.has(id)) {
      const school = {
        id,
        name: inst.name,
        city: inst.city,
        state: inst.state,
        control: CONTROL_LABEL[inst.control] ?? null,
        size: inst.size,
      };
      if (tuitionById.has(id)) school.tuition = tuitionById.get(id);
      school.programs = [];
      schoolsById.set(id, school);
    }
    schoolsById.get(id).programs.push({ major, earnings4yr: earn4 });
    if (!majorPay.has(major)) majorPay.set(major, []);
    majorPay.get(major).push(earn4);
    kept++;
  });

  const majors = [...majorPay.entries()]
    .map(([major, values]) => ({ major, medianEarnings: median(values), schoolCount: values.length }))
    .filter((m) => m.schoolCount >= 5)
    .sort((a, b) => b.medianEarnings - a.medianEarnings);

  const schools = [...schoolsById.values()].sort((a, b) => a.name.localeCompare(b.name));

  const output = {
    generatedAt: new Date().toISOString(),
    source: `US Dept of Education College Scorecard (${releaseLabel} release), Field of Study file, bachelor's degrees, EARN_MDN_4YR: median earnings in the 4th year after completion (2017-18 and 2018-19 completers, measured in calendar years 2022 and 2023, 2024 dollars). Tuition, sticker and net price by income bracket from the IPEDS-derived tuition CSVs.`,
    schoolCount: schools.length,
    majorCount: majors.length,
    earningsHorizonYears: 4,
    majors,
    schools,
  };

  fs.writeFileSync(outPath, JSON.stringify(output));
  const mb = (fs.statSync(outPath).size / 1024 / 1024).toFixed(2);
  console.log(`Wrote public/salaries.json: ${schools.length} schools, ${kept} programs, ${majors.length} majors, ${mb} MB`);
  console.log(`Prices carried over for ${schools.filter((s) => s.tuition).length} schools.`);
}

main();
