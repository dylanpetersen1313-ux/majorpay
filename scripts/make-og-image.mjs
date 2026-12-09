// Makes public/og.png, the 1200x630 social preview used when a page has no
// college photo (home page, majors, states, rankings). Renders a small HTML
// card with headless Google Chrome, so no extra npm packages are needed.
//
// Run with: node scripts/make-og-image.mjs
// Set CHROME=/path/to/chrome if Chrome isn't in the default macOS location.

import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";

const root = resolve(import.meta.dirname, "..");
const data = JSON.parse(readFileSync(resolve(root, "public/salaries.json"), "utf8"));
const chrome = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 1200px; height: 630px; }
  body {
    font-family: Inter, -apple-system, "Helvetica Neue", Arial, sans-serif;
    font-feature-settings: "cv11", "ss01";
    color: #fff;
    background: radial-gradient(900px 500px at 85% 0%, rgba(182, 240, 205, 0.14), transparent 60%),
      linear-gradient(180deg, #0f3527 0%, #0b2b20 60%, #09251b 100%);
    padding: 72px 80px;
    display: flex; flex-direction: column; justify-content: space-between;
  }
  .logo { display: flex; align-items: center; gap: 14px; font-size: 30px; letter-spacing: -0.02em; }
  .logo b { font-weight: 600; } .logo span { color: #b6f0cd; }
  h1 { font-size: 76px; line-height: 1.04; font-weight: 600; letter-spacing: -0.04em; max-width: 16ch; }
  h1 em { font-style: normal; color: #b6f0cd; }
  .foot { display: flex; justify-content: space-between; align-items: flex-end; font-size: 24px; color: rgba(255,255,255,0.7); }
  .foot strong { color: #fff; font-weight: 600; }
</style></head><body>
<div class="logo"><svg width="44" height="44" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1f5c46"/><path d="M8 22 L8 17 L13 20 L19 12 L24 15" stroke="#faf8f3" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><div><b>Tuition</b><span>Value</span></div></div>
<h1>What college costs, and <em>what it pays.</em></h1>
<div class="foot"><div>Net price and salary for <strong>${data.schoolCount.toLocaleString("en-US")} colleges</strong> and <strong>${data.majorCount} majors</strong>, from federal data.</div><div>tuitionvalue.com</div></div>
</body></html>`;

const dir = mkdtempSync(join(tmpdir(), "og-"));
const page = join(dir, "og.html");
writeFileSync(page, html);
const out = resolve(root, "public/og.png");
execFileSync(chrome, [
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--window-size=1200,630",
  "--virtual-time-budget=5000",
  `--screenshot=${out}`,
  `file://${page}`,
], { stdio: "inherit" });
console.log(`wrote ${out}`);
