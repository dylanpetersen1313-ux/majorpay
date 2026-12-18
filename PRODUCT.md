# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

High school students and their parents deciding where to apply or enroll. They are comparing colleges, and majors within them, by what a degree will really cost against what graduates of that program go on to earn. Most arrive from Google searching a specific college's tuition or cost, or a major's salary.

## Product Purpose

Tuition Value shows what a degree costs at a U.S. college and what graduates of that specific program earn four years later, so families can judge whether a school and major are worth the price. Success is a family leaving with a clear, trustworthy answer for the schools they're considering.

## Positioning

- **Cost against salary, by major:** the real price sits next to what graduates of that specific program earn, not school-wide averages.
- **Government data only:** every figure comes from federal College Scorecard and IPEDS data, nothing self-reported or estimated by the site.
- **Price by family income:** it shows what families at each income level actually pay after grants and scholarships, not only the sticker price.

## Operating Context

Families research on phones and laptops, often landing on one college or major page from a search, then comparing a few schools side by side in the calculator.

## Capabilities and Constraints

- Free, with no account or sign-up.
- Calculator (home page and `/calculator/`): pick a college and major, residency and optional family income; compare up to five schools.
- Generated static pages for every college (opening on tuition and cost, with a switch to salaries by major), every major, every college + major pair, and every state (`scripts/seo-pages.mjs`).
- Terms: "net price" is the average paid after grants and scholarships; "sticker price" is the published full cost of attendance before aid (not tuition alone); "typical salary" is the median of a college's majors four years after graduation.
- Nothing about the current look is fixed: colors, type and layout are all open to change.

## Evidence on Hand

- Data: `public/salaries.json` (about 1,900 colleges with program salaries, sticker and net prices, and net price by income bracket), from College Scorecard and IPEDS; method explained at `/methodology.html`.
- College photos from Wikimedia Commons with credits (`data/college-images.json`).
- No testimonials, user counts, press or rankings exist. Don't invent any.

## Product Principles

1. Lead with the number the visitor came for: the price, then the payoff.
2. Every figure is traceable to federal data; say where numbers come from and what they mean.
3. Show the real price a family pays, not just the sticker price.
4. Compare like with like: a program against the same major elsewhere.
