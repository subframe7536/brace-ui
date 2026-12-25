import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { hydrate } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  CalendarCompositionFixture,
  InputTextareaFixture,
  MODULE_SSR_FIXTURES,
  OTPFieldFixture,
  PortalFixture,
  ScrollAreaFixture,
  SelectionProjectionFixture,
  SliderPrehydrationFixture,
} from './ssr-hydration.fixtures'

interface SSRModuleSnapshot {
  html: string
  ssrIssues: Array<string>
}

interface SSRRenderedSnapshots {
  isServer: boolean
  hyScript: string
  inputTextarea: string
  otpField: string
  scrollAreaNonced: string
  scrollAreaDisabled: string
  sliderEdgeNonced: string
  sliderEdgeClientOnly: string
  portal: string
  selectionProjection: string
  calendarComposition: Record<'manual' | 'generated', string>
  modules: Record<string, SSRModuleSnapshot>
}

function getExportedModuleNames(): Array<string> {
  const indexContent = fs.readFileSync(path.resolve(process.cwd(), 'src/index.ts'), 'utf8')
  const names: Array<string> = []
  for (const match of indexContent.matchAll(/export \* from '\.\/([^']+)'/g)) {
    const name = match[1]
    if (name && name !== 'types') {
      names.push(name)
    }
  }
  return names.sort()
}

function renderFixturesInNodeSSR(): SSRRenderedSnapshots {
  const script = `
    import { createServer } from 'vite'
    import solid from '@solidjs/vite-plugin'
    const server = await createServer({
      configFile: false,
      logLevel: 'silent',
      plugins: [solid({ solid: { generate: 'ssr', hydratable: true } })],
      ssr: { noExternal: ['@solidjs/web', 'solid-js'] },
    })
    const origWarn = console.warn
    const origError = console.error
    try {
      const web = await server.ssrLoadModule('@solidjs/web')
      const fixtures = await server.ssrLoadModule('/src/internals/ssr-hydration.fixtures.tsx')
      const modules = {}
      for (const [name, Fixture] of Object.entries(fixtures.MODULE_SSR_FIXTURES)) {
        const ssrIssues = []
        console.warn = (...args) => ssrIssues.push('[warn] ' + args.map(String).join(' '))
        console.error = (...args) => ssrIssues.push('[error] ' + args.map(String).join(' '))
        try {
          const html = await web.renderToString(() => Fixture())
          modules[name] = { html, ssrIssues }
        } catch (error) {
          ssrIssues.push('[throw] ' + String(error))
          modules[name] = { html: '', ssrIssues }
        } finally {
          console.warn = origWarn
          console.error = origError
        }
      }
      const out = {
        isServer: web.isServer,
        hyScript: web.generateHydrationScript(),
        inputTextarea: web.renderToString(() => fixtures.InputTextareaFixture()),
        otpField: web.renderToString(() => fixtures.OTPFieldFixture({})),
        scrollAreaNonced: web.renderToString(() => fixtures.ScrollAreaFixture({ nonce: 'ssr-nonce' })),
        scrollAreaDisabled: web.renderToString(() => fixtures.ScrollAreaFixture({ disableStyleElements: true })),
        sliderEdgeNonced: web.renderToString(() => fixtures.SliderPrehydrationFixture({ nonce: 'strict-slider-nonce', thumbAlignment: 'edge' })),
        sliderEdgeClientOnly: web.renderToString(() => fixtures.SliderPrehydrationFixture({ nonce: 'strict-slider-nonce', thumbAlignment: 'edge-client-only' })),
        portal: web.renderToString(() => fixtures.PortalFixture()),
        selectionProjection: web.renderToString(() => fixtures.SelectionProjectionFixture()),
        calendarComposition: {
          manual: web.renderToString(() => fixtures.CalendarCompositionFixture({ manual: true })),
          generated: web.renderToString(() => fixtures.CalendarCompositionFixture({ manual: false })),
        },
        modules,
      }
      process.stdout.write(JSON.stringify(out))
    } finally {
      console.warn = origWarn
      console.error = origError
      await server.close()
    }
  `
  const raw = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: process.cwd(),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
  return JSON.parse(raw) as SSRRenderedSnapshots
}

