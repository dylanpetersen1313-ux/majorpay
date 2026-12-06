import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
      spread: { major: spreadMajor, schools: cs.length, min: Math.min(...cs), max: Math.max(...cs) },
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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), landingStats()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        calculator: resolve(root, 'calculator/index.html'),
      },
    },
  },
})
