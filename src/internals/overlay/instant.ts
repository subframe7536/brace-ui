import { REASONS } from '../reasons'

// Keyboard and assistive technology presses have detail 0. Mouse gestures,
// including synthetic drag-release clicks, carry a positive click count.
export function getPressPopupInstantType(
  nextOpen: boolean,
  reason: string | null,
  event: Event | undefined,
): 'click' | 'dismiss' | undefined {
  const isKeyboardClick =
    (reason === REASONS.triggerPress || reason === REASONS.itemPress) &&
    (event as MouseEvent | undefined)?.detail === 0
  if (isKeyboardClick || (nextOpen && reason === REASONS.listNavigation)) {
    return 'click'
  }
  if (
    !nextOpen &&
    (reason === null || reason === REASONS.escapeKey || reason === REASONS.listNavigation)
  ) {
    return 'dismiss'
  }
  return undefined
}
