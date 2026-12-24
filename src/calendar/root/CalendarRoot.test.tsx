import { fireEvent, render } from '@solidjs/testing-library'
import { For, createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Field } from '../../field'
import { Form } from '../../form'
import { Calendar } from '../index'
import type {
  CalendarDate,
  CalendarDateRange,
  CalendarRootActions,
  CalendarView,
  CalendarYearMonth,
} from '../index'

const TODAY: CalendarDate = { year: 2026, month: 12, day: 9 }

function DayGrids(props: { showWeekNumbers?: boolean }) {
  const calendar = Calendar.useCalendar()
  return (
    <For each={calendar.months()}>
      {(_month, index) => (
        <Calendar.Grid view="day" monthIndex={index()}>
          <Calendar.GridHead>
            <Calendar.GridHeadRow>
              {(day, index) => (
                <>
                  <Show when={index === 0 && props.showWeekNumbers}>
                    <Calendar.GridHeadCell>Wk</Calendar.GridHeadCell>
                  </Show>
                  <Calendar.GridHeadCell weekday={day()} />
                </>
              )}
            </Calendar.GridHeadRow>
          </Calendar.GridHead>
          <Calendar.GridBody>
            {(weekIndex) => (
              <Calendar.GridRow weekIndex={weekIndex()}>
                {(date, index) => (
                  <>
                    <Show when={index === 0 && props.showWeekNumbers}>
                      <Calendar.WeekNumber weekIndex={weekIndex()} />
                    </Show>
                    <Calendar.GridBodyCell date={date()}>
                      <Calendar.GridBodyCellTrigger />
                    </Calendar.GridBodyCell>
                  </>
                )}
              </Calendar.GridRow>
            )}
          </Calendar.GridBody>
        </Calendar.Grid>
      )}
    </For>
  )
}

function FullCalendar(
  props: Calendar.Root.Props & {
    showWeekNumbers?: boolean
    prevLabel?: string
    nextLabel?: string
    prevStep?: Calendar.PrevTrigger.Props['step']
    nextStep?: Calendar.NextTrigger.Props['step']
  },
) {
  return (
    <Calendar.Root today={TODAY} locale="en-US" {...props}>
      <Calendar.Header>
        <Calendar.PrevTrigger aria-label={props.prevLabel} step={props.prevStep}>
          Prev
        </Calendar.PrevTrigger>
        <Calendar.ViewTrigger>
          <Calendar.Heading />
        </Calendar.ViewTrigger>
        <Calendar.NextTrigger aria-label={props.nextLabel} step={props.nextStep}>
          Next
        </Calendar.NextTrigger>
      </Calendar.Header>

      <DayGrids showWeekNumbers={props.showWeekNumbers} />

      <Calendar.Grid view="month">
        <Calendar.GridBody>
          {(weekIndex) => (
            <Calendar.GridRow weekIndex={weekIndex()}>
              {(date) => (
                <Calendar.GridBodyCell date={date()}>
                  <Calendar.GridBodyCellTrigger />
                </Calendar.GridBodyCell>
              )}
            </Calendar.GridRow>
          )}
        </Calendar.GridBody>
      </Calendar.Grid>

      <Calendar.Grid view="year">
        <Calendar.GridBody>
          {(weekIndex) => (
            <Calendar.GridRow weekIndex={weekIndex()}>
              {(date) => (
                <Calendar.GridBodyCell date={date()}>
                  <Calendar.GridBodyCellTrigger />
                </Calendar.GridBodyCell>
              )}
            </Calendar.GridRow>
          )}
        </Calendar.GridBody>
      </Calendar.Grid>
    </Calendar.Root>
  )
}

function getDayButton(container: HTMLElement, labelSubstring: string): HTMLButtonElement {
  const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('td button'))
  const match = buttons.find(
    (btn) =>
      btn.getAttribute('aria-label')?.includes(labelSubstring) &&
      !btn.hasAttribute('data-outside-month'),
  )
  if (match) {
    return match
  }
  const fallback = buttons.find((btn) => btn.getAttribute('aria-label')?.includes(labelSubstring))
  if (!fallback) {
    throw new Error(`Could not find day button matching "${labelSubstring}"`)
  }
  return fallback
}

function getTabbableDayButtons(container: HTMLElement): Array<HTMLButtonElement> {
  return Array.from(container.querySelectorAll<HTMLButtonElement>('td button')).filter(
    (btn) => btn.tabIndex === 0,
  )
}

