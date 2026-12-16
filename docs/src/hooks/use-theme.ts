import { createEffect, createSignal } from 'solid-js'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'brace-ui-theme'

function applyTheme(next: Theme) {
  if (typeof document === 'undefined') {
    return
  }
  document.documentElement.classList.toggle('dark', next === 'dark')
  document.documentElement.style.colorScheme = next
}

export function useTheme() {
  const [theme, setTheme] = createSignal<Theme>('light')

  createEffect(
    () => true,
    () => {
      if (typeof window === 'undefined') {
        return
      }
      const saved = localStorage.getItem(STORAGE_KEY)
      const initial: Theme =
        saved === 'dark' || saved === 'light'
          ? saved
          : window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
      setTheme(initial)
      applyTheme(initial)
    },
  )

  const toggleTheme = () => {
    const next: Theme = theme() === 'dark' ? 'light' : 'dark'
    setTheme(next)
    applyTheme(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  }

  return { theme, toggleTheme }
}
