/* oxlint-disable eslint/no-await-in-loop */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import { createServer } from 'vite'

const __dirname = import.meta.dirname
const projectRoot = path.resolve(__dirname, '..')
const docsRoot = path.join(projectRoot, 'docs')

// Run the local Vitest CLI through the current Node binary: spawning the bare
// `pnpm` command fails on Windows (the shim is `pnpm.cmd`, hidden from
// `spawnSync` without a shell) and would add an unnecessary process layer.
const require = createRequire(import.meta.url)
const vitestManifestPath = require.resolve('vitest/package.json')
const vitestCli = path.resolve(
  path.dirname(vitestManifestPath),
  JSON.parse(fs.readFileSync(vitestManifestPath, 'utf8')).bin.vitest,
)

function collectRoutes(dir, rel = '', out = ['/']) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    const nextRel = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      if (entry.name === 'demos') {
        continue
      }
      collectRoutes(full, nextRel, out)
    } else if (entry.name === 'index.mdx') {
      out.push(`/${rel}`)
    }
  }
  return out
}

function collectDemoFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collectDemoFiles(full, out)
    } else if (full.includes(`${path.sep}demos${path.sep}`) && entry.name.endsWith('.tsx')) {
      out.push(full)
    }
  }
  return out
}

function hasMissingGeneratedTypesMd(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'demos') {
        continue
      }
      if (hasMissingGeneratedTypesMd(full)) {
        return true
      }
    } else if (entry.name === 'types.ts' && !fs.existsSync(path.join(dir, 'types.md'))) {
      return true
    }
  }
  return false
}

// Ensure gitignored auto-generated docs API markdown files exist (e.g. on a fresh CI checkout)
// without modifying tracked `types.ts` files.
if (hasMissingGeneratedTypesMd(path.join(docsRoot, 'pages'))) {
  const gen = spawnSync(
    process.execPath,
    [path.join(__dirname, 'generate-docs-api.mjs'), '--md-only'],
    {
      cwd: projectRoot,
      stdio: 'inherit',
    },
  )
  if (gen.status !== 0) {
    process.exit(gen.status ?? 1)
  }
}

const routes = collectRoutes(path.join(docsRoot, 'pages')).sort((a, b) =>
  a < b ? -1 : a > b ? 1 : 0,
)
const demoFiles = collectDemoFiles(path.join(docsRoot, 'pages')).sort((a, b) =>
  a < b ? -1 : a > b ? 1 : 0,
)
const snapshotPath = path.join(os.tmpdir(), `brace-ui-docs-ssr-${process.pid}.json`)

const ssrRouteIssues = []
const ssrDemoIssues = []
const demoSnapshot = {}

const origWarn = console.warn
const origError = console.error

const viteServer = await createServer({
  root: docsRoot,
  configFile: path.join(docsRoot, 'vite.config.ts'),
  // This probe uses only SSR and a separate Vitest browser runtime. Do not let
  // client dependency discovery invalidate the module runner mid-render.
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
  logLevel: 'silent',
})

try {
  // Phase 1: SSR-render every docs page and verify 0 console.warn / console.error.
  const httpServer = http.createServer((req, res) => {
    viteServer.middlewares(req, res, () => {
      res.statusCode = 404
      res.end('Not found')
    })
  })
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', resolve)
  })
  const { port } = httpServer.address()

  try {
    for (const route of routes) {
      const issues = []
      console.warn = (...args) => issues.push(`[warn] ${args.map(String).join(' ')}`)
      console.error = (...args) => issues.push(`[error] ${args.map(String).join(' ')}`)
      try {
        const res = await fetch(`http://127.0.0.1:${port}${route}`)
        const html = await res.text()
        if (res.status !== 200 || html.length < 200) {
          issues.push(`[http] status=${res.status}, htmlLength=${html.length}`)
        }
      } catch (error) {
        issues.push(`[throw] ${String(error)}`)
      } finally {
        console.warn = origWarn
        console.error = origError
      }
      if (issues.length > 0) {
        ssrRouteIssues.push({ route, issues })
      }
    }
  } finally {
    httpServer.close()
  }

  // Phase 1b: SSR-render every docs demo for client DEV hydration check.
  const webServer = await viteServer.ssrLoadModule('@solidjs/web')
  demoSnapshot.__hyScript = webServer.generateHydrationScript()

  for (const file of demoFiles) {
    const relKey = `../docs/${path.relative(docsRoot, file).replaceAll('\\', '/')}`
    const issues = []
    console.warn = (...args) => issues.push(`[warn] ${args.map(String).join(' ')}`)
    console.error = (...args) => issues.push(`[error] ${args.map(String).join(' ')}`)
    try {
      const mod = await viteServer.ssrLoadModule(file)
      const compEntry = Object.entries(mod).find(
        ([k, v]) => typeof v === 'function' && (k === 'default' || /^[A-Z]/.test(k)),
      )
      if (compEntry) {
        const [exportName, Comp] = compEntry
        demoSnapshot[relKey] = {
          exportName,
          html: await webServer.renderToString(() => Comp({})),
        }
      }
    } catch (error) {
      issues.push(`[throw] ${String(error)}`)
    } finally {
      console.warn = origWarn
      console.error = origError
    }
    if (issues.length > 0) {
      ssrDemoIssues.push({ file: path.relative(projectRoot, file), issues })
    }
  }
} finally {
  await viteServer.close()
}

if (ssrRouteIssues.length > 0 || ssrDemoIssues.length > 0) {
  console.error('\nDocs SSR console check failed:')
  for (const { route, issues } of ssrRouteIssues) {
    console.error(`  Route ${route}:`)
    for (const msg of issues) {
      console.error(`    ${msg}`)
    }
  }
  for (const { file, issues } of ssrDemoIssues) {
    console.error(`  Demo ${file}:`)
    for (const msg of issues) {
      console.error(`    ${msg}`)
    }
  }
  process.exit(1)
}

// Phase 2: Hydrate and exercise all docs demos in SolidJS DEV mode (jsdom) and assert 0 console.warn / console.error.
fs.writeFileSync(snapshotPath, JSON.stringify(demoSnapshot))
try {
  const vitestResult = spawnSync(
    process.execPath,
    [vitestCli, 'run', '--config', path.join(__dirname, 'docs-console.vitest.config.ts')],
    {
      cwd: projectRoot,
      env: { ...process.env, BRACE_DOCS_SSR_SNAPSHOT: snapshotPath },
      // Inherit stdio so hydration failures are visible in CI logs instead of
      // being swallowed into the spawn result object.
      stdio: 'inherit',
    },
  )
  if (vitestResult.status !== 0) {
    if (vitestResult.error) {
      console.error(vitestResult.error)
    }
    const reason = vitestResult.signal
      ? `signal ${vitestResult.signal}`
      : `exit ${vitestResult.status ?? 'null'}`
    console.error(`\nDocs DEV hydration check failed (${reason}).`)
    process.exit(vitestResult.status ?? 1)
  }
} finally {
  fs.rmSync(snapshotPath, { force: true })
}

process.stdout.write(
  `Docs console check passed: ${routes.length} routes (SSR) and ${demoFiles.length} demos (SSR + DEV hydration) with 0 warnings/errors.\n`,
)
