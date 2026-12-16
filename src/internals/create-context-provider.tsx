import { createContext, useContext } from 'solid-js'
import type { FlowComponent } from 'solid-js'

const MISSING = Symbol('context-missing')

export interface UseContextHook<T extends object> {
  (optional?: false): T
  (optional: true): T | undefined
  (optional?: boolean): T | undefined
}

export interface CreateContextProviderOptions<T extends object> {
  defaultValue?: T
  optional?: boolean
}

export function createContextProvider<T extends object>(
  name: string,
  options: { defaultValue: T; optional?: false },
): readonly [FlowComponent<{ value: T }>, () => T]
export function createContextProvider<T extends object>(
  name: string,
  options: { optional: true; defaultValue?: undefined },
): readonly [FlowComponent<{ value: T }>, () => T | undefined]
export function createContextProvider<T extends object>(
  name: string,
  options?: { defaultValue?: undefined; optional?: false },
): readonly [FlowComponent<{ value: T }>, UseContextHook<T>]
export function createContextProvider<T extends object>(
  name: string,
  options?: CreateContextProviderOptions<T>,
): readonly [FlowComponent<{ value: T }>, (() => T) | (() => T | undefined) | UseContextHook<T>] {
  const hasDefault =
    options !== undefined && 'defaultValue' in options && options.defaultValue !== undefined

  if (hasDefault) {
    const context = createContext<T>(options.defaultValue as T, { name })
    return [context, () => useContext(context)] as const
  }

  const context = createContext<T | typeof MISSING>(MISSING, { name })

  if (options?.optional) {
    return [
      context as FlowComponent<{ value: T }>,
      () => {
        const value = useContext(context)
        return value === MISSING ? undefined : value
      },
    ] as const
  }

  const providerTag = name.endsWith('Provider') ? name : `${name}Provider`
  const message = `brace-ui: ${name}Context is missing. Ensure it is rendered within <${providerTag}>.`

  function useContextHook(optional?: false): T
  function useContextHook(optional: true): T | undefined
  function useContextHook(optional?: boolean): T | undefined
  function useContextHook(optional = false): T | undefined {
    const value = useContext(context)
    if (value === MISSING) {
      if (optional) {
        return undefined
      }
      throw new Error(message)
    }
    return value
  }

  return [context as FlowComponent<{ value: T }>, useContextHook] as const
}
