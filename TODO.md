# Tuition Value: things to work on

Last updated December 17, 2026.

## Schedule

The checklist items below, in date order. New reminders get added here as they come up.

| When | What |
|---|---|
| **Wed, Dec 16, 2026** | Compare Google visitors in Vercel Analytics with Search Console clicks **for the same dates** (Dec 11–14). Vercel showed 84 Google visitors while Search Console showed 2 clicks on Dec 14. In Search Console, also check the "Search type" menu (Discover, Image, News). |
| **Thu, Dec 17, 2026** | Once the `/states/` title change is live: URL inspection → Request indexing for `https://tuitionvalue.com/states/`. |
| **Mon, Dec 21, 2026** | Weekly check of Pages and Performance. Look at the **Pages** tab in Performance, and at what kind of URLs are in "Crawled – currently not indexed". |
| **Mon, Dec 28, 2026** | Weekly check. Read the result of the Pages validation started Dec 14. Pages report: Google should now know about many more than ~1,100 pages, since the sitemap was read Dec 14. |
| **Thu, Dec 31, 2026** | Judge the college page change (price-first titles, Tuition & cost / Salaries switch, live Dec 17): clicks and click-through rate on "[college] tuition / cost" searches before vs. after, and that "[college] salary" searches didn't drop. |
| **Mon, Jan 4, 2027** | Weekly check. Judge the `/states/` title change: clicks for "average cost of college tuition" since Dec 18 (was 0 clicks at position 4.6). Enhancements: the FAQ report should be draining, and Breadcrumbs should be valid. |
| **Mon, Jan 11, 2027** | **Four-week review.** Pages: indexed compared with 8,500. Performance: compare before/after Dec 14, and the college title change once it has two weeks live. Core Web Vitals: mobile, home page and `/colleges/`. Links. |
| **Every Monday after** | Pages and Performance. |
| **By June 1, 2027** | Update `data/conferences.json` for 2027–28 (moves take effect July 1, 2027). |
| **After each College Scorecard release** | Run `node scripts/check-conferences.mjs`. Re-check the six unmatched schools. Check Sitemaps and the 404 list. |

## Google Search Console

Search Console only has data from about December 8, 2026, so it's too early to judge most of this.

### 1. Pages report (Indexing → Pages)

Where it stood on Dec 14: about 800 pages indexed and about 316 not indexed, out of about 8,500 on the site.

- [ ] **Mon, Dec 21, 2026: look at the "Crawled – currently not indexed" list (313 pages).** Click the row and see which type of page shows up most: college (`/colleges/name/`), major (`/majors/name/`), college + major (`/colleges/name/major/`) or cheapest (`/majors/name/cheapest/`). Just note it; don't change anything yet.
- [ ] **Dec 20, 2026 snapshot: Alternate page with proper canonical tag 38 (Failed validation), Discovered – currently not indexed 6,830 (Not Started), Crawled – currently not indexed 5, Duplicate without user-selected canonical 0.** The 6,830 is the sitemap's ~8,500 pages being queued, not an error. The 38 alternates grew from 2; every generated page is self-canonical, and the 38 are all `/?t=<college id>`: the "Open the calculator" buttons on college pages. They point at the home page as canonical, so they're harmless, but there could be thousands. Fixed Dec 20 with `rel="nofollow"` on those buttons and `Disallow: /*?t=` in robots.txt. Re-check on Mon, Jan 11, 2027 that the count stops growing.
- [ ] **Check the validation result on Mon, Dec 28, 2026 (started Dec 14).** It takes days to a couple of weeks. "Failed" on "Crawled – currently not indexed" only means "still not indexed", not that something broke. Ignore any result on "Alternate page with proper canonical tag": those 2 pages are correct as they are.
- [ ] **Re-check the Pages report on Mon, Jan 11, 2027 (four-week review).**
  - Only work on "Crawled – currently not indexed" if it is still growing while "Indexed" stays flat.
  - Also work on it if the skipped pages are mostly one type. That would mean the template needs more unique content, or the site needs fewer pages of that type.
- [ ] **Keep an eye on how many pages Google knows about at all.** It's about 1,100 of 8,500 so far. This should climb over the next few weeks.

### 2. Sitemaps (Indexing → Sitemaps)

