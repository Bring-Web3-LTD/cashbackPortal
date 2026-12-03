import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// The theme stylesheets in public/ are copied as they are, so their root-absolute
// url()s ignore `--base`. Relative ones would not do either: the browser resolves
// a url() inside a CSS variable against the sheet that uses the variable (the
// bundle in assets/), not the theme sheet that sets it. So under a sub-path,
// prefix them with the base in the build output. No-op when the base is `/`.
const basePublicCss = (): Plugin => {
  let base = '/'
  let outDir = 'dist'
  return {
    name: 'base-public-css',
    apply: 'build',
    configResolved(config) {
      base = config.base
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      if (base === '/') return
      const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name)
        if (entry.isDirectory()) return entry.name === 'assets' && dir === outDir ? [] : walk(path)
        return entry.name.endsWith('.css') ? [path] : []
      })
      for (const file of walk(outDir)) {
        const css = readFileSync(file, 'utf8')
        const rebased = css.replace(/url\((['"]?)\/(?!\/)/g, `url($1${base}`)
        if (rebased !== css) writeFileSync(file, rebased)
      }
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), basePublicCss()],
})
