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
    const netPrices = []
    for (const s of d.schools) if (s.tuition?.netPriceAvg != null) netPrices.push(s.tuition.netPriceAvg)

    return {
      generatedAt: d.generatedAt,
      medianNetPrice: Math.round(median(netPrices)),
      // Coverage figures for the "About the data" section.
      schoolCount: d.schools.length,
      majorCount: d.majors.length,
      programCount: d.schools.reduce((n, s) => n + s.programs.filter((p) => p.earnings4yr != null).length, 0),
      pricedSchoolCount: d.schools.filter((s) => s.tuition).length,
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

// One static page per college and per major (plus /colleges/, /majors/,
// /states/ and sitemap.xml), written into dist/ after the build so search engines can
// index them. The dev server renders the same pages on request.
function seoPages() {
  const dataFile = resolve(root, 'public/salaries.json')
  const imagesFile = resolve(root, 'data/college-images.json')
  const conferencesFile = resolve(root, 'data/conferences.json')
  const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
  const load = () => renderSite(read(dataFile), read(imagesFile), read(conferencesFile))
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
        if (!/^\/(colleges|majors|states)(\/|$)/.test(path)) return next()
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
      // lastmod = when the data was built, so it only changes when the numbers do.
      const { generatedAt } = JSON.parse(readFileSync(dataFile, 'utf8'))
      const lastmod = (generatedAt ?? new Date().toISOString()).slice(0, 10)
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
