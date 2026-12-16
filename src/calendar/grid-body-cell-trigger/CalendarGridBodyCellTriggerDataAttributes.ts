export enum CalendarGridBodyCellTriggerDataAttributes {
  /**
   * Present when the cell is selected.
   */
  selected = 'data-selected',
  /**
   * Present when the cell is disabled.
   */
  disabled = 'data-disabled',
  /**
   * Present when the date is marked unavailable via `isDateUnavailable`.
   */
  unavailable = 'data-unavailable',
  /**
   * Present when the day belongs to an adjacent month outside the current grid's month.
   */
  outsideMonth = 'data-outside-month',
  /**
   * Present when the cell represents today (in day view) or the current month/year.
   */
  today = 'data-today',
  /**
   * Present when the cell is the active roving-focus target.
   */
  focused = 'data-focused',
  /**
   * Present when the cell falls within an active selected range.
   */
  inRange = 'data-in-range',
  /**
   * Present when the cell is the start of the selected range.
   */
  rangeStart = 'data-range-start',
  /**
   * Present when the cell is the end of the selected range.
   */
  rangeEnd = 'data-range-end',
  /**
   * Present when the cell falls within an in-progress hover/focus range preview.
   */
  highlighted = 'data-highlighted',
  /**
   * Present when the cell is the start of the hover/focus range preview.
   */
  highlightedRangeStart = 'data-highlighted-range-start',
  /**
   * Present when the cell is the end of the hover/focus range preview.
   */
  highlightedRangeEnd = 'data-highlighted-range-end',
  /**
   * Present when the cell falls on a weekend day (day view).
   */
  weekend = 'data-weekend',
}