- [x] **Submit `sitemap.xml`.** Done Dec 14, 2026. It had never been submitted before, which is why Google only knew about ~1,100 pages. The live file was checked the same day: it loads for Google's crawler, is valid, and lists 8,502 pages.
- [x] **Sitemap read successfully.** Dec 14, 2026, a few minutes after submitting: "Sitemap processed successfully", last read 12/14/26, 8,502 discovered pages. The earlier "Couldn't fetch" was just the pre-read placeholder.
- [ ] **Mon, Dec 28, 2026 and Mon, Jan 11, 2027:** the Pages report should show far more pages found and indexed than the ~1,100 Google knew about before.
- [ ] **After each College Scorecard data update:** check here that "Last read" updates and the discovered count matches the new page count.

### 3. Performance (Search results)

**First look, Dec 14, 2026.** The site only started appearing in results on Dec 11, so this is about two days of data.

- 612 impressions, 2 clicks, 0.3% click-through rate, average position 13.8 (page 2).
- **People search for tuition, not salary.** Nearly every query is "[school] tuition" or "[school] cost", for schools like Northwestern, Johns Hopkins, William & Lee, Radford and Carnegie Mellon. Only one query is about salary ("interdisciplinary studies salary"). College pages are what's getting found.
- "campbellsville university" (69 impressions) is someone searching the school's name. Those clicks go to the school's own site, so don't chase it.
- Misspellings like "john hopkins tuition" also show the site.

**Check, Dec 17, 2026 (last 28 days, data from Dec 7).** 12,282 impressions, 24 clicks, 0.2% click-through rate, average position 13.1. Pages: 1,614 indexed, 83 not indexed.

- **"average cost of college tuition": 3,081 impressions, 0 clicks, average position 4.6 (page 1).** It started Dec 13 (about 700–1,400 impressions a day). The only page shown is `/states/`, whose title was "Colleges by State: Cost and Salary", which didn't promise the number people want. Google probably also answers this search itself at the top.
- **Changed Dec 17, 2026:** `/states/` now has the title "Average Cost of College by State (2026–27)", a description with the national figures ($21,820 typical net price, $15,697 public, $26,705 private nonprofit), and stat boxes above the state table.
- A realistic good result is a 1–3% click rate (about 7–20 clicks a day). If it's still near 0 after two weeks, Google's own answer is probably taking the clicks; then consider a dedicated page that goes deeper (cost by family income, public vs. private by state).

To do:

- [ ] **Thu, Dec 17, 2026, once the `/states/` change is live:** in Search Console, URL inspection → `https://tuitionvalue.com/states/` → Request indexing, so Google picks up the new title sooner.
- [ ] **Mon, Jan 4, 2027: judge the `/states/` change.** Performance → filter query "average cost of college tuition" → compare clicks and click-through rate from Dec 18 on with Dec 13–17 (0 clicks). Also check the position didn't drop.
- [ ] **Mon, Dec 21, 2026: look at the Pages tab** (next to Queries) to see which pages Google shows for these searches.
- [x] **College page titles now lead with the price (live Dec 17, 2026).** Titles went from "[College]: Cost and Salary by Major" to "[College] Tuition & Cost: $X/yr After Aid", and descriptions give the sticker and after-aid prices. The full query list on Dec 17 showed most searches are "[college] tuition / cost / per year" (Northwestern and Purdue alone have about 40 versions each). The same commit makes college pages open on a "Tuition & cost" view with a switch to "Salaries by major" (`#salaries` opens salaries directly). The sticker price in the data is the full cost of attendance, so no figure is labeled "tuition" alone.
- [ ] **Thu, Dec 31, 2026: judge the college page change (live Dec 17).** Performance → Queries, filter to "tuition" and "cost": clicks and click-through rate before and after. Also check "[college] salary" searches didn't drop.
- [ ] **Click-through rate:** find pages with high impressions but low clicks. Usually the title or description is the thing to improve.
- [ ] **Average position 8–20:** these pages are close to page 1, so they're the cheapest wins.
- [ ] **Mon, Jan 11, 2027: compare before and after Dec 14.** This shows the effect of removing the FAQs and the guides.

### 4. Enhancements

- [ ] **Mon, Jan 4, 2027: FAQ report.** It should drain to zero over a few weeks. That's expected, because the FAQ sections were removed on Dec 14.
- [ ] **Mon, Jan 4, 2027: Breadcrumbs.** Check they show as valid with no errors.

