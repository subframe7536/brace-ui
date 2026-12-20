import fs from 'node:fs'

import { fireEvent } from '@solidjs/testing-library'
import { hydrate } from '@solidjs/web'
import { flush } from 'solid-js'
import { attribution } from 'solid-js/attribution'
import { afterEach, describe, expect, it, vi } from 'vitest'

interface DemoSsrEntry {
  exportName: string
  html: string
}

// `docs:dev` injects Solid's attribution engine (via @solidjs/vite-plugin diagnostics), which is what
// emits reactivity diagnostics such as EFFECT_WRITES_OWN_SOURCE through console.warn. Plain
// Solid DEV builds never report those, so enable it here to see the same warnings as the dev console.
attribution.enable({ log: false })

const demoModules = import.meta.glob('../docs/pages/**/demos/**/*.tsx')

// Diagnostics are reported after reactive flushes settle, so wait a macrotask before restoring spies.
const settle = async () => {
  flush()
  // oxlint-disable-next-line no-promise-executor-return
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
  flush()
}

describe('docs console warnings (SolidJS DEV hydration)', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('hydrates and exercises all docs demos with zero console.warn or console.error', async () => {
    const snapshotPath = process.env.BRACE_DOCS_SSR_SNAPSHOT
    if (!snapshotPath || !fs.existsSync(snapshotPath)) {
      throw new Error(
        'Missing BRACE_DOCS_SSR_SNAPSHOT. Run via `pnpm run docs:check-console` (or `pnpm run lint`).',
      )
    }

    const ssrMap = JSON.parse(fs.readFileSync(snapshotPath, 'utf8')) as Record<
      string,
      DemoSsrEntry | string
    >
    const hyScript = typeof ssrMap.__hyScript === 'string' ? ssrMap.__hyScript : ''
    const hyBlocks = Array.from(hyScript.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)).map(
      (match) => match[1] ?? '',
    )

    const issues: Array<string> = []
    const entries = Object.entries(demoModules).sort(([a], [b]) => a.localeCompare(b))
    let testedCount = 0

    for (const [modPath, loader] of entries) {
      const entry = ssrMap[modPath]
      if (!entry || typeof entry === 'string') {
        continue
      }
      testedCount += 1
      let phase = 'hydrate'

      ;(window as unknown as Record<string, unknown>)._$HY = undefined
      for (const code of hyBlocks) {
        // Initialize SolidJS hydration bootstrap state per demo container.
        // oxlint-disable-next-line no-eval
        ;(0, eval)(code)
      }

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation((...args) => {
        issues.push(`[${phase}/warn] ${modPath}: ${args.map(String).join(' ')}`)
      })
      const errorSpy = vi.spyOn(console, 'error').mockImplementation((...args) => {
        issues.push(`[${phase}/error] ${modPath}: ${args.map(String).join(' ')}`)
      })

      const container = document.createElement('div')
      container.innerHTML = entry.html
      document.body.append(container)

      let dispose: (() => void) | undefined
      try {
        const mod = (await loader()) as Record<string, unknown>
        const DemoComp = mod[entry.exportName] as () => any
        dispose = hydrate(() => <DemoComp />, container)
        flush()
        await settle()

        phase = 'interact'
        const controls = container.querySelectorAll(
          'button, [role="button"], [role="combobox"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"]',
        )
        let clicked = 0
        for (const el of controls) {
          if (clicked >= 2) {
            break
          }
          fireEvent.click(el)
          clicked += 1
          await settle()
        }
      } catch (error) {
        issues.push(`[${phase}/throw] ${modPath}: ${String(error)}`)
      } finally {
        phase = 'cleanup'
        try {
          dispose?.()
        } catch (error) {
          issues.push(`[${phase}/throw] ${modPath}: ${String(error)}`)
        }
        flush()
        await settle()
        container.remove()
        warnSpy.mockRestore()
        errorSpy.mockRestore()
      }
    }

    expect(testedCount).toBeGreaterThan(100)
    expect(issues).toEqual([])
  }, 90_000)
})
