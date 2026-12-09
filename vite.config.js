import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { renderSite, renderSitemap } from './scripts/seo-pages.mjs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const root = import.meta.dirname

// The landing page shows a few headline numbers from public/salaries.json.
// That file is 2.5 MB, so instead of fetching it on the landing page we
// compute the numbers at build time and expose them as a tiny module.
function landingStats() {
  const id = 'virtual:landing-stats'
  const resolved = '\0' + id
  const dataFile = resolve(root, 'public/salaries.json')

  const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b)
    const m = Math.floor(s.length / 2)
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
  }

  function compute() {
    const d = JSON.parse(readFileSync(dataFile, 'utf8'))

    // Same major, different school: how far apart the salaries land.
    const spreadMajor = 'Computer Science'
    const cs = []
    let programCount = 0
    const netPrices = []
    for (const s of d.schools) {
      programCount += s.programs.length
      if (s.tuition?.netPriceAvg != null) netPrices.push(s.tuition.netPriceAvg)
      for (const p of s.programs) if (p.major === spreadMajor && p.earnings4yr != null) cs.push(p.earnings4yr)
    }

    return {
      generatedAt: d.generatedAt,
      schoolCount: d.schoolCount,
      majorCount: d.majorCount,
      programCount,
      medianNetPrice: Math.round(median(netPrices)),
      spread: {
        major: spreadMajor,
        schools: cs.length,
        min: Math.min(...cs),
        max: Math.max(...cs),
        median: Math.round(median(cs)),
        // Histogram of every school's median salary for the major, $10k bins.
        bins: (() => {
          const size = 10000
          const lo = Math.floor(Math.min(...cs) / size) * size
          const hi = Math.ceil((Math.max(...cs) + 1) / size) * size
          const out = []
          for (let x = lo; x < hi; x += size) out.push({ from: x, to: x + size, count: 0 })
          for (const v of cs) out[Math.floor((v - lo) / size)].count++
          return out
        })(),
      },
    }
  }

  return {
    name: 'landing-stats',
    resolveId: (source) => (source === id ? resolved : null),
    load(loadId) {
      if (loadId !== resolved) return null
      this.addWatchFile(dataFile)
      return `export default ${JSON.stringify(compute())}`
    },
  }
}

// One static page per college and per major (plus /colleges/, /majors/ and
// sitemap.xml), written into dist/ after the build so search engines can
// index them. The dev server renders the same pages on request.
function seoPages() {
  const dataFile = resolve(root, 'public/salaries.json')
  const imagesFile = resolve(root, 'data/college-images.json')
  const load = () =>
    renderSite(JSON.parse(readFileSync(dataFile, 'utf8')), JSON.parse(readFileSync(imagesFile, 'utf8')))
  let outDir = 'dist'
  return {
    name: 'seo-pages',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      let pages = null
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '').split('?')[0]
        if (!/^\/(colleges|majors|states|rankings)(\/|$)/.test(path)) return next()
        pages ??= load()
        const html = pages.get(path.endsWith('/') ? path : path + '/')
        if (!html) return next()
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(html)
      })
    },
    closeBundle() {
      const pages = load()
      for (const [path, html] of pages) {
        const file = resolve(outDir, '.' + path, 'index.html')
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, html)
      }
      const lastmod = new Date().toISOString().slice(0, 10)
      writeFileSync(resolve(outDir, 'sitemap.xml'), renderSitemap(pages.keys(), { lastmod }))
      this.info?.(`seo-pages: wrote ${pages.size} pages and sitemap.xml`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), landingStats(), seoPages()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        calculator: resolve(root, 'calculator/index.html'),
      },
    },
  },
})