describe('calendar', () => {
  describe('single mode', () => {
    it('renders heading, weekdays, today marker, and selects dates uncontrolled', () => {
      const onValueChange =
        vi.fn<(value: CalendarDate | null, details: Calendar.Root.ChangeEventDetails) => void>()
      const { container, getByRole } = render(() => <FullCalendar onValueChange={onValueChange} />)

      expect(getByRole('grid')).toBeTruthy()
      expect(container.textContent).toContain('December 2026')

      const todayBtn = getDayButton(container, 'December 9, 2026')
      expect(todayBtn.getAttribute('aria-current')).toBe('date')
      expect(todayBtn.hasAttribute('data-today')).toBe(true)

      const dec15 = getDayButton(container, 'December 15, 2026')
      fireEvent.click(dec15)

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]![0]).toEqual({ year: 2026, month: 12, day: 15 })
      expect(onValueChange.mock.calls[0]![1].reason).toBe('item-press')
      expect(dec15.hasAttribute('data-selected')).toBe(true)
      expect(dec15.closest('td')?.getAttribute('aria-selected')).toBe('true')
    })

    it('keeps a single tab stop starting on selected date, else today, else clamped to bounds', () => {
      const { container: c1 } = render(() => (
        <FullCalendar defaultValue={{ year: 2026, month: 12, day: 20 }} />
      ))
      const tabbable1 = getTabbableDayButtons(c1)
      expect(tabbable1.length).toBe(1)
      expect(tabbable1[0]!.getAttribute('aria-label')).toContain('December 20, 2026')

      const { container: c2 } = render(() => <FullCalendar />)
      const tabbable2 = getTabbableDayButtons(c2)
      expect(tabbable2.length).toBe(1)
      expect(tabbable2[0]!.getAttribute('aria-label')).toContain('December 9, 2026')

      const { container: c3 } = render(() => (
        <FullCalendar minDate={{ year: 2026, month: 12, day: 15 }} />
      ))
      const tabbable3 = getTabbableDayButtons(c3)
      expect(tabbable3.length).toBe(1)
      expect(tabbable3[0]!.getAttribute('aria-label')).toContain('December 15, 2026')
    })

    it('supports deselectable in single mode and controlled value updates', () => {
      const [val, setVal] = createSignal<CalendarDate | null>({ year: 2026, month: 12, day: 10 })
      const { container } = render(() => (
        <FullCalendar value={val()} onValueChange={setVal} deselectable />
      ))

      const dec10 = getDayButton(container, 'December 10, 2026')
      expect(dec10.hasAttribute('data-selected')).toBe(true)

      fireEvent.click(dec10)
      expect(val()).toBeNull()
      expect(dec10.hasAttribute('data-selected')).toBe(false)

      // External controlled update
      setVal({ year: 2026, month: 12, day: 22 })
      flush()
      expect(getDayButton(container, 'December 22, 2026').hasAttribute('data-selected')).toBe(true)
    })

    it('selects an outside-month day and navigates to its month when outsideDaysSelectable is true', () => {
      const onValueChange =
        vi.fn<(value: CalendarDate | null, details: Calendar.Root.ChangeEventDetails) => void>()
      const { container } = render(() => <FullCalendar onValueChange={onValueChange} />)

      const nov29 = getDayButton(container, 'November 29, 2026')
      expect(nov29.hasAttribute('data-outside-month')).toBe(true)

      fireEvent.click(nov29)
      expect(onValueChange).toHaveBeenCalledWith(
        { year: 2026, month: 11, day: 29 },
        expect.objectContaining({ reason: 'item-press' }),
      )
      expect(container.textContent).toContain('November 2026')
    })

    it('respects outsideDaysSelectable={false}', () => {
      const onValueChange =
        vi.fn<(value: CalendarDate | null, details: Calendar.Root.ChangeEventDetails) => void>()
      const { container } = render(() => (
        <FullCalendar outsideDaysSelectable={false} onValueChange={onValueChange} />
      ))

      const nov29 = getDayButton(container, 'November 29, 2026')
      expect(nov29.hasAttribute('data-outside-month')).toBe(true)
      expect(nov29.hasAttribute('data-disabled')).toBe(true)

      fireEvent.click(nov29)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('has no tab stop and selects nothing when disabled', () => {
      const onValueChange =
        vi.fn<(value: CalendarDate | null, details: Calendar.Root.ChangeEventDetails) => void>()
      const { container, getByRole } = render(() => (
        <FullCalendar disabled onValueChange={onValueChange} />
      ))

      const grid = getByRole('grid')
      expect(grid.getAttribute('aria-disabled')).toBe('true')
      expect(grid.hasAttribute('data-disabled')).toBe(true)
      expect(getTabbableDayButtons(container).length).toBe(0)

      const dec15 = getDayButton(container, 'December 15, 2026')
      expect(dec15.disabled).toBe(true)
      fireEvent.click(dec15)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('allows keyboard focus movement but prevents selection when readOnly', async () => {
      const onValueChange =
        vi.fn<(value: CalendarDate | null, details: Calendar.Root.ChangeEventDetails) => void>()
      const { container, getByRole } = render(() => (
        <FullCalendar readOnly onValueChange={onValueChange} />
      ))

      const grid = getByRole('grid')
      expect(grid.getAttribute('aria-readonly')).toBe('true')
      expect(grid.hasAttribute('data-readonly')).toBe(true)

      const dec9 = getDayButton(container, 'December 9, 2026')
      expect(dec9.tabIndex).toBe(0)

      fireEvent.keyDown(dec9, { key: 'ArrowRight' })
      await Promise.resolve()
      const dec10 = getDayButton(container, 'December 10, 2026')
      expect(dec10.tabIndex).toBe(0)

      fireEvent.click(dec10)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('keeps unavailable dates focusable via keyboard while preventing selection', async () => {
      const onValueChange =
        vi.fn<(value: CalendarDate | null, details: Calendar.Root.ChangeEventDetails) => void>()
      const { container } = render(() => (
        <FullCalendar
          isDateUnavailable={(d) => d.year === 2026 && d.month === 12 && d.day === 10}
          onValueChange={onValueChange}
        />
      ))

      const dec9 = getDayButton(container, 'December 9, 2026')
      fireEvent.keyDown(dec9, { key: 'ArrowRight' })
      await Promise.resolve()

      const dec10 = getDayButton(container, 'December 10, 2026')
      expect(dec10.tabIndex).toBe(0)
      expect(dec10.hasAttribute('data-unavailable')).toBe(true)
      expect(dec10.getAttribute('aria-disabled')).toBe('true')

      fireEvent.click(dec10)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('multiple mode', () => {
    it('toggles multiple sorted dates and respects minSelection/maxSelection', () => {
      const [val, setVal] = createSignal<Array<CalendarDate>>([])
      const { container, getByRole } = render(() => (
        <FullCalendar
          mode="multiple"
          value={val()}
          onValueChange={setVal}
          minSelection={1}
          maxSelection={2}
        />
      ))

      expect(getByRole('grid').getAttribute('aria-multiselectable')).toBe('true')

      fireEvent.click(getDayButton(container, 'December 15, 2026'))
      fireEvent.click(getDayButton(container, 'December 10, 2026'))
      expect(val()).toEqual([
        { year: 2026, month: 12, day: 10 },
        { year: 2026, month: 12, day: 15 },
      ])

      // Blocked by maxSelection={2}
      fireEvent.click(getDayButton(container, 'December 20, 2026'))
      expect(val().length).toBe(2)

      // Deselect one
      fireEvent.click(getDayButton(container, 'December 15, 2026'))
      expect(val()).toEqual([{ year: 2026, month: 12, day: 10 }])

      // Blocked by minSelection={1}
      fireEvent.click(getDayButton(container, 'December 10, 2026'))
      expect(val()).toEqual([{ year: 2026, month: 12, day: 10 }])
    })
  })

  describe('range mode', () => {
    it('selects normalized ranges, previews hover highlights, clears preview on pointerLeave, and cancels on Escape', () => {
      const [range, setRange] = createSignal<CalendarDateRange | null>(null)
      const { container, getByRole } = render(() => (
        <FullCalendar mode="range" value={range()} onValueChange={setRange} />
      ))

      const dec15 = getDayButton(container, 'December 15, 2026')
      const dec12 = getDayButton(container, 'December 12, 2026')
      const dec10 = getDayButton(container, 'December 10, 2026')

      // Start range at Dec 15
      fireEvent.click(dec15)
      expect(range()).toEqual({ start: { year: 2026, month: 12, day: 15 }, end: null })

      // Hover Dec 10 -> highlights 10..15
      fireEvent.pointerEnter(dec10)
      expect(dec10.hasAttribute('data-highlighted-range-start')).toBe(true)
      expect(dec12.hasAttribute('data-highlighted')).toBe(true)
      expect(dec15.hasAttribute('data-highlighted-range-end')).toBe(true)

      // Pointer leaving grid clears hover highlight
      fireEvent.pointerLeave(getByRole('grid'))
      expect(dec10.hasAttribute('data-highlighted-range-start')).toBe(false)
      expect(dec12.hasAttribute('data-highlighted')).toBe(false)

      // Escape cancels in-progress range
      fireEvent.keyDown(dec15, { key: 'Escape' })
      expect(range()).toBeNull()

      // Complete reversed range (Dec 15 -> Dec 10 normalizes to Dec 10..Dec 15)
      fireEvent.click(dec15)
      fireEvent.click(dec10)
      expect(range()).toEqual({
        start: { year: 2026, month: 12, day: 10 },
        end: { year: 2026, month: 12, day: 15 },
      })
      expect(dec10.hasAttribute('data-range-start')).toBe(true)
      expect(dec12.hasAttribute('data-in-range')).toBe(true)
      expect(dec15.hasAttribute('data-range-end')).toBe(true)

      // Clicking a new date when range is complete starts a fresh range
      fireEvent.click(dec12)
      expect(range()).toEqual({ start: { year: 2026, month: 12, day: 12 }, end: null })
      expect(dec10.hasAttribute('data-in-range')).toBe(false)
    })

    it('handles single-day range selection (start === end)', () => {
      const [range, setRange] = createSignal<CalendarDateRange | null>(null)
      const { container } = render(() => (
        <FullCalendar mode="range" value={range()} onValueChange={setRange} />
      ))

      const dec14 = getDayButton(container, 'December 14, 2026')
      fireEvent.click(dec14)
      fireEvent.click(dec14)
      expect(range()).toEqual({
        start: { year: 2026, month: 12, day: 14 },
        end: { year: 2026, month: 12, day: 14 },
      })
      expect(dec14.hasAttribute('data-range-start')).toBe(true)
      expect(dec14.hasAttribute('data-range-end')).toBe(true)
      expect(dec14.hasAttribute('data-in-range')).toBe(true)
    })

    it('enforces minSpan and maxSpan in both forward and reverse order', () => {
      const [range, setRange] = createSignal<CalendarDateRange | null>(null)
      const { container } = render(() => (
        <FullCalendar
          mode="range"
          minSpan={3}
          maxSpan={5}
          value={range()}
          onValueChange={setRange}
        />
      ))

      // Too short (2 days: 10..11) -> resets anchor to 11
      fireEvent.click(getDayButton(container, 'December 10, 2026'))
      fireEvent.click(getDayButton(container, 'December 11, 2026'))
      expect(range()).toEqual({ start: { year: 2026, month: 12, day: 11 }, end: null })

      // Too long (7 days: 11..17) -> resets anchor to 17
      fireEvent.click(getDayButton(container, 'December 17, 2026'))
      expect(range()).toEqual({ start: { year: 2026, month: 12, day: 17 }, end: null })

      // Valid reverse span (4 days: 17 -> 14 normalizes to 14..17)
      fireEvent.click(getDayButton(container, 'December 14, 2026'))
      expect(range()).toEqual({
        start: { year: 2026, month: 12, day: 14 },
        end: { year: 2026, month: 12, day: 17 },
      })
    })

    it('prevents contiguous ranges across unavailable dates unless allowNonContiguousRanges is true', () => {
      const [range1, setRange1] = createSignal<CalendarDateRange | null>(null)
      const { container: c1 } = render(() => (
        <FullCalendar
          mode="range"
          value={range1()}
          onValueChange={setRange1}
          isDateUnavailable={(d) => d.year === 2026 && d.month === 12 && d.day === 12}
        />
      ))

      fireEvent.click(getDayButton(c1, 'December 10, 2026'))
      fireEvent.click(getDayButton(c1, 'December 15, 2026'))
      expect(range1()).toEqual({ start: { year: 2026, month: 12, day: 15 }, end: null })

      // Reverse order across unavailable date is also rejected
      fireEvent.click(getDayButton(c1, 'December 10, 2026'))
      expect(range1()).toEqual({ start: { year: 2026, month: 12, day: 10 }, end: null })

      // With allowNonContiguousRanges={true}, spanning unavailable date is allowed
      const [range2, setRange2] = createSignal<CalendarDateRange | null>(null)
      const { container: c2 } = render(() => (
        <FullCalendar
          mode="range"
          allowNonContiguousRanges
          value={range2()}
          onValueChange={setRange2}
          isDateUnavailable={(d) => d.year === 2026 && d.month === 12 && d.day === 12}
        />
      ))

      fireEvent.click(getDayButton(c2, 'December 10, 2026'))
      fireEvent.click(getDayButton(c2, 'December 15, 2026'))
      expect(range2()).toEqual({
        start: { year: 2026, month: 12, day: 10 },
        end: { year: 2026, month: 12, day: 15 },
      })
    })

    it('previews range as focus moves via keyboard in range mode', () => {
      const [range, setRange] = createSignal<CalendarDateRange | null>(null)
      const { container } = render(() => (
        <FullCalendar mode="range" value={range()} onValueChange={setRange} />
      ))

      const dec10 = getDayButton(container, 'December 10, 2026')
      const dec13 = getDayButton(container, 'December 13, 2026')
      const dec11 = getDayButton(container, 'December 11, 2026')

      fireEvent.click(dec10)
      fireEvent.focus(dec13)
      expect(dec10.hasAttribute('data-highlighted-range-start')).toBe(true)
      expect(dec11.hasAttribute('data-highlighted')).toBe(true)
      expect(dec13.hasAttribute('data-highlighted-range-end')).toBe(true)
    })
  })

  describe('multi-month layout and navigation triggers', () => {
    it('renders two consecutive months and moves focus across them without turning visibleMonth', async () => {
      const { container, getAllByRole } = render(() => <FullCalendar numberOfMonths={2} />)

      expect(getAllByRole('grid').length).toBe(2)
      expect(container.textContent).toContain('December 2026 – January 2027')

      // Arrow from Dec 31 to Jan 1 stays in Dec 2026 – Jan 2027 window
      const dec31 = getDayButton(container, 'December 31, 2026')
      fireEvent.keyDown(dec31, { key: 'ArrowRight' })
      await Promise.resolve()
      expect(container.textContent).toContain('December 2026 – January 2027')
      expect(getDayButton(container, 'January 1, 2027').tabIndex).toBe(0)

      // Arrow past Jan 31 turns window to Feb 2027 – Mar 2027
      const jan31 = getDayButton(container, 'January 31, 2027')
      fireEvent.keyDown(jan31, { key: 'ArrowRight' })
      await Promise.resolve()
      expect(container.textContent).toContain('February 2027 – March 2027')
    })

    it('moves DOM focus with ArrowRight after shifting a fixed two-grid multi-month calendar by 1 month', async () => {
      const renderGrid = (monthIndex: number) => (
        <Calendar.Grid monthIndex={monthIndex}>
          <Calendar.GridHead>
            <Calendar.GridHeadRow>
              {(day) => <Calendar.GridHeadCell weekday={day()} />}
            </Calendar.GridHeadRow>
          </Calendar.GridHead>
          <Calendar.GridBody>
            {(weekIndex) => (
              <Calendar.GridRow weekIndex={weekIndex()}>
                {(date) => (
                  <Calendar.GridBodyCell date={date()}>
                    <Calendar.GridBodyCellTrigger />
                  </Calendar.GridBodyCell>
                )}
              </Calendar.GridRow>
            )}
          </Calendar.GridBody>
        </Calendar.Grid>
      )

      const { container, getByText } = render(() => (
        <Calendar.Root today={TODAY} locale="en-US" numberOfMonths={2}>
          <Calendar.Header>
            <Calendar.PrevTrigger>Prev</Calendar.PrevTrigger>
            <Calendar.Heading />
            <Calendar.NextTrigger>Next</Calendar.NextTrigger>
          </Calendar.Header>
          {renderGrid(0)}
          {renderGrid(1)}
        </Calendar.Root>
      ))

      expect(container.textContent).toContain('December 2026 – January 2027')

      fireEvent.click(getByText('Next'))
      flush()
      expect(container.textContent).toContain('January 2027 – February 2027')

      const jan9 = getDayButton(container, 'January 9, 2027')
      jan9.focus()
      expect(document.activeElement).toBe(jan9)

      fireEvent.keyDown(jan9, { key: 'ArrowRight' })
      await Promise.resolve()

      const jan10 = getDayButton(container, 'January 10, 2027')
      expect(document.activeElement).toBe(jan10)
    })

    it('steps by 1 month by default and by numberOfMonths when pagedNavigation is true', () => {
      const { container: c1, getByText: getByText1 } = render(() => (
        <FullCalendar numberOfMonths={2} pagedNavigation={false} />
      ))
      fireEvent.click(getByText1('Next'))
      expect(c1.textContent).toContain('January 2027 – February 2027')
      expect(getTabbableDayButtons(c1).length).toBe(1)

      const { container: c2, getByText: getByText2 } = render(() => (
        <FullCalendar numberOfMonths={2} pagedNavigation />
      ))
      fireEvent.click(getByText2('Next'))
      expect(c2.textContent).toContain('February 2027 – March 2027')
      fireEvent.click(getByText2('Prev'))
      expect(c2.textContent).toContain('December 2026 – January 2027')
    })

    it('supports default and custom prev/next aria-labels and explicit year/decade steps', () => {
      const { getByText } = render(() => (
        <FullCalendar
          prevLabel="Previous year"
          nextLabel="Next year"
          prevStep="year"
          nextStep="year"
        />
      ))

      const prevBtn = getByText('Prev')
      const nextBtn = getByText('Next')
      expect(prevBtn.getAttribute('aria-label')).toBe('Previous year')
      expect(nextBtn.getAttribute('aria-label')).toBe('Next year')

      fireEvent.click(nextBtn)
      expect(nextBtn.closest('[role="application"]')?.textContent).toContain('December 2027')
      fireEvent.click(prevBtn)
      expect(prevBtn.closest('[role="application"]')?.textContent).toContain('December 2026')
    })
  })

  describe('views and week numbers', () => {
    it('drills up day -> month -> year and back down to day', () => {
      const { container, getByRole } = render(() => <FullCalendar />)

      const viewTrigger = container.querySelector<HTMLButtonElement>(
        '[data-view="day"] button[aria-live="polite"]',
      )!
      expect(viewTrigger.textContent).toBe('December 2026')

      // day -> month
      fireEvent.click(viewTrigger)
      expect(getByRole('grid').getAttribute('data-view')).toBe('month')
      expect(viewTrigger.textContent).toBe('2026')

      // month -> year
      fireEvent.click(viewTrigger)
      expect(getByRole('grid').getAttribute('data-view')).toBe('year')
      expect(viewTrigger.textContent).toBe('2016 – 2027')
      expect(viewTrigger.disabled).toBe(true)

      // Pick year 2025 -> drills down to month view
      const year2025 = Array.from(container.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === '2025',
      )!
      fireEvent.click(year2025)
      expect(getByRole('grid').getAttribute('data-view')).toBe('month')
      expect(viewTrigger.textContent).toBe('2025')

      // Pick March -> drills down to day view showing March 2025
      const marBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === 'Mar',
      )!
      fireEvent.click(marBtn)
      expect(getByRole('grid').getAttribute('data-view')).toBe('day')
      expect(viewTrigger.textContent).toBe('March 2025')
    })

    it('navigates month and year grids with keyboard and drills down on Escape', async () => {
      const { container, getByRole } = render(() => <FullCalendar defaultView="year" />)

      expect(getByRole('grid').getAttribute('data-view')).toBe('year')
      const y2026 = Array.from(container.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === '2026',
      )!
      expect(y2026.tabIndex).toBe(0)

      // Home -> first year of page (2016), PageDown -> next decade page (2028)
      fireEvent.keyDown(y2026, { key: 'Home' })
      await Promise.resolve()
      const y2016 = Array.from(container.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === '2016',
      )!
      expect(y2016.tabIndex).toBe(0)

      fireEvent.keyDown(y2016, { key: 'PageDown' })
      await Promise.resolve()
      expect(container.textContent).toContain('2028 – 2039')

      // Escape: year -> month
      const y2028 = Array.from(container.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === '2028',
      )!
      fireEvent.keyDown(y2028, { key: 'Escape' })
      await Promise.resolve()
      expect(getByRole('grid').getAttribute('data-view')).toBe('month')

      // ArrowDown in 3-col month grid moves by +3 months (Dec 2028 -> Mar 2029)
      const decBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === 'Dec',
      )!
      fireEvent.keyDown(decBtn, { key: 'Home' })
      await Promise.resolve()
      const janBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === 'Jan',
      )!
      expect(janBtn.tabIndex).toBe(0)

      fireEvent.keyDown(janBtn, { key: 'ArrowDown' })
      await Promise.resolve()
      const aprBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === 'Apr',
      )!
      expect(aprBtn.tabIndex).toBe(0)

      // Escape: month -> day
      fireEvent.keyDown(aprBtn, { key: 'Escape' })
      await Promise.resolve()
      expect(getByRole('grid').getAttribute('data-view')).toBe('day')
    })

    it('supports minView="month" and minView="year" as direct period pickers', () => {
      const onMonthChange =
        vi.fn<(value: CalendarDate | null, details: Calendar.Root.ChangeEventDetails) => void>()
      const { container: c1, getByRole: getByRole1 } = render(() => (
        <FullCalendar minView="month" onValueChange={onMonthChange} />
      ))

      expect(getByRole1('grid').getAttribute('data-view')).toBe('month')
      const junBtn = Array.from(c1.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === 'Jun',
      )!
      fireEvent.click(junBtn)
      expect(onMonthChange).toHaveBeenCalledWith(
        { year: 2026, month: 6, day: 1 },
        expect.objectContaining({ reason: 'item-press' }),
      )

      const onYearChange =
        vi.fn<(value: CalendarDate | null, details: Calendar.Root.ChangeEventDetails) => void>()
      const { container: c2, getByRole: getByRole2 } = render(() => (
        <FullCalendar minView="year" onValueChange={onYearChange} />
      ))
      expect(getByRole2('grid').getAttribute('data-view')).toBe('year')
      const y2024 = Array.from(c2.querySelectorAll<HTMLButtonElement>('td button')).find(
        (b) => b.textContent === '2024',
      )!
      // Escape does not drill below minView="year"
      fireEvent.keyDown(y2024, { key: 'Escape' })
      expect(getByRole2('grid').getAttribute('data-view')).toBe('year')

      fireEvent.click(y2024)
      expect(onYearChange).toHaveBeenCalledWith(
        { year: 2024, month: 1, day: 1 },
        expect.objectContaining({ reason: 'item-press' }),
      )
    })

    it('renders ISO week numbers via Calendar.WeekNumber', () => {
      const { container } = render(() => <FullCalendar weekStartsOn={1} showWeekNumbers />)
      const weekHeaders = Array.from(
        container.querySelectorAll<HTMLTableCellElement>('th[data-week-number]'),
      )
      expect(weekHeaders.length).toBeGreaterThanOrEqual(5)
      expect(weekHeaders.map((th) => th.textContent)).toContain('50')
      expect(weekHeaders[0]!.getAttribute('scope')).toBe('row')
    })
  })

  describe('keyboard navigation, clamping, locale, and RTL', () => {
    it('ignores navigation keys while Ctrl, Meta, or Alt is held but keeps Shift+PageDown', async () => {
      const { container } = render(() => <FullCalendar />)

      const dec9 = getDayButton(container, 'December 9, 2026')
      dec9.focus()

      for (const modifier of ['ctrlKey', 'metaKey', 'altKey'] as const) {
        for (const key of ['ArrowRight', 'Home', 'PageDown']) {
          const notPrevented = fireEvent.keyDown(dec9, { key, [modifier]: true })
          await Promise.resolve()
          expect(notPrevented).toBe(true)
          expect(getDayButton(container, 'December 9, 2026').tabIndex).toBe(0)
        }
      }

      const prevented = !fireEvent.keyDown(dec9, { key: 'PageDown', shiftKey: true })
      await Promise.resolve()
      expect(prevented).toBe(true)
      expect(getDayButton(container, 'December 9, 2027').tabIndex).toBe(0)
    })

    it('navigates days with Arrow, Home, End, PageUp, PageDown, and Shift+PageDown', async () => {
      const { container } = render(() => <FullCalendar />)

      const dec9 = getDayButton(container, 'December 9, 2026')
      expect(dec9.tabIndex).toBe(0)
      dec9.focus()

      fireEvent.keyDown(dec9, { key: 'ArrowRight' })
      await Promise.resolve()
      expect(getDayButton(container, 'December 10, 2026').tabIndex).toBe(0)

      fireEvent.keyDown(getDayButton(container, 'December 10, 2026'), { key: 'ArrowDown' })
      await Promise.resolve()
      expect(getDayButton(container, 'December 17, 2026').tabIndex).toBe(0)

      fireEvent.keyDown(getDayButton(container, 'December 17, 2026'), { key: 'Home' })
      await Promise.resolve()
      expect(getDayButton(container, 'December 13, 2026').tabIndex).toBe(0)

      fireEvent.keyDown(getDayButton(container, 'December 13, 2026'), { key: 'End' })
      await Promise.resolve()
      expect(getDayButton(container, 'December 19, 2026').tabIndex).toBe(0)

      fireEvent.keyDown(getDayButton(container, 'December 19, 2026'), { key: 'PageDown' })
      await Promise.resolve()
      expect(container.textContent).toContain('January 2027')
      expect(getDayButton(container, 'January 19, 2027').tabIndex).toBe(0)

      fireEvent.keyDown(getDayButton(container, 'January 19, 2027'), {
        key: 'PageUp',
        shiftKey: true,
      })
      await Promise.resolve()
      expect(container.textContent).toContain('January 2026')
    })

    it('clamps month-end days on PageDown and leap day on Shift+PageDown', async () => {
      const { container } = render(() => (
        <FullCalendar defaultFocusedDate={{ year: 2026, month: 1, day: 31 }} />
      ))

      const jan31 = getDayButton(container, 'January 31, 2026')
      fireEvent.keyDown(jan31, { key: 'PageDown' })
      await Promise.resolve()
      expect(container.textContent).toContain('February 2026')
      expect(getDayButton(container, 'February 28, 2026').tabIndex).toBe(0)

      const { container: cLeap } = render(() => (
        <FullCalendar defaultFocusedDate={{ year: 2024, month: 2, day: 29 }} />
      ))
      const feb29 = getDayButton(cLeap, 'February 29, 2024')
      fireEvent.keyDown(feb29, { key: 'PageDown', shiftKey: true })
      await Promise.resolve()
      expect(cLeap.textContent).toContain('February 2025')
      expect(getDayButton(cLeap, 'February 28, 2025').tabIndex).toBe(0)
    })

    it('stops keyboard navigation at minDate and maxDate bounds', async () => {
      const { container } = render(() => (
        <FullCalendar
          defaultFocusedDate={{ year: 2026, month: 12, day: 10 }}
          minDate={{ year: 2026, month: 12, day: 9 }}
          maxDate={{ year: 2026, month: 12, day: 11 }}
        />
      ))

      const dec10 = getDayButton(container, 'December 10, 2026')
      fireEvent.keyDown(dec10, { key: 'PageUp' })
      await Promise.resolve()
      expect(getDayButton(container, 'December 9, 2026').tabIndex).toBe(0)

      fireEvent.keyDown(getDayButton(container, 'December 9, 2026'), { key: 'PageDown' })
      await Promise.resolve()
      expect(getDayButton(container, 'December 11, 2026').tabIndex).toBe(0)
    })

    it('defaults week start from locale and allows explicit weekStartsOn override', () => {
      const { container: frContainer } = render(() => <FullCalendar locale="fr-FR" />)
      const frFirstHeader = frContainer.querySelector<HTMLTableCellElement>('thead th')!
      expect(frFirstHeader.getAttribute('abbr')?.toLowerCase()).toContain('lundi')

      const { container: overrideContainer } = render(() => (
        <FullCalendar locale="en-US" weekStartsOn={1} />
      ))
      const overrideFirstHeader = overrideContainer.querySelector<HTMLTableCellElement>('thead th')!
      expect(overrideFirstHeader.getAttribute('abbr')).toBe('Monday')
    })

    it('accepts an Intl.Locale or a locale list, using the first entry of a list', () => {
      const { container: objectContainer } = render(() => (
        <FullCalendar locale={new Intl.Locale('fr-FR')} />
      ))
      expect(
        objectContainer.querySelector('thead th')!.getAttribute('abbr')?.toLowerCase(),
      ).toContain('lundi')

      const { container: listContainer } = render(() => (
        <FullCalendar locale={['de-DE', 'en-US']} />
      ))
      expect(listContainer.querySelector('thead th')!.getAttribute('abbr')).toBe('Montag')
    })

    it('mirrors ArrowLeft and ArrowRight in RTL direction', async () => {
      const { container } = render(() => (
        <DirectionProvider direction="rtl">
          <FullCalendar />
        </DirectionProvider>
      ))

      const dec9 = getDayButton(container, 'December 9, 2026')
      fireEvent.keyDown(dec9, { key: 'ArrowLeft' })
      await Promise.resolve()
      expect(getDayButton(container, 'December 10, 2026').tabIndex).toBe(0)

      fireEvent.keyDown(getDayButton(container, 'December 10, 2026'), { key: 'ArrowRight' })
      await Promise.resolve()
      expect(getDayButton(container, 'December 9, 2026').tabIndex).toBe(0)
    })
  })

  describe('bounds, controlled props, cancelable events, form/field, and imperative API', () => {
    it('disables Prev/Next triggers at minDate/maxDate boundaries', () => {
      const { getByText } = render(() => (
        <FullCalendar
          minDate={{ year: 2026, month: 12, day: 1 }}
          maxDate={{ year: 2026, month: 12, day: 31 }}
        />
      ))

      expect((getByText('Prev') as HTMLButtonElement).disabled).toBe(true)
      expect((getByText('Next') as HTMLButtonElement).disabled).toBe(true)
    })

    it('supports controlled visibleMonth and cancelable focus/month/view changes', async () => {
      const [ym, setYm] = createSignal<CalendarYearMonth>({ year: 2026, month: 12 })
      const onVisibleMonthChange =
        vi.fn<(next: CalendarYearMonth, details: Calendar.Root.ChangeEventDetails) => void>()

      const { container, getByText } = render(() => (
        <FullCalendar visibleMonth={ym()} onVisibleMonthChange={onVisibleMonthChange} />
      ))

      // Controlled visibleMonth stays at Dec 2026 until parent updates it
      fireEvent.click(getByText('Next'))
      expect(onVisibleMonthChange).toHaveBeenCalledWith(
        { year: 2027, month: 1 },
        expect.objectContaining({ reason: 'trigger-press' }),
      )
      expect(container.textContent).toContain('December 2026')

      setYm({ year: 2027, month: 2 })
      flush()
      expect(container.textContent).toContain('February 2027')

      // Canceling onFocusedDateChange keeps focus on previous day
      const { container: cCancelFocus } = render(() => (
        <FullCalendar
          onFocusedDateChange={(_next, details) => {
            details.cancel()
          }}
        />
      ))
      const dec9 = getDayButton(cCancelFocus, 'December 9, 2026')
      fireEvent.keyDown(dec9, { key: 'ArrowRight' })
      await Promise.resolve()
      expect(getDayButton(cCancelFocus, 'December 9, 2026').tabIndex).toBe(0)

      // Canceling onViewChange keeps current view
      const { container: cCancelView, getByRole } = render(() => (
        <FullCalendar
          onViewChange={(_next: CalendarView, details) => {
            details.cancel()
          }}
        />
      ))
      const viewTrigger = cCancelView.querySelector<HTMLButtonElement>(
        '[data-view="day"] button[aria-live="polite"]',
      )!
      fireEvent.click(viewTrigger)
      expect(getByRole('grid').getAttribute('data-view')).toBe('day')
    })

    it('supports details.cancel() and event.preventBaseUIHandler()', () => {
      const { container } = render(() => (
        <FullCalendar
          onValueChange={(_val, details) => {
            details.cancel()
          }}
        />
      ))

      const dec15 = getDayButton(container, 'December 15, 2026')
      fireEvent.click(dec15)
      expect(dec15.hasAttribute('data-selected')).toBe(false)

      const onValueChange =
        vi.fn<(value: CalendarDate | null, details: Calendar.Root.ChangeEventDetails) => void>()
      const { container: c2 } = render(() => (
        <Calendar.Root today={TODAY} onValueChange={onValueChange}>
          <Calendar.Grid>
            <Calendar.GridBody>
              {(weekIndex) => (
                <Calendar.GridRow weekIndex={weekIndex()}>
                  {(date) => (
                    <Calendar.GridBodyCell date={date()}>
                      <Calendar.GridBodyCellTrigger
                        onClick={(e) => {
                          e.preventBaseUIHandler()
                        }}
                      />
                    </Calendar.GridBodyCell>
                  )}
                </Calendar.GridRow>
              )}
            </Calendar.GridBody>
          </Calendar.Grid>
        </Calendar.Root>
      ))

      fireEvent.click(getDayButton(c2, 'December 15, 2026'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('integrates with Form and Field including hidden input and reset', () => {
      const { container } = render(() => (
        <Form>
          <Field.Root name="birthday">
            <Field.Label>Birthday</Field.Label>
            <FullCalendar defaultValue={{ year: 2026, month: 12, day: 1 }} />
          </Field.Root>
        </Form>
      ))

      const input = container.querySelector<HTMLInputElement>('input[name="birthday"]')!
      expect(input.value).toBe('2026-12-01')

      fireEvent.click(getDayButton(container, 'December 15, 2026'))
      expect(input.value).toBe('2026-12-15')

      const form = container.querySelector('form')!
      fireEvent.reset(form)
      expect(input.value).toBe('2026-12-01')
    })

    it('exposes actionsRef and Calendar.useCalendar()', () => {
      let actions: CalendarRootActions | undefined

      function HookProbe() {
        const cal = Calendar.useCalendar()
        return <span data-testid="probe">{cal.headingText()}</span>
      }

      const { getByTestId } = render(() => (
        <Calendar.Root
          today={TODAY}
          locale="en-US"
          actionsRef={(a) => {
            actions = a
          }}
        >
          <HookProbe />
        </Calendar.Root>
      ))

      expect(getByTestId('probe').textContent).toBe('December 2026')
      actions?.navigateToMonth({ year: 2027, month: 3 })
      flush()
      expect(getByTestId('probe').textContent).toBe('March 2027')
    })

    it('supports render prop and functional class/style', () => {
      let rootEl: HTMLElement | undefined
      const { container } = render(() => (
        <Calendar.Root
          today={TODAY}
          disabled
          ref={(el) => {
            rootEl = el
          }}
          class={(state) => (state.disabled ? 'is-disabled' : 'is-enabled')}
          style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
          render={(props) => <section {...props} data-custom="true" />}
        />
      ))

      const section = container.querySelector('section[data-custom="true"]')!
      expect(section).toBeTruthy()
      expect(rootEl).toBe(section)
      expect(section.classList.contains('is-disabled')).toBe(true)
      expect((section as HTMLElement).style.opacity).toBe('0.5')
    })

    it('renders week numbers from the row index', () => {
      const { container } = render(() => (
        <Calendar.Root today={TODAY} weekStartsOn={1} locale="en-US">
          <Calendar.Grid>
            <Calendar.GridHead>
              <Calendar.GridHeadRow>
                {(day, index) => (
                  <>
                    <Show when={index === 0}>
                      <Calendar.GridHeadCell>Wk</Calendar.GridHeadCell>
                    </Show>
                    <Calendar.GridHeadCell weekday={day()} />
                  </>
                )}
              </Calendar.GridHeadRow>
            </Calendar.GridHead>
            <Calendar.GridBody>
              {(weekIndex) => (
                <Calendar.GridRow weekIndex={weekIndex()}>
                  {(date, index) => (
                    <>
                      <Show when={index === 0}>
                        <Calendar.WeekNumber weekIndex={weekIndex()} />
                      </Show>
                      <Calendar.GridBodyCell date={date()}>
                        <Calendar.GridBodyCellTrigger />
                      </Calendar.GridBodyCell>
                    </>
                  )}
                </Calendar.GridRow>
              )}
            </Calendar.GridBody>
          </Calendar.Grid>
        </Calendar.Root>
      ))

      const weekNumbers = Array.from(
        container.querySelectorAll<HTMLElement>('th[data-week-number]'),
      ).map((el) => el.textContent?.trim())
      expect(weekNumbers).toEqual(['49', '50', '51', '52', '53'])
    })

    it('supports zero-argument render callbacks in GridRow and GridHeadRow', () => {
      const { container } = render(() => (
        <Calendar.Root today={TODAY} locale="en-US">
          <Calendar.Grid>
            <Calendar.GridHead>
              <Calendar.GridHeadRow>{() => <th>—</th>}</Calendar.GridHeadRow>
            </Calendar.GridHead>
            <Calendar.GridBody>
              {() => <Calendar.GridRow weekIndex={0}>{() => <td>—</td>}</Calendar.GridRow>}
            </Calendar.GridBody>
          </Calendar.Grid>
        </Calendar.Root>
      ))

      const headCells = Array.from(container.querySelectorAll('thead th'))
      expect(headCells).toHaveLength(7)
      expect(headCells.every((cell) => cell.textContent === '—')).toBe(true)

      const firstRowCells = Array.from(container.querySelectorAll('tbody tr:first-child td'))
      expect(firstRowCells).toHaveLength(7)
      expect(firstRowCells.every((cell) => cell.textContent === '—')).toBe(true)
    })

    it('supports returning extra cells at the first iterator index', () => {
      const { container } = render(() => (
        <Calendar.Root today={TODAY} weekStartsOn={1} locale="en-US">
          <Calendar.Grid>
            <Calendar.GridHead>
              <Calendar.GridHeadRow>
                {(_item, index) => (
                  <>
                    <Show when={index === 0}>
                      <Calendar.GridHeadCell>Wk</Calendar.GridHeadCell>
                    </Show>
                    <th>—</th>
                  </>
                )}
              </Calendar.GridHeadRow>
            </Calendar.GridHead>
            <Calendar.GridBody>
              {(weekIndex) => (
                <Calendar.GridRow weekIndex={weekIndex()}>
                  {(_item, index) => (
                    <>
                      <Show when={index === 0}>
                        <Calendar.WeekNumber weekIndex={weekIndex()} />
                      </Show>
                      <td>—</td>
                    </>
                  )}
                </Calendar.GridRow>
              )}
            </Calendar.GridBody>
          </Calendar.Grid>
        </Calendar.Root>
      ))

      const headCells = Array.from(container.querySelectorAll('thead th'))
      expect(headCells).toHaveLength(8)
      expect(headCells[0]!.textContent).toBe('Wk')
      expect(headCells.slice(1).every((cell) => cell.textContent === '—')).toBe(true)

      const firstRow = container.querySelector('tbody tr:first-child')!
      const weekCell = firstRow.querySelector('th[data-week-number]')
      expect(weekCell?.textContent?.trim()).toBe('49')
      const dayCells = Array.from(firstRow.querySelectorAll('td'))
      expect(dayCells).toHaveLength(7)
      expect(dayCells.every((cell) => cell.textContent === '—')).toBe(true)
    })
  })
})
