import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export interface ConsoleTracker {
  assertZeroIssues: () => void
}

export function trackConsoleIssues(page: Page): ConsoleTracker {
  const issues: Array<string> = []

  page.on('console', (msg) => {
    const type = msg.type()
    if (type === 'error' || type === 'warning') {
      const text = msg.text()
      // Ignore Firefox's built-in Bounce Tracking Protection privacy notice on 127.0.0.1.
      if (text.includes('has been classified as a bounce tracker')) {
        return
      }
      issues.push(`[console.${type}] ${text}`)
    }
  })

  page.on('pageerror', (error) => {
    issues.push(`[pageerror] ${error.message}`)
  })

  return {
    assertZeroIssues() {
      expect(issues).toEqual([])
    },
  }
}

export async function gotoScenario(
  page: Page,
  scenario: 'ime' | 'overlays' | 'scroll-slider' | 'a11y',
): Promise<ConsoleTracker> {
  const tracker = trackConsoleIssues(page)
  await page.goto(`/?scenario=${scenario}`)
  await page.waitForSelector('html[data-ready="true"]')
  return tracker
}
