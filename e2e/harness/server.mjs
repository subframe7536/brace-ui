// oxlint-disable no-console
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

import solid from '@solidjs/vite-plugin'
import { createServer } from 'vite'

const __dirname = import.meta.dirname
const projectRoot = path.resolve(__dirname, '../..')
const sourceRoot = path.join(projectRoot, 'src')
const port = Number(process.env.PORT ?? 4179)

const sharedAlias = [
  { find: /^@subf\/ui\/(.+)$/, replacement: `${sourceRoot}/$1/index.ts` },
  { find: '@subf/ui', replacement: path.join(sourceRoot, 'index.ts') },
]

const clientVite = await createServer({
  configFile: false,
  root: __dirname,
  logLevel: 'silent',
  plugins: [solid({ solid: { hydratable: true } })],
  resolve: {
    conditions: ['development', 'browser'],
    alias: sharedAlias,
    dedupe: ['solid-js', '@solidjs/web'],
  },
  server: {
    middlewareMode: true,
    hmr: false,
    fs: { allow: [projectRoot] },
  },
  appType: 'custom',
})

const ssrVite = await createServer({
  configFile: false,
  root: __dirname,
  logLevel: 'silent',
  plugins: [solid({ solid: { generate: 'ssr', hydratable: true } })],
  resolve: {
    alias: sharedAlias,
    dedupe: ['solid-js', '@solidjs/web'],
  },
  ssr: {
    noExternal: ['@solidjs/web', 'solid-js'],
  },
  server: {
    middlewareMode: true,
    hmr: false,
    fs: { allow: [projectRoot] },
  },
  appType: 'custom',
})

function escapeHtmlAttr(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

const server = http.createServer(async (req, res) => {
  const url = req.url ?? '/'
  const pathname = url.split('?')[0] ?? '/'

  if (pathname === '/ssr') {
    const origWarn = console.warn
    const origError = console.error
    const ssrIssues = []
    try {
      const web = await ssrVite.ssrLoadModule('@solidjs/web')
      const mod = await ssrVite.ssrLoadModule('/SsrApp.tsx')
      console.warn = (...args) => ssrIssues.push(`[warn] ${args.map(String).join(' ')}`)
      console.error = (...args) => ssrIssues.push(`[error] ${args.map(String).join(' ')}`)
      const bodyHtml = await web.renderToString(() => mod.SsrApp())
      const hyScript = web.generateHydrationScript()
      const rawHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>@subf/ui SSR Harness</title>
    ${hyScript}
  </head>
  <body>
    <div id="ssr-root" data-ssr-issues="${escapeHtmlAttr(JSON.stringify(ssrIssues))}">${bodyHtml}</div>
    <script type="module" src="/ssr-client.tsx"></script>
  </body>
</html>`
      const transformed = await clientVite.transformIndexHtml(url, rawHtml)
      res.statusCode = 200
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.end(transformed)
    } catch (error) {
      res.statusCode = 500
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end(String(error))
    } finally {
      console.warn = origWarn
      console.error = origError
    }
    return
  }

  clientVite.middlewares(req, res, async () => {
    try {
      if (pathname === '/' || pathname === '/index.html') {
        const template = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')
        const html = await clientVite.transformIndexHtml(url, template)
        res.statusCode = 200
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(html)
        return
      }
      res.statusCode = 404
      res.end('Not found')
    } catch (error) {
      res.statusCode = 500
      res.end(String(error))
    }
  })
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Playwright harness listening on http://127.0.0.1:${port}`)
})

async function shutdown() {
  server.close()
  await Promise.all([clientVite.close(), ssrVite.close()])
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
