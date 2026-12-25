import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import pkg from './package.json' with { type: 'json' }

const sha = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`

/** Packs the build into one er-companion.html that may run only its own code and may not contact anything. */
const oneFile = (): Plugin => ({
  name: 'one-file',
  enforce: 'post',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = Object.values(bundle)
    const js = files.flatMap(f => (f.type === 'chunk' ? [f.code] : []))
    const css = files.flatMap(f => (f.type === 'asset' && f.fileName.endsWith('.css') ? [String(f.source)] : []))
    if (js.length !== 1 || css.length !== 1 || files.length !== 3) throw new Error(`Expected 1 page, 1 script and 1 stylesheet, got: ${files.map(f => f.fileName)}`)
    const script = js[0]!.replaceAll('</script', '<\\/script')
    const style = css[0]!
    const csp = `default-src 'none'; script-src ${sha(script)}; style-src ${sha(style)}; img-src data:; base-uri 'none'; form-action 'none'`
    for (const f of files) delete bundle[f.fileName]
    this.emitFile({
      type: 'asset',
      fileName: 'er-companion.html',
      source: `<!doctype html>
<!--
ER companion
${readFileSync('LICENSE', 'utf8')}
Includes React:
${readFileSync('node_modules/react/LICENSE', 'utf8')}-->
<html lang="en-GB" translate="no">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ER companion</title>
<link rel="icon" href="data:image/x-icon;base64,${readFileSync('launcher/er-companion.ico', 'base64')}">
<style>${style}</style>
</head>
<body><div id="root"></div><script type="module">${script}</script></body>
</html>
`,
    })
  },
})

export default defineConfig({
  plugins: [react(), oneFile()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { modulePreload: false, target: 'es2022' },
})