describe('real SSR and client hydration', () => {
  let snapshots!: SSRRenderedSnapshots
  const exportedModules = getExportedModuleNames()

  beforeAll(() => {
    snapshots = renderFixturesInNodeSSR()
  }, 60_000)

  beforeEach(() => {
    ;(globalThis as Record<string, unknown>)._$HY = {
      events: [],
      completed: new WeakSet(),
      r: {},
      done: false,
    }
  })

  it('covers all 53 public modules exported from src/index.ts', () => {
    expect(exportedModules).toHaveLength(53)
    expect(Object.keys(MODULE_SSR_FIXTURES).sort()).toEqual(exportedModules)
  })

  it('serializes Input and Textarea initial HTML on SSR, preserves pre-hydration edits, and resets properly', () => {
    expect(snapshots.isServer).toBe(true)
    expect(snapshots.inputTextarea).toContain('value="server-input"')
    expect(snapshots.inputTextarea).toContain('value="ctrl-input"')
    expect(snapshots.inputTextarea).toContain('>server-textarea</textarea>')
    expect(snapshots.inputTextarea).toContain('>ctrl-textarea</textarea>')

    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = snapshots.inputTextarea

    const uInput = container.querySelector('[data-testid="u-input"]') as HTMLInputElement
    const cInput = container.querySelector('[data-testid="c-input"]') as HTMLInputElement
    const uTextarea = container.querySelector('[data-testid="u-textarea"]') as HTMLTextAreaElement
    const cTextarea = container.querySelector('[data-testid="c-textarea"]') as HTMLTextAreaElement
    const form = container.querySelector('[data-testid="ssr-form"]') as HTMLFormElement

    // Simulate user typing into uncontrolled fields before hydration runs.
    uInput.value = 'typed-before-hydration'
    uTextarea.value = 'textarea-before-hydration'

    const dispose = hydrate(() => InputTextareaFixture(), container)
    flush()

    // Pre-hydration user edits are preserved; controlled fields remain synced.
    expect(uInput.value).toBe('typed-before-hydration')
    expect(uTextarea.value).toBe('textarea-before-hydration')
    expect(cInput.value).toBe('ctrl-input')
    expect(cTextarea.value).toBe('ctrl-textarea')

    // Native form.reset() restores uncontrolled defaults while preserving controlled values.
    form.reset()
    expect(uInput.value).toBe('server-input')
    expect(uTextarea.value).toBe('server-textarea')
    expect(cInput.value).toBe('ctrl-input')
    expect(cTextarea.value).toBe('ctrl-textarea')

    dispose()
    container.remove()
  })

  it('hydrates OTPField with unique initial ids, values, tab stops, and supports dynamic slot reordering', () => {
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = snapshots.otpField

    const serverInputs = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[data-slot-key]'),
    )
    expect(serverInputs).toHaveLength(3)
    expect(new Set(serverInputs.map((el) => el.id)).size).toBe(3)
    expect(serverInputs.map((el) => el.getAttribute('value'))).toEqual(['4', '5', '6'])
    expect(serverInputs.map((el) => el.getAttribute('tabindex'))).toEqual(['-1', '-1', '0'])

    const [slots, setSlots] = createSignal(['a', 'b', 'c'])
    const dispose = hydrate(() => OTPFieldFixture({ slots }), container)
    flush()

    // Remove and insert slots dynamically after hydration.
    setSlots(['a', 'c', 'd'])
    flush()
    const reorderedInputs = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[data-slot-key]'),
    )
    expect(reorderedInputs.map((el) => el.getAttribute('data-slot-key'))).toEqual(['a', 'c', 'd'])
    expect(reorderedInputs.map((el) => el.value)).toEqual(['4', '5', '6'])

    dispose()
    container.remove()
  })

  it('hydrates ScrollArea cleanly, reconciles shared style ownership, and respects CSP nonce and disableStyleElements', () => {
    expect(snapshots.scrollAreaNonced).toContain('nonce="ssr-nonce"')
    expect(snapshots.scrollAreaDisabled).not.toContain('<style')

    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = snapshots.scrollAreaNonced

    const [showFirst, setShowFirst] = createSignal(true)
    const dispose = hydrate(() => ScrollAreaFixture({ showFirst, nonce: 'ssr-nonce' }), container)
    flush()

    // Post-hydration deduplication leaves a single nonced style tag.
    const stylesAfterHydrate = container.querySelectorAll('style')
    expect(stylesAfterHydrate).toHaveLength(1)
    expect(stylesAfterHydrate[0]?.getAttribute('nonce')).toBe('ssr-nonce')

    // Unmounting first owner transfers ownership to the remaining ScrollArea instance.
    setShowFirst(false)
    flush()
    expect(container.querySelectorAll('style')).toHaveLength(1)

    dispose()
    container.remove()
  })

  it('emits nonced Slider prehydration script on SSR, preserves hydration matching, removes script after hydrate, and omits it in edge-client-only (F22)', () => {
    expect(snapshots.sliderEdgeNonced).toContain('data-base-ui-slider-control')
    expect(snapshots.sliderEdgeNonced).toContain('data-base-ui-slider-indicator')
    expect(snapshots.sliderEdgeNonced).toContain('nonce="strict-slider-nonce"')
    expect(snapshots.sliderEdgeNonced).toContain('<script')
    expect(snapshots.sliderEdgeNonced).toContain('--position:0%')
    expect(snapshots.sliderEdgeNonced).toContain('visibility:hidden')

    expect(snapshots.sliderEdgeClientOnly).not.toContain('data-base-ui-slider-control')
    expect(snapshots.sliderEdgeClientOnly).not.toContain('data-base-ui-slider-indicator')
    expect(snapshots.sliderEdgeClientOnly).not.toContain('<script')

    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = snapshots.sliderEdgeNonced

    const controlBefore = container.querySelector('[data-testid="ssr-slider-control"]')
    const indicatorBefore = container.querySelector('[data-testid="ssr-slider-indicator"]')
    const thumb0Before = container.querySelector('[data-testid="ssr-slider-thumb-0"]')
    const thumb1Before = container.querySelector('[data-testid="ssr-slider-thumb-1"]')
    const scriptsBefore = container.querySelectorAll('script')

    expect(scriptsBefore).toHaveLength(1)
    expect(scriptsBefore[0]?.getAttribute('nonce')).toBe('strict-slider-nonce')
    expect(thumb0Before?.querySelector('script')).toBeNull()
    expect(thumb1Before?.contains(scriptsBefore[0]!)).toBe(true)

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const dispose = hydrate(
      () => SliderPrehydrationFixture({ nonce: 'strict-slider-nonce', thumbAlignment: 'edge' }),
      container,
    )
    flush()

    const completed = (globalThis as { _$HY?: { completed?: WeakSet<Node> } })._$HY?.completed
    expect(warnSpy).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()
    expect(container.querySelector('[data-testid="ssr-slider-control"]')).toBe(controlBefore)
    expect(container.querySelector('[data-testid="ssr-slider-indicator"]')).toBe(indicatorBefore)
    expect(container.querySelector('[data-testid="ssr-slider-thumb-0"]')).toBe(thumb0Before)
    expect(container.querySelector('[data-testid="ssr-slider-thumb-1"]')).toBe(thumb1Before)
    expect(completed?.has(scriptsBefore[0]!)).toBe(true)
    expect(scriptsBefore[0]?.isConnected).toBe(false)
    expect(container.querySelectorAll('script')).toHaveLength(0)

    warnSpy.mockRestore()
    errorSpy.mockRestore()
    dispose()
    container.remove()
  })

  it('claims the exact SSR Slider prehydration script in Solid dev runtime without hydration key miss or fallback (F22)', () => {
    const devHydrateScript = `
      import fs from 'node:fs'
      import os from 'node:os'
      import path from 'node:path'
      import { pathToFileURL } from 'node:url'
      import { build } from 'vite'
      import solid from '@solidjs/vite-plugin'
      import { JSDOM } from 'jsdom'

      const html = process.env.SSR_HTML ?? ''
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brace-f22-dev-'))
      try {
        const entryPath = path.join(tmpDir, 'entry.tsx')
        fs.writeFileSync(
          entryPath,
          [
            "export { hydrate, render } from '@solidjs/web'",
            "export { flush } from 'solid-js'",
            "export { sharedConfig } from 'solid-js/internal'",
            "export { SliderPrehydrationFixture } from " + JSON.stringify(path.resolve('src/internals/ssr-hydration.fixtures.tsx')),
          ].join('\\n'),
        )
        await build({
          configFile: false,
          logLevel: 'silent',
          mode: 'development',
          resolve: { conditions: ['browser', 'development', 'import'] },
          plugins: [solid({ solid: { generate: 'dom', hydratable: true }, refresh: false })],
          build: {
            outDir: tmpDir,
            emptyOutDir: false,
            minify: false,
            lib: { entry: entryPath, formats: ['es'], fileName: 'runner' },
          },
        })

        const dom = new JSDOM('<!doctype html><html><body><div id="app"></div><div id="csr"></div></body></html>')
        for (const key of [
          'window', 'document', 'Node', 'Element', 'HTMLElement', 'SVGElement',
          'Comment', 'Text', 'DocumentFragment', 'CustomEvent', 'Event',
          'MutationObserver', 'getComputedStyle',
        ]) {
          globalThis[key] = dom.window[key]
        }
        globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0)
        globalThis.cancelAnimationFrame = (id) => clearTimeout(id)
        globalThis._$HY = { events: [], completed: new WeakSet(), r: {}, done: false }

        const mod = await import(pathToFileURL(path.join(tmpDir, 'runner.js')).href)
        const container = document.getElementById('app')
        container.innerHTML = html
        const controlBefore = container.querySelector('[data-testid="ssr-slider-control"]')
        const indicatorBefore = container.querySelector('[data-testid="ssr-slider-indicator"]')
        const thumb0Before = container.querySelector('[data-testid="ssr-slider-thumb-0"]')
        const thumb1Before = container.querySelector('[data-testid="ssr-slider-thumb-1"]')
        const scriptBefore = container.querySelector('script')

        const warnings = []
        const errors = []
        const origWarn = console.warn
        const origError = console.error
        console.warn = (...args) => warnings.push(args.map(String).join(' '))
        console.error = (...args) => errors.push(args.map(String).join(' '))

        const dispose = mod.hydrate(
          () => mod.SliderPrehydrationFixture({ nonce: 'strict-slider-nonce', thumbAlignment: 'edge' }),
          container,
        )
        mod.flush()

        console.warn = origWarn
        console.error = origError

        const csrContainer = document.getElementById('csr')
        const disposeCsr = mod.render(
          () => mod.SliderPrehydrationFixture({ nonce: 'strict-slider-nonce', thumbAlignment: 'edge' }),
          csrContainer,
        )
        mod.flush()

        process.stdout.write(JSON.stringify({
          warnings,
          errors,
          sameControl: container.querySelector('[data-testid="ssr-slider-control"]') === controlBefore,
          sameIndicator: container.querySelector('[data-testid="ssr-slider-indicator"]') === indicatorBefore,
          sameThumb0: container.querySelector('[data-testid="ssr-slider-thumb-0"]') === thumb0Before,
          sameThumb1: container.querySelector('[data-testid="ssr-slider-thumb-1"]') === thumb1Before,
          scriptClaimed: Boolean(scriptBefore && globalThis._$HY.completed.has(scriptBefore)),
          unclaimedKeys: mod.sharedConfig?.registry ? [...mod.sharedConfig.registry.keys()] : [],
          scriptConnectedAfter: Boolean(scriptBefore?.isConnected),
          scriptCountAfter: container.querySelectorAll('script').length,
          csrScriptCount: csrContainer.querySelectorAll('script').length,
        }))

        dispose()
        disposeCsr()
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true })
      }
    `
    const raw = execFileSync(process.execPath, ['--input-type=module', '-e', devHydrateScript], {
      cwd: process.cwd(),
      env: { ...process.env, SSR_HTML: snapshots.sliderEdgeNonced },
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    })
    const result = JSON.parse(raw) as {
      warnings: Array<string>
      errors: Array<string>
      sameControl: boolean
      sameIndicator: boolean
      sameThumb0: boolean
      sameThumb1: boolean
      scriptClaimed: boolean
      unclaimedKeys: Array<string>
      scriptConnectedAfter: boolean
      scriptCountAfter: number
      csrScriptCount: number
    }

    expect(result.warnings).toEqual([])
    expect(result.errors).toEqual([])
    expect(result.sameControl).toBe(true)
    expect(result.sameIndicator).toBe(true)
    expect(result.sameThumb0).toBe(true)
    expect(result.sameThumb1).toBe(true)
    expect(result.scriptClaimed).toBe(true)
    expect(result.unclaimedKeys).toEqual([])
    expect(result.scriptConnectedAfter).toBe(false)
    expect(result.scriptCountAfter).toBe(0)
    expect(result.csrScriptCount).toBe(0)
  }, 30_000)

  it('hydrates native Portal alongside sibling elements without mismatch and mounts portal on client', () => {
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = snapshots.portal

    const beforeBefore = container.querySelector('[data-testid="before"]')
    const afterBefore = container.querySelector('[data-testid="after"]')
    const triggerBefore = container.querySelector('[data-testid="portal-trigger"]')

    const dispose = hydrate(() => PortalFixture(), container)
    flush()

    expect(container.querySelector('[data-testid="before"]')).toBe(beforeBefore)
    expect(container.querySelector('[data-testid="after"]')).toBe(afterBefore)
    expect(container.querySelector('[data-testid="portal-trigger"]')).toBe(triggerBefore)
    expect(document.body.querySelector('[data-testid="hydrated-portal-content"]')).not.toBeNull()

    dispose()
    container.remove()
  })

  it('SSR renders and hydrates initially selected Select items and active Tabs panels', () => {
    const container = document.createElement('div')
    container.innerHTML = snapshots.selectionProjection
    document.body.append(container)

    const selectABefore = container.querySelector('[data-testid="ssr-select-a"]')
    const selectBBefore = container.querySelector('[data-testid="ssr-select-b"]')
    const tabABefore = container.querySelector('[data-testid="ssr-tab-a"]')
    const tabBBefore = container.querySelector('[data-testid="ssr-tab-b"]')
    const panelABefore = container.querySelector('[data-testid="ssr-panel-a"]')
    const panelBBefore = container.querySelector('[data-testid="ssr-panel-b"]')

    // Verify SSR HTML already reflects initial selection before hydration runs
    expect(selectABefore?.getAttribute('aria-selected')).toBe('false')
    expect(selectBBefore?.getAttribute('aria-selected')).toBe('true')
    expect(selectBBefore?.hasAttribute('data-selected')).toBe(true)
    expect(tabABefore?.getAttribute('aria-selected')).toBe('false')
    expect(tabBBefore?.getAttribute('aria-selected')).toBe('true')
    expect(tabBBefore?.hasAttribute('data-active')).toBe(true)
    expect(panelABefore?.hasAttribute('hidden')).toBe(true)
    expect(panelBBefore?.hasAttribute('hidden')).toBe(false)

    const dispose = hydrate(() => SelectionProjectionFixture(), container)
    flush()

    // DOM nodes are preserved and selection remains consistent after hydration
    expect(container.querySelector('[data-testid="ssr-select-b"]')).toBe(selectBBefore)
    expect(container.querySelector('[data-testid="ssr-tab-b"]')).toBe(tabBBefore)
    expect(selectBBefore?.getAttribute('aria-selected')).toBe('true')
    expect(tabBBefore?.getAttribute('aria-selected')).toBe('true')
    expect(panelBBefore?.hasAttribute('hidden')).toBe(false)

    // Post-hydration interaction switches active tab and panel cleanly
    tabABefore?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    flush()
    expect(tabABefore?.getAttribute('aria-selected')).toBe('true')
    expect(tabBBefore?.getAttribute('aria-selected')).toBe('false')
    expect(panelABefore?.hasAttribute('hidden')).toBe(false)
    expect(panelBBefore?.hasAttribute('hidden')).toBe(true)

    dispose()
    container.remove()
  })

  it.each(['manual', 'generated'] as const)(
    'keeps %s calendar children, grid topology, and focus through SSR and hydration',
    (composition) => {
      const container = document.createElement('div')
      container.innerHTML = snapshots.calendarComposition[composition]
      document.body.append(container)

      const getDateButtons = () =>
        Array.from(container.querySelectorAll<HTMLButtonElement>('tbody td button'))

      const expectGrid = (showWeekNumbers: boolean) => {
        const headers = Array.from(
          container.querySelectorAll('thead th'),
          (cell) => cell.textContent,
        )
        const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        expect(headers).toEqual([
          ...(showWeekNumbers ? ['Wk'] : []),
          ...(composition === 'manual' ? days : days.map(() => '—')),
        ])
        const rows = Array.from(container.querySelectorAll('tbody > tr'))
        expect(rows.map((row) => row.querySelectorAll('td').length)).toEqual([7, 7, 7, 7, 7])
        expect(
          Array.from(container.querySelectorAll('tbody th'), (cell) => cell.textContent),
        ).toEqual(showWeekNumbers ? ['49', '50', '51', '52', '53'] : [])
        expect(getDateButtons().filter((button) => button.tabIndex === 0)).toHaveLength(1)
      }

      const [showWeekNumbers, setShowWeekNumbers] = createSignal(true)
      let dispose: (() => void) | undefined
      try {
        expectGrid(true)
        const before = getDateButtons()
        dispose = hydrate(
          () =>
            CalendarCompositionFixture({
              manual: composition === 'manual',
              get showWeekNumbers() {
                return showWeekNumbers()
              },
            }),
          container,
        )
        flush()
        expectGrid(true)
        getDateButtons().forEach((button, i) => expect(button).toBe(before[i]))

        const active = getDateButtons().find((button) => button.tabIndex === 0)!
        active.focus()
        setShowWeekNumbers(false)
        flush()
        expectGrid(false)
        expect(document.activeElement).toBe(active)
        getDateButtons().forEach((button, i) => expect(button).toBe(before[i]))
      } finally {
        dispose?.()
        container.remove()
      }
    },
  )

  it.each(exportedModules)(
    'SSR renders and hydrates %s cleanly with zero warnings, preserved DOM nodes, and valid label IDs',
    (moduleName) => {
      const ssrEntry = snapshots.modules[moduleName]
      expect(ssrEntry).toBeDefined()
      expect(ssrEntry!.ssrIssues).toEqual([])
      expect(ssrEntry!.html.length).toBeGreaterThan(0)

      const hyBlocks = Array.from(
        snapshots.hyScript.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),
      ).map((match) => match[1] ?? '')

      ;(window as unknown as Record<string, unknown>)._$HY = undefined
      for (const code of hyBlocks) {
        // Initialize SolidJS hydration bootstrap state per module fixture.
        // oxlint-disable-next-line no-eval
        ;(0, eval)(code)
      }

      const clientIssues: Array<string> = []
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation((...args) => {
        clientIssues.push(`[warn] ${args.map(String).join(' ')}`)
      })
      const errorSpy = vi.spyOn(console, 'error').mockImplementation((...args) => {
        clientIssues.push(`[error] ${args.map(String).join(' ')}`)
      })

      const container = document.createElement('div')
      container.innerHTML = ssrEntry!.html
      document.body.append(container)

      const preHydrateFirstChild = container.firstElementChild
      const Fixture = MODULE_SSR_FIXTURES[moduleName]!
      let dispose: (() => void) | undefined

      try {
        dispose = hydrate(() => Fixture(), container)
        flush()

        expect(clientIssues).toEqual([])
        expect(container.firstElementChild).toBe(preHydrateFirstChild)

        // Verify all rendered aria-labelledby and label[for] references resolve in the document.
        const missingRefs: Array<string> = []
        const labelledElements = container.querySelectorAll('[aria-labelledby]')
        for (const el of labelledElements) {
          const ids = (el.getAttribute('aria-labelledby') ?? '').trim().split(/\s+/).filter(Boolean)
          for (const id of ids) {
            if (document.getElementById(id) === null) {
              missingRefs.push(`${moduleName} missing aria-labelledby #${id}`)
            }
          }
        }
        const labels = container.querySelectorAll('label[for]')
        for (const label of labels) {
          const forId = label.getAttribute('for')
          if (forId && document.getElementById(forId) === null) {
            missingRefs.push(`${moduleName} missing label[for="${forId}"]`)
          }
        }
        expect(missingRefs).toEqual([])
      } finally {
        try {
          dispose?.()
          flush()
        } finally {
          container.remove()
          warnSpy.mockRestore()
          errorSpy.mockRestore()
        }
      }

      expect(clientIssues).toEqual([])
    },
  )
})
