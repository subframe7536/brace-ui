import { expect, test } from '@playwright/test'

import { trackConsoleIssues } from './helpers'

test.describe('Real HTTP SSR & browser hydration', () => {
  test('renders deterministic SSR HTML, preserves DOM identity & pre-hydration edits, and stays interactive across engines', async ({
    page,
  }) => {
    // 1. Inspect raw HTTP SSR response before client JS runs
    const response = await page.request.get('/ssr')
    expect(response.status()).toBe(200)
    const rawHtml = await response.text()
    expect(rawHtml).toContain('value="server-input"')
    expect(rawHtml).toContain('>server-textarea</textarea>')
    expect(rawHtml).toContain('nonce="e2e-nonce"')
    expect(rawHtml).toContain('data-ssr-issues="[]"')

    // 2. Navigate and hydrate in the real browser with zero console warnings/errors
    const consoleTracker = trackConsoleIssues(page)
    await page.goto('/ssr')
    await page.waitForSelector('html[data-hydrated="true"]')

    const ssrIssuesAttr = await page.locator('#ssr-root').getAttribute('data-ssr-issues')
    expect(ssrIssuesAttr).toBe('[]')

    // Pre-hydration DOM nodes must remain identical (in-place hydration, not remounted)
    const identityCheck = await page.evaluate(() => {
      const pre = (window as unknown as { __PRE_HYDRATE_NODES__: Record<string, Element | null> })
        .__PRE_HYDRATE_NODES__
      return {
        inputSame: pre.input === document.querySelector('[data-testid="ssr-u-input"]'),
        selectSame:
          pre.selectTrigger === document.querySelector('[data-testid="ssr-select-trigger"]'),
        switchSame: pre.switchRoot === document.querySelector('[data-testid="ssr-switch"]'),
      }
    })
    expect(identityCheck).toEqual({ inputSame: true, selectSame: true, switchSame: true })

    // Pre-hydration typed input survives hydration, and native form.reset() restores server-input
    const uInput = page.getByTestId('ssr-u-input')
    await expect(uInput).toHaveValue('typed-before-hydrate')
    await page.locator('[data-testid="ssr-form"]').evaluate((form: HTMLFormElement) => form.reset())
    await expect(uInput).toHaveValue('server-input')

    // Post-hydration interactivity works cleanly
    const sw = page.getByTestId('ssr-switch')
    await expect(sw).toHaveAttribute('aria-checked', 'true')
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'false')

    const selectTrigger = page.getByTestId('ssr-select-trigger')
    await expect(selectTrigger).toContainText('Alpha')
    await selectTrigger.click()
    await expect(page.getByTestId('ssr-select-popup')).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(selectTrigger).toContainText('Beta')

    await page.getByTestId('ssr-popover-trigger').click()
    await expect(page.getByTestId('ssr-popover-popup')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('ssr-popover-popup')).toBeHidden()

    consoleTracker.assertZeroIssues()
  })
})
