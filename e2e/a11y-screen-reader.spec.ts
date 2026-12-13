import { expect, test } from '@playwright/test'

import { gotoScenario } from './helpers'

test.describe('Accessibility tree & assistive technology contracts', () => {
  test('NumberField disabled stepper stays focusableWhenDisabled across boundaries, disabled, and readOnly', async ({
    page,
  }) => {
    const consoleTracker = await gotoScenario(page, 'a11y')
    const inc = page.getByTestId('nf-inc')
    const dec = page.getByTestId('nf-dec')
    const input = page.getByTestId('nf-input')

    // At max=10: Increment omits HTML disabled, has tabindex="-1" + aria-disabled="true", and accepts .focus()
    await expect(inc).not.toHaveAttribute('disabled', '')
    await expect(inc).toHaveAttribute('tabindex', '-1')
    await expect(inc).toHaveAttribute('aria-disabled', 'true')
    await expect(inc).toHaveAttribute('data-disabled', '')
    await expect(dec).not.toHaveAttribute('aria-disabled', 'true')

    await page.getByTestId('nf-section').evaluate((el) => {
      const btn = el.querySelector('[data-testid="nf-inc"]') as HTMLElement
      btn.focus()
    })
    await expect(inc).toBeFocused()

    await expect(page.getByTestId('nf-section')).toMatchAriaSnapshot(`
      - group:
        - button "Decrease": "-"
        - textbox "Quantity": "10"
        - button "Increase" [disabled]: +
      - group:
        - button "Decrease" [disabled]: "-"
        - textbox "Disabled Quantity" [disabled]: "5"
        - button "Increase" [disabled]: +
      - group:
        - button "Decrease" [disabled]: "-"
        - textbox "Readonly Quantity": "5"
        - button "Increase" [disabled]: +
    `)

    // Step down to 0 -> Decrement becomes aria-disabled="true" while Increment re-enables
    await input.focus()
    await page.keyboard.press('Home')
    await expect(input).toHaveValue('0')
    await expect(dec).toHaveAttribute('aria-disabled', 'true')
    await expect(inc).not.toHaveAttribute('aria-disabled', 'true')

    // Disabled & readOnly steppers are also focusableWhenDisabled
    for (const testId of ['nf-disabled-inc', 'nf-disabled-dec', 'nf-ro-inc', 'nf-ro-dec']) {
      const btn = page.getByTestId(testId)
      await expect(btn).not.toHaveAttribute('disabled', '')
      await expect(btn).toHaveAttribute('aria-disabled', 'true')
      await btn.evaluate((el: HTMLElement) => el.focus())
      await expect(btn).toBeFocused()
    }

    consoleTracker.assertZeroIssues()
  })

  test('Switch toggles on Space and Enter without submitting parent <form>', async ({ page }) => {
    const consoleTracker = await gotoScenario(page, 'a11y')
    const sw = page.getByTestId('a11y-switch')

    await expect(sw).toMatchAriaSnapshot(`
      - switch "Notifications"
    `)
    await sw.focus()
    await page.keyboard.press('Enter')
    await expect(sw).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('switch-submits')).toHaveText('0')
    await expect(page.getByTestId('switch-enter-prevented')).toHaveText('true')
    await expect(sw).toMatchAriaSnapshot(`
      - switch "Notifications" [checked]
    `)

    await page.keyboard.press(' ')
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    await expect(page.getByTestId('switch-submits')).toHaveText('0')

    consoleTracker.assertZeroIssues()
  })

  test('Combobox, Select, and Popover expose full ARIA tree, active descendant, and live region announcements', async ({
    page,
  }) => {
    const consoleTracker = await gotoScenario(page, 'a11y')

    // Combobox ARIA contract + polite live status
    const cbInput = page.getByTestId('a11y-cb-input')
    await expect(cbInput).toHaveAttribute('role', 'combobox')
    await expect(cbInput).toHaveAttribute('aria-expanded', 'false')
    await cbInput.click()
    await expect(cbInput).toHaveAttribute('aria-expanded', 'true')
    const listId = await cbInput.getAttribute('aria-controls')
    expect(listId).toBeTruthy()
    await expect(page.locator(`#${listId}`)).toHaveAttribute('role', 'listbox')

    await page.keyboard.press('ArrowDown')
    await expect(cbInput).toHaveAttribute('aria-activedescendant', /.+/)
    const activeId = await cbInput.getAttribute('aria-activedescendant')
    expect(activeId).toBeTruthy()
    await expect(page.locator(`#${activeId}`)).toHaveAttribute('role', 'option')

    const status = page.getByTestId('a11y-cb-status')
    await expect(status).toHaveAttribute('role', 'status')
    await expect(status).toHaveAttribute('aria-live', 'polite')
    await expect(status).toHaveAttribute('aria-atomic', 'true')
    await expect(status).toHaveText('3 results available')

    await cbInput.fill('ap')
    await expect(status).toHaveText('1 results available')

    await expect(page.getByTestId('a11y-cb-popup')).toMatchAriaSnapshot(`
      - status: 1 results available
      - listbox:
        - option "Apricot"
    `)
    await page.keyboard.press('Escape')

    // Select ARIA tree with disabled option
    const selTrigger = page.getByTestId('a11y-sel-trigger')
    await expect(selTrigger).toHaveAttribute('role', 'combobox')
    await selTrigger.click()
    await expect(page.getByTestId('a11y-sel-popup')).toMatchAriaSnapshot(`
      - listbox "Priority":
        - option "One"
        - option "Two" [disabled]
        - option "Three"
    `)
    await page.keyboard.press('Enter')
    await expect(selTrigger).toContainText('One')

    // Popover ARIA dialog named & described by Title / Description
    const popTrigger = page.getByTestId('a11y-pop-trigger')
    await popTrigger.click()
    const popPopup = page.getByTestId('a11y-pop-popup')
    await expect(popPopup).toHaveAttribute('role', 'dialog')
    const labelledBy = await popPopup.getAttribute('aria-labelledby')
    const describedBy = await popPopup.getAttribute('aria-describedby')
    expect(labelledBy).toBeTruthy()
    expect(describedBy).toBeTruthy()
    await expect(page.locator(`#${labelledBy}`)).toHaveText('Account Status')
    await expect(page.locator(`#${describedBy}`)).toHaveText('Verified and active')
    await expect(popPopup).toMatchAriaSnapshot(`
      - dialog "Account Status":
        - heading "Account Status"
        - paragraph: Verified and active
        - button "Dismiss"
    `)

    consoleTracker.assertZeroIssues()
  })
})
