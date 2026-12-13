import { expect, test } from '@playwright/test'

import { gotoScenario } from './helpers'

test.describe('Cross-browser overlays, focus restoration, modality, RTL ScrollArea & Slider reset', () => {
  test('Popover focus restoration on Escape, Close, outside click (non-focusable & focusable), and explicit finalFocus', async ({
    page,
  }) => {
    const consoleTracker = await gotoScenario(page, 'overlays')
    const trigger = page.getByTestId('pop-trigger')

    // Escape restores trigger focus
    await trigger.click()
    await expect(page.getByTestId('pop-popup')).toBeVisible()
    await expect(page.getByTestId('pop-inside-btn')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('pop-popup')).toBeHidden()
    await expect(trigger).toBeFocused()

    // Popover.Close click restores trigger focus
    await trigger.click()
    await page.getByTestId('pop-close').click()
    await expect(page.getByTestId('pop-popup')).toBeHidden()
    await expect(trigger).toBeFocused()

    // Outside click on non-focusable <div> restores and keeps focus on trigger (no drop to body)
    await trigger.click()
    await expect(page.getByTestId('pop-popup')).toBeVisible()
    await page.getByTestId('outside-nonfocusable').click()
    await expect(page.getByTestId('pop-popup')).toBeHidden()
    await page.waitForTimeout(20)
    await expect(trigger).toBeFocused()

    // Outside click on focusable <input> closes and leaves focus on outside <input>
    await trigger.click()
    await expect(page.getByTestId('pop-popup')).toBeVisible()
    const outsideInput = page.getByTestId('outside-input')
    await outsideInput.click()
    await expect(page.getByTestId('pop-popup')).toBeHidden()
    await page.waitForTimeout(20)
    await expect(outsideInput).toBeFocused()

    // Explicit finalFocus receives and retains focus after outside click
    await page.getByTestId('pop-final-trigger').click()
    await expect(page.getByTestId('pop-final-popup')).toBeVisible()
    await page.getByTestId('outside-nonfocusable').click()
    await expect(page.getByTestId('pop-final-popup')).toBeHidden()
    await page.waitForTimeout(20)
    await expect(page.getByTestId('pop-final-target')).toBeFocused()

    consoleTracker.assertZeroIssues()
  })

  test('Dialog modal trap, nested Escape, sloppy trap-focus outside press, and explicit finalFocus', async ({
    page,
  }) => {
    const consoleTracker = await gotoScenario(page, 'overlays')
    const modalTrigger = page.getByTestId('dlg-modal-trigger')

    await modalTrigger.click()
    await expect(page.getByTestId('dlg-modal-popup')).toBeVisible()
    await expect(page.getByTestId('dlg-first')).toBeFocused()

    // Tab wraps within modal dialog
    await page.getByTestId('dlg-modal-close').focus()
    await page.keyboard.press('Tab')
    await expect(page.getByTestId('dlg-first')).toBeFocused()

    // Nested child dialog updates --nested-dialogs and Escape closes only child
    await page.getByTestId('dlg-nested-trigger').click()
    await expect(page.getByTestId('dlg-nested-popup')).toBeVisible()
    await expect(page.getByTestId('dlg-modal-popup')).toHaveCSS('--nested-dialogs', '1')
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('dlg-nested-popup')).toBeHidden()
    await expect(page.getByTestId('dlg-modal-popup')).toBeVisible()
    await expect(page.getByTestId('dlg-nested-trigger')).toBeFocused()

    // Escape closes parent modal and restores trigger focus
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('dlg-modal-popup')).toBeHidden()
    await expect(modalTrigger).toBeFocused()

    // modal="trap-focus" sloppy outside click on non-focusable div restores trigger focus cleanly
    const trapTrigger = page.getByTestId('dlg-trap-trigger')
    await trapTrigger.click()
    await expect(page.getByTestId('dlg-trap-popup')).toBeVisible()
    await page.getByTestId('outside-nonfocusable').click()
    await expect(page.getByTestId('dlg-trap-popup')).toBeHidden()
    await page.waitForTimeout(20)
    await expect(trapTrigger).toBeFocused()

    // Explicit finalFocus on trap-focus Dialog survives outside click
    await page.getByTestId('dlg-final-trigger').click()
    await expect(page.getByTestId('dlg-final-popup')).toBeVisible()
    await page.getByTestId('outside-nonfocusable').click()
    await expect(page.getByTestId('dlg-final-popup')).toBeHidden()
    await page.waitForTimeout(20)
    await expect(page.getByTestId('dlg-final-target')).toBeFocused()

    consoleTracker.assertZeroIssues()
  })

  test('Select mouse-open focus preservation, keyboard selection, and outside-press focus restoration', async ({
    page,
  }) => {
    const consoleTracker = await gotoScenario(page, 'overlays')
    const trigger = page.getByTestId('sel-trigger')

    // Real mouse click opens Select and keeps focus on the active option (not pulled back to trigger)
    await trigger.click()
    await expect(page.getByTestId('sel-popup')).toBeVisible()
    await expect(page.getByTestId('sel-item-a')).toBeFocused()

    // ArrowDown -> Enter selects Beta and restores focus to trigger
    await page.keyboard.press('ArrowDown')
    await expect(page.getByTestId('sel-item-b')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('sel-popup')).toBeHidden()
    await expect(trigger).toContainText('Beta')
    await expect(trigger).toBeFocused()

    // Reopen and click outside non-focusable div -> restores and retains focus on trigger
    await trigger.click()
    await expect(page.getByTestId('sel-popup')).toBeVisible()
    const outsideBox = await page.getByTestId('outside-nonfocusable').boundingBox()
    expect(outsideBox).not.toBeNull()
    await page.mouse.click(
      outsideBox!.x + outsideBox!.width / 2,
      outsideBox!.y + outsideBox!.height / 2,
    )
    await expect(page.getByTestId('sel-popup')).toBeHidden()
    await page.waitForTimeout(20)
    await expect(trigger).toBeFocused()

    // Explicit finalFocus on Select survives outside click
    await page.getByTestId('sel-final-trigger').click()
    await expect(page.getByTestId('sel-final-popup')).toBeVisible()
    await page.mouse.click(
      outsideBox!.x + outsideBox!.width / 2,
      outsideBox!.y + outsideBox!.height / 2,
    )
    await expect(page.getByTestId('sel-final-popup')).toBeHidden()
    await page.waitForTimeout(20)
    await expect(page.getByTestId('sel-final-target')).toBeFocused()

    consoleTracker.assertZeroIssues()
  })

  test('PreviewCard touch/pen modality vs keyboard focus and mouse hover', async ({ page }) => {
    const consoleTracker = await gotoScenario(page, 'overlays')
    const trigger = page.getByTestId('pc-trigger')

    // Touch tap does not open PreviewCard
    await trigger.evaluate((el) => {
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
      el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))
      el.focus()
    })
    await page.waitForTimeout(20)
    await expect(page.getByTestId('pc-popup')).toBeHidden()

    // Blur + keyboard focus opens with data-instant="focus"
    await page.getByTestId('pc-before-btn').focus()
    await page.keyboard.press('Tab')
    const focusedOnTrigger = await trigger.evaluate((el) => document.activeElement === el)
    if (!focusedOnTrigger) {
      // macOS Safari skips links on Tab unless Full Keyboard Access is enabled; dispatch keyboard focus path directly
      await trigger.evaluate((el) => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
        el.focus()
      })
    }
    await expect(page.getByTestId('pc-popup')).toBeVisible()
    await expect(page.getByTestId('pc-popup')).toHaveAttribute('data-instant', 'focus')

    // Blur closes PreviewCard
    await page.getByTestId('pc-before-btn').focus()
    await page.waitForTimeout(80)
    await expect(page.getByTestId('pc-popup')).toBeHidden()

    // Switch browser modality back to pointer before testing pen tap without :focus-visible
    await page.getByTestId('outside-nonfocusable').click()
    await trigger.evaluate((el) => {
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'pen' }))
      el.dispatchEvent(new FocusEvent('focus'))
    })
    await page.waitForTimeout(20)
    await expect(page.getByTestId('pc-popup')).toBeHidden()

    // Mouse hover opens and mouseleave closes
    await page.getByTestId('pc-before-btn').focus()
    await trigger.hover()
    await expect(page.getByTestId('pc-popup')).toBeVisible()
    await page.getByTestId('outside-nonfocusable').hover()
    await page.waitForTimeout(80)
    await expect(page.getByTestId('pc-popup')).toBeHidden()

    consoleTracker.assertZeroIssues()
  })

  test('ScrollArea RTL horizontal overflow, CSS vars, and negative thumb transform', async ({
    page,
  }) => {
    const consoleTracker = await gotoScenario(page, 'scroll-slider')
    const viewport = page.getByTestId('sa-viewport')
    const thumbX = page.getByTestId('sa-thumb-x')

    await expect(viewport).toHaveAttribute('data-has-overflow-x', '')
    await expect(viewport).toHaveAttribute('data-has-overflow-y', '')
    await expect(viewport).toHaveAttribute('data-overflow-x-end', '')
    await expect(viewport).not.toHaveAttribute('data-overflow-x-start', '')

    // Scroll left in RTL (negative scrollLeft in Chromium/Firefox/WebKit)
    await viewport.evaluate((el) => {
      el.scrollLeft = -200
      el.dispatchEvent(new Event('scroll'))
    })

    await expect(viewport).toHaveAttribute('data-overflow-x-start', '')
    await expect(viewport).toHaveAttribute('data-overflow-x-end', '')

    const rtlMetrics = await page.evaluate(() => {
      const vp = document.querySelector('[data-testid="sa-viewport"]') as HTMLElement
      const tx = document.querySelector('[data-testid="sa-thumb-x"]') as HTMLElement
      return {
        xStartVar: vp.style.getPropertyValue('--scroll-area-overflow-x-start'),
        transform: tx.style.transform,
      }
    })

    expect(Number.parseFloat(rtlMetrics.xStartVar)).toBeCloseTo(200, 0)
    expect(rtlMetrics.transform).toMatch(/translate3d\(-\d+(\.\d+)?px,\s*0px,\s*0px\)/)

    // Scroll all the way to the RTL end (-400) -> clears data-overflow-x-end
    await viewport.evaluate((el) => {
      el.scrollLeft = -400
      el.dispatchEvent(new Event('scroll'))
    })
    await expect(viewport).not.toHaveAttribute('data-overflow-x-end', '')
    await expect(thumbX).toBeVisible()

    consoleTracker.assertZeroIssues()
  })

  test('Slider native <form> reset restores synchronous and post-reset FormData values', async ({
    page,
  }) => {
    const consoleTracker = await gotoScenario(page, 'scroll-slider')

    const singleThumb = page.getByTestId('slider-single-thumb')
    const singleInput = singleThumb.locator('input[type="range"]')
    await singleInput.focus()
    await page.keyboard.press('PageUp')
    await expect(page.getByTestId('slider-single-readout')).toHaveText('40')

    const rangeThumb0 = page.getByTestId('slider-range-0')
    await rangeThumb0.locator('input[type="range"]').focus()
    await page.keyboard.press('PageUp')
    await expect(page.getByTestId('slider-range-readout')).toHaveText('30,80')

    const expectedSnapshot = JSON.stringify({
      vol: ['30'],
      range: ['20', '80'],
      ctrl: ['65'],
    })

    // Synchronous FormData immediately after native form.reset() must reflect restored defaults & controlled values.
    const immediateResetSnapshot = await page
      .getByTestId('slider-form')
      .evaluate((form: HTMLFormElement) => {
        form.reset()
        const fd = new FormData(form)
        return JSON.stringify({
          vol: fd.getAll('vol'),
          range: fd.getAll('range'),
          ctrl: fd.getAll('ctrl'),
        })
      })
    expect(immediateResetSnapshot).toBe(expectedSnapshot)
    await expect(page.getByTestId('slider-single-readout')).toHaveText('30')
    await expect(page.getByTestId('slider-range-readout')).toHaveText('20,80')

    // Button type="reset" also restores FormData cleanly.
    await singleInput.focus()
    await page.keyboard.press('PageUp')
    await expect(page.getByTestId('slider-single-readout')).toHaveText('40')
    await page.getByTestId('slider-reset-btn').click()
    await expect(page.getByTestId('slider-single-readout')).toHaveText('30')
    await expect(page.getByTestId('slider-form')).toHaveAttribute(
      'data-post-reset-formdata',
      expectedSnapshot,
    )

    consoleTracker.assertZeroIssues()
  })
})
