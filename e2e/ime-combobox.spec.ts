import { expect, test } from '@playwright/test'

import { gotoScenario } from './helpers'

test.describe('IME composition & form Enter behavior', () => {
  test('ignores Enter immediately after compositionend (keyCode 13 & 229) without submitting form, then commits after grace window', async ({
    page,
  }) => {
    const consoleTracker = await gotoScenario(page, 'ime')
    const input = page.getByTestId('cb-input')

    await input.click()
    await expect(page.getByTestId('cb-popup')).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByTestId('cb-item-Alpha')).toHaveAttribute('data-highlighted', '')

    // Simulate Safari/WebKit and Android/Gboard immediate post-compositionend Enter (keyCode 13).
    const immediate13 = await input.evaluate((el: HTMLInputElement) => {
      el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: 'a' }))
      el.value = 'Al'
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'Al', isComposing: true }))
      el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'Al' }))
      const enterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        keyCode: 13,
        bubbles: true,
        cancelable: true,
      })
      el.dispatchEvent(enterEvent)
      return { defaultPrevented: enterEvent.defaultPrevented }
    })

    expect(immediate13.defaultPrevented).toBe(true)
    await expect(page.getByTestId('cb-submits')).toHaveText('0')
    await expect(page.getByTestId('cb-selected')).toHaveText('none')
    await expect(page.getByTestId('cb-popup')).toBeVisible()

    // Simulate WebKit/Android post-compositionend Enter where keyCode 229 is still reported.
    const immediate229 = await input.evaluate((el: HTMLInputElement) => {
      el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '东' }))
      el.value = '东京'
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: '东京', isComposing: true }))
      el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '东京' }))
      const enterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        keyCode: 229,
        bubbles: true,
        cancelable: true,
      })
      el.dispatchEvent(enterEvent)
      return { defaultPrevented: enterEvent.defaultPrevented }
    })

    expect(immediate229.defaultPrevented).toBe(true)
    await expect(page.getByTestId('cb-submits')).toHaveText('0')
    await expect(page.getByTestId('cb-selected')).toHaveText('none')
    await expect(page.getByTestId('cb-item-东京')).toBeVisible()

    // Mid-composition Enter (isComposing: true, keyCode: 229) must not commit or submit.
    await input.evaluate((el: HTMLInputElement) => {
      el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: 'd' }))
      el.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Enter',
          keyCode: 229,
          isComposing: true,
          bubbles: true,
          cancelable: true,
        }),
      )
      el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '东京' }))
    })
    await expect(page.getByTestId('cb-submits')).toHaveText('0')

    // After the 50ms grace window, real Enter selects the highlighted item without submitting form.
    await expect(page.getByTestId('cb-item-东京')).toBeVisible()
    await page.waitForTimeout(75)
    await page.keyboard.press('ArrowDown')
    await expect(page.getByTestId('cb-item-东京')).toHaveAttribute('data-highlighted', '')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('cb-selected')).toHaveText('东京')
    await expect(page.getByTestId('cb-submits')).toHaveText('0')

    consoleTracker.assertZeroIssues()
  })

  test('protects Autocomplete inside <form> during IME composition', async ({ page }) => {
    const consoleTracker = await gotoScenario(page, 'ime')
    const input = page.getByTestId('ac-input')

    await input.click()
    await expect(page.getByTestId('ac-popup')).toBeVisible()
    await page.keyboard.press('ArrowDown')

    const immediate = await input.evaluate((el: HTMLInputElement) => {
      el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '樱' }))
      el.value = '樱桃'
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: '樱桃', isComposing: true }))
      el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '樱桃' }))
      const enterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        keyCode: 229,
        bubbles: true,
        cancelable: true,
      })
      el.dispatchEvent(enterEvent)
      return { defaultPrevented: enterEvent.defaultPrevented }
    })

    expect(immediate.defaultPrevented).toBe(true)
    await expect(page.getByTestId('ac-submits')).toHaveText('0')
    await expect(page.getByTestId('ac-selects')).toHaveText('0')

    await expect(page.getByTestId('ac-item-樱桃')).toBeVisible()
    await page.waitForTimeout(75)
    await page.keyboard.press('ArrowDown')
    await expect(page.getByTestId('ac-item-樱桃')).toHaveAttribute('data-highlighted', '')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('ac-selects')).toHaveText('1')
    await expect(page.getByTestId('ac-submits')).toHaveText('0')

    consoleTracker.assertZeroIssues()
  })
})
