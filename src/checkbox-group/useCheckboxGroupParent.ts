import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import type { BaseUIChangeEventDetails } from '../internals/event-details'
import type { REASONS } from '../internals/reasons'

const EMPTY_ARRAY: Array<string> = []

export interface UseCheckboxGroupParentParameters {
  allValues?: Accessor<Array<string> | undefined> | undefined
  value: Accessor<Array<string>>
  onValueChange?:
    | ((value: Array<string>, eventDetails: BaseUIChangeEventDetails<typeof REASONS.none>) => void)
    | undefined
}

export interface UseCheckboxGroupParentReturnValue {
  disabledStates: Map<string, boolean>
  /**
   * Reports the `id` of the element a child checkbox exposes.
   */
  registerChildId: (value: string, id: string) => () => void
  getParentProps: (forcedIndeterminate?: boolean) => {
    indeterminate: boolean
    checked: boolean
    'aria-controls': string | undefined
    onCheckedChange: (
      checked: boolean,
      eventDetails: BaseUIChangeEventDetails<typeof REASONS.none>,
    ) => void
  }
  getChildProps: (value: string) => {
    checked: boolean
    onCheckedChange: (
      checked: boolean,
      eventDetails: BaseUIChangeEventDetails<typeof REASONS.none>,
    ) => void
  }
}

const hasSameValues = (a: Array<string>, b: Array<string>) =>
  a === b || (a.length === b.length && a.every((v) => b.includes(v)))

export function useCheckboxGroupParent(
  params: UseCheckboxGroupParentParameters,
): UseCheckboxGroupParentReturnValue {
  const allValues = (): Array<string> => params.allValues?.() ?? EMPTY_ARRAY
  const disabledStates = new Map<string, boolean>()
  const childIds = new Map<string, ReadonlyArray<string>>()

  const [lastChange, setLastChange] = createSignal<{
    proposed: Array<string>
    mixed: Array<string>
    stored?: Array<string>
    from?: Array<string> | undefined
  }>()
  // Capture the selection in the commit that processed the proposal, even when the
  // handler ignored it. A later external change must not replace this snapshot.
  createEffect(lastChange, (change) => {
    if (change) {
      change.stored = untrack(params.value)
    }
  })
  function changeValue(
    proposed: Array<string>,
    mixed: Array<string>,
    details: BaseUIChangeEventDetails<typeof REASONS.none>,
    from?: Array<string>,
  ) {
    const count = untrack(allValues).length
    params.onValueChange?.(proposed, details)
    if (!details.isCanceled) {
      setLastChange({ proposed, from, mixed: mixed.length < count ? mixed : [] })
    }
  }
  let syncChildIdsVersion = 0
  const [childIdsVersion, setChildIdsVersion] = createSignal(0)

  const checked = createMemo(
    (): boolean => allValues().length > 0 && params.value().length === allValues().length,
  )
  const indeterminate = createMemo(
    (): boolean => params.value().length !== allValues().length && params.value().length > 0,
  )
  const valueSet = createMemo(() => new Set<string>(params.value()))
  const computeAriaControls = (): string | undefined =>
    allValues()
      .flatMap((v) => childIds.get(v) ?? EMPTY_ARRAY)
      .join(' ') || undefined
  const ariaControlsMemo = createMemo((): string | undefined => {
    childIdsVersion()
    return computeAriaControls()
  })
  const ariaControls = (): string | undefined => {
    const memoValue = ariaControlsMemo()
    return childIdsVersion() === syncChildIdsVersion ? memoValue : computeAriaControls()
  }

  const registerChildId = (childValue: string, childId: string): (() => void) => {
    childIds.set(childValue, (childIds.get(childValue) ?? EMPTY_ARRAY).concat(childId))
    syncChildIdsVersion += 1
    setChildIdsVersion(syncChildIdsVersion)

    return () => {
      const nextIds = (childIds.get(childValue) ?? EMPTY_ARRAY).filter((id) => id !== childId)
      if (nextIds.length === 0) {
        childIds.delete(childValue)
      } else {
        childIds.set(childValue, nextIds)
      }
      syncChildIdsVersion += 1
      setChildIdsVersion(syncChildIdsVersion)
    }
  }

  const getParentProps: UseCheckboxGroupParentReturnValue['getParentProps'] = (
    forcedIndeterminate,
  ) => ({
    indeterminate: indeterminate(),
    checked: checked(),
    'aria-controls': ariaControls(),
    onCheckedChange(_, eventDetails) {
      const allVals = untrack(allValues)
      const currentValue = untrack(params.value)
      // Restart from outside changes or a partial selection only a nested group knows about.
      const change = untrack(lastChange)
      const last =
        change?.stored &&
        (!forcedIndeterminate || untrack(indeterminate)) &&
        (hasSameValues(currentValue, change.stored) || hasSameValues(currentValue, change.proposed))
          ? change
          : undefined
      const mixed = last?.mixed ?? currentValue
      // Retry an ignored parent change, even when the handler returned a new array.
      const proposed = new Set(
        last && (!last.from || !hasSameValues(currentValue, last.from))
          ? last.proposed
          : currentValue,
      )
      const remembered = new Set(mixed)
      const enabled = allVals.filter((v) => !disabledStates.get(v))
      const allChecked = enabled.every((v) => proposed.has(v))
      const restore =
        !allChecked &&
        !enabled.some((v) => proposed.has(v)) &&
        enabled.some((v) => remembered.has(v))
      const next = allVals.filter((v) =>
        disabledStates.get(v)
          ? currentValue.includes(v)
          : !allChecked && (!restore || remembered.has(v)),
      )
      // Preserve the original order for form dirty checks.
      changeValue(hasSameValues(next, mixed) ? mixed : next, mixed, eventDetails, currentValue)
    },
  })

  const getChildProps: UseCheckboxGroupParentReturnValue['getChildProps'] = (
    childValue: string,
  ) => ({
    checked: valueSet().has(childValue),
    onCheckedChange(nextChecked, eventDetails) {
      const currentValue = untrack(params.value)
      const newValue = currentValue.slice()
      if (nextChecked) {
        if (!newValue.includes(childValue)) {
          newValue.push(childValue)
        }
      } else {
        const index = newValue.indexOf(childValue)
        if (index !== -1) {
          newValue.splice(index, 1)
        }
      }

      changeValue(newValue, newValue, eventDetails)
    },
  })

  return {
    getParentProps,
    getChildProps,
    registerChildId,
    disabledStates,
  }
}