### 5. Core Web Vitals (Experience)

- [ ] **Mon, Jan 11, 2027 (needs about 28 days of data): mobile first.** the home page should score better now that the fade-ins are gone.
- [ ] **`/colleges/`:** watch whether it lands in "needs improvement". It's a big page.

### 6. Links

- [ ] See which sites link to the site and which pages get the most links.

### Getting pages indexed faster

- [ ] **Get links from other sites.** Ideas: the TikTok bio, Reddit answers about college cost or salary, school and college forums. Google indexes trusted sites faster.

### How often

- **Weekly:** Pages and Performance.
- **After each data update or batch of redirects:** Sitemaps, plus the "Page with redirect" and "Not found (404)" lists.
- **The one number to watch most:** indexed pages compared with the roughly 8,500 the site publishes.

## Design ideas (from the UI review)

- **Dec 17, 2026 (live):** Impeccable installed (design checks on; `PRODUCT.md` describes the site). Tidy-up pass on every page type, then removed AI-looking patterns: Public Sans (the U.S. government typeface) with Source Serif headings instead of Inter, white background instead of cream, readable line widths, darker faint text. To rerun the scan: `.claude/skills/impeccable/scripts/impeccable detect <url>`.

Most important first. These were judged at phone width only.

- [ ] **Use everyday college names.** Show "LSU" or "Ohio State" in place of "Louisiana State University and Agricultural & Mechanical College" or "Ohio State University-Main Campus", the same way majors already show everyday names. `src/lib/collegeAliases.js` already has short names for 547 colleges.
- [ ] **Shrink the controls above each major's college table.** "Filter by", the "N colleges found" line and "Sort by" take up three rows. Put the filter and sort on one line, with the count to the right. (The empty gap under search and filter was fixed Dec 14.)
- [ ] **Shorten the green header band on phones** for the Colleges and Majors list pages. The search box starts about 40% down the first screen.
- [ ] **Fix the table header that wraps on phones.** "Salary, year 4" breaks into "Salary, year / 4". Try "Salary (yr 4)" or "Pay, 4 yrs out".
- [ ] **Optional: add a shadow to the Conference dropdown.** It doesn't stand out much over the college list. The phone menu already uses a shadow, so this wouldn't add a new style.
- [ ] **Review the desktop layout.** The `/majors/` list was checked on desktop Dec 14 and looks clean: no animation, no wrapping headers. The Colleges page, major pages, college pages and home page are still to check on desktop.
- [ ] **Decide on the remaining small motion.**
  - Hover color changes on links and buttons (0.15s).
  - The state map's color change when switching price/salary.
  - The "Top" button appearing after you scroll.

  These were kept on purpose; remove them if the site should be completely still.

## Conference data (`data/conferences.json`)

- [ ] **Update for 2027–28 by June 1, 2027 (moves take effect July 1).** These moves are already announced:
  - Fairfield: Metro → CAA
  - James Madison: Sun Belt → American
  - Le Moyne and Stonehill: NEC → Metro
  - UC San Diego and UC Santa Barbara: Big West → West Coast

  Check for any newer moves too, then update `season` and `asOf`, and the date on the methodology page.
- [ ] **Re-check new Division I schools in 2027:** Mercyhurst (NEC), West Georgia (UAC), New Haven (NEC) and West Florida (ASUN) are still moving up from Division II.
- [ ] **Run `node scripts/check-conferences.mjs` after every salary data refresh.** It catches unit IDs that dropped out of the data.
- [ ] **Six conference schools aren't in our data:** Davidson (A-10), Norfolk State (MEAC), San Jose State (Mountain West), Air Force (Mountain West), Army (Patriot) and Navy (Patriot). Check again after the next College Scorecard release.

## Housekeeping

- [x] **Confirmed Dec 14 that the push is live on Vercel:** the Conference filter is on `/colleges/` and the major pages, "Common questions" is gone, and the methodology page has the conference row.
  - `/colleges/` and a major page should show the Conference dropdown.
  - There should be no "Common questions" sections anywhere.
  - The home page should load with nothing fading in.
- [x] **Removed the unused animation packages** (`framer-motion`, `gsap`, `@gsap/react`) on Dec 14. The build and tests pass. Committed and pushed as `94827ed`.
- [x] **Deleted the leftover `conference-filter` branch** on Dec 14. It was already merged into `main`.
