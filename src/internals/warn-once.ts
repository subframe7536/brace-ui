const warned = new Set<string>()

/**
 * Logs a development-only warning once per unique `key`.
 * No-ops in production builds and on the server.
 */
export function warnOnce(message: string, key: string = message): void {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') {
    return
  }
  if (warned.has(key)) {
    return
  }
  warned.add(key)
  console.warn(`brace-ui: ${message}`)
}

/** Clears the recorded warning keys. Test-only. */
export function resetWarnOnce(): void {
  warned.clear()
}

function hasAccessibleName(element: HTMLElement): boolean {
  if (
    element.getAttribute('aria-label')?.trim() ||
    element.getAttribute('aria-labelledby')?.trim()
  ) {
    return true
  }
  const labels = (element as HTMLInputElement).labels
  return Boolean(labels && labels.length > 0)
}

/**
 * Warns once (development only) when `element` has no accessible name.
 * The check runs on a macrotask after the element is available so label parts
 * (`Field.Label`, `Fieldset.Legend`, `*.Label`) have time to register their ids.
 * Returns a cleanup function that cancels the pending check.
 */
export function warnOnceIfUnnamed(
  element: HTMLElement | null | undefined,
  message: string,
): (() => void) | undefined {
  if (process.env.NODE_ENV === 'production' || !element) {
    return undefined
  }
  const timer = setTimeout(() => {
    if (element.isConnected && !hasAccessibleName(element)) {
      warnOnce(message)
    }
  }, 0)
  return () => clearTimeout(timer)
}
