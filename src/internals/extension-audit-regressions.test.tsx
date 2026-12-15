import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, For, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Calendar } from '../calendar'
import { Carousel } from '../carousel'
import { Field } from '../field'
import { FileField } from '../file-field'
import { matchesDraggedItemType } from '../file-field/utils/validate'
import { Pagination } from '../pagination'
import { Rating } from '../rating'
import { Resizable } from '../resizable'
import { SegmentedControl } from '../segmented-control'
import { Stepper } from '../stepper'
import { Textarea } from '../textarea'
import { Tree } from '../tree'

function MiniCalendar(props: Calendar.Root.Props) {
  return (
    <Calendar.Root today={{ year: 2026, month: 12, day: 9 }} {...props}>
      {(calendar) => (
        <>
          <Calendar.Header>
            <Calendar.Heading data-testid="cal-heading" />
          </Calendar.Header>
          <For each={calendar.months()}>
            {(month, idx) => (
              <Calendar.Grid view="day" monthIndex={idx()}>
                <Calendar.GridBody>
                  <For each={month.weeks}>
                    {(week) => (
                      <Calendar.GridRow>
                        <For each={week.days}>
                          {(day) => (
                            <Calendar.Cell date={day}>
                              <Calendar.CellTrigger />
                            </Calendar.Cell>
                          )}
                        </For>
                      </Calendar.GridRow>
                    )}
                  </For>
                </Calendar.GridBody>
              </Calendar.Grid>
            )}
          </For>
          <Calendar.Grid view="month">
            <Calendar.GridBody>
              <For each={calendar.monthRows()}>
                {(row) => (
                  <Calendar.GridRow>
                    <For each={row}>
                      {(item) => (
                        <Calendar.Cell date={item.date}>
                          <Calendar.CellTrigger>{item.shortLabel}</Calendar.CellTrigger>
                        </Calendar.Cell>
                      )}
                    </For>
                  </Calendar.GridRow>
                )}
              </For>
            </Calendar.GridBody>
          </Calendar.Grid>
          <Calendar.Grid view="year">
            <Calendar.GridBody>
              <For each={calendar.yearRows()}>
                {(row) => (
                  <Calendar.GridRow>
                    <For each={row}>
                      {(item) => (
                        <Calendar.Cell date={item.date}>
                          <Calendar.CellTrigger>{item.label}</Calendar.CellTrigger>
                        </Calendar.Cell>
                      )}
                    </For>
                  </Calendar.GridRow>
                )}
              </For>
            </Calendar.GridBody>
          </Calendar.Grid>
        </>
      )}
    </Calendar.Root>
  )
}

describe('extension components audit regressions (R01–R25)', () => {
  describe('r01 & R12: Textarea controlled caret, reset baseline, and dynamic form', () => {
    it('does not clobber caret when typing in the middle of a controlled Textarea', () => {
      const [val, setVal] = createSignal('abcd')
      render(() => (
        <Textarea data-testid="ta" value={val()} onValueChange={(next) => setVal(next)} />
      ))
      flush()

      const el = screen.getByTestId('ta') as HTMLTextAreaElement
      el.focus()
      el.value = 'aXbcd'
      el.setSelectionRange(2, 2)
      fireEvent.input(el)
      flush()

      expect(el.value).toBe('aXbcd')
      expect(el.selectionStart).toBe(2)
      expect(el.selectionEnd).toBe(2)
    })

    it('reverts DOM value immediately when controlled Textarea rejects or cancels input', () => {
      render(() => (
        <Textarea
          data-testid="ta-cancel"
          value="fixed"
          onValueChange={(_, details) => details.cancel()}
        />
      ))
      flush()

      const el = screen.getByTestId('ta-cancel') as HTMLTextAreaElement
      el.value = 'fixed!'
      fireEvent.input(el)
      flush()

      expect(el.value).toBe('fixed')
    })

    it('rebinds form reset listener when form prop changes dynamically', () => {
      const [formId, setFormId] = createSignal('form-a')
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <div>
          <form id="form-a" />
          <form id="form-b" />
          <Textarea
            data-testid="ta-dyn"
            form={formId()}
            defaultValue="initial"
            onValueChange={onValueChange}
          />
        </div>
      ))
      flush()

      const el = screen.getByTestId('ta-dyn') as HTMLTextAreaElement
      el.value = 'edited'
      fireEvent.input(el)
      flush()
      onValueChange.mockClear()

      setFormId('form-b')
      flush()

      const formA = document.getElementById('form-a') as HTMLFormElement
      const formB = document.getElementById('form-b') as HTMLFormElement

      formA.reset()
      expect(onValueChange).not.toHaveBeenCalled()

      formB.reset()
      expect(onValueChange).toHaveBeenCalledWith(
        'initial',
        expect.objectContaining({ reason: 'none' }),
      )
    })
  })

  describe('r02: Controlled form controls preserve native values on form.reset()', () => {
    it('preserves controlled Calendar, Rating, and SegmentedControl values on form.reset()', () => {
      render(() => (
        <form data-testid="ctrl-form">
          <Calendar.Root
            name="date"
            value={{ year: 2026, month: 12, day: 2 }}
            defaultValue={{ year: 2026, month: 12, day: 1 }}
          />
          <Rating.Root name="rating" count={3} value={2} defaultValue={1}>
            <Rating.Control>
              <Rating.Item index={1}>1</Rating.Item>
              <Rating.Item index={2}>2</Rating.Item>
              <Rating.Item index={3}>3</Rating.Item>
            </Rating.Control>
          </Rating.Root>
          <SegmentedControl.Root name="view" value="B" defaultValue="A">
            <SegmentedControl.Item value="A">A</SegmentedControl.Item>
            <SegmentedControl.Item value="B">B</SegmentedControl.Item>
          </SegmentedControl.Root>
        </form>
      ))
      flush()

      const form = screen.getByTestId('ctrl-form') as HTMLFormElement
      form.reset()

      const fd = new FormData(form)
      expect(fd.get('date')).toBe('2026-12-02')
      expect(fd.get('rating')).toBe('2')
      expect(fd.get('view')).toBe('B')
    })
  })

  describe('r03, R07–R11: Calendar required, readOnly Escape, minView, dynamic mode, locale & aria-label', () => {
    it('participates in native required constraint validation when empty', () => {
      render(() => (
        <form data-testid="cal-req-form">
          <Calendar.Root name="date" required aria-label="Pick date" />
        </form>
      ))
      flush()

      const form = screen.getByTestId('cal-req-form') as HTMLFormElement
      const hidden = form.querySelector<HTMLInputElement>('input[name="date"]')
      expect(hidden).not.toBeNull()
      expect(hidden!.required).toBe(true)
      expect(hidden!.readOnly).toBe(false)
      expect(hidden!.willValidate).toBe(true)
      expect(form.checkValidity()).toBe(false)
    })

    it('does not clear a readOnly range selection on Escape', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <MiniCalendar
          mode="range"
          readOnly
          defaultValue={{ start: { year: 2026, month: 12, day: 9 }, end: null }}
          onValueChange={onValueChange}
        />
      ))
      flush()

      const grid = screen.getByRole('grid')
      fireEvent.keyDown(grid, { key: 'Escape' })
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('selects first selectable date in month when minView is month', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <MiniCalendar
          locale="en-US"
          minView="month"
          minDate={{ year: 2026, month: 12, day: 15 }}
          onValueChange={onValueChange}
        />
      ))
      flush()

      const decCell = screen.getByRole('button', { name: /Dec/i })
      fireEvent.click(decCell)
      flush()

      expect(onValueChange).toHaveBeenCalledWith(
        { year: 2026, month: 12, day: 15 },
        expect.anything(),
      )
    })

    it('handles dynamic mode switching without throwing on mismatched value shapes', () => {
      const [mode, setMode] = createSignal<'single' | 'multiple' | 'range'>('single')
      render(() => (
        <MiniCalendar {...({ mode: mode(), defaultValue: null } as Calendar.Root.Props)} />
      ))
      flush()

      expect(() => {
        setMode('multiple')
        flush()
        setMode('range')
        flush()
      }).not.toThrow()
    })

    it('uses Gregorian calendar for non-Gregorian locales and respects aria-label', () => {
      render(() => <MiniCalendar locale="fa-IR" aria-label="Check-in date" />)
      flush()

      const app = screen.getByRole('application')
      expect(app.getAttribute('aria-label')).toBe('Check-in date')
      expect(app.getAttribute('aria-labelledby')).toBeNull()

      const heading = screen.getByTestId('cal-heading')
      expect(heading?.textContent).toBeTruthy()
      expect(heading?.textContent).not.toContain('۱۴۰۵')
    })
  })

  describe('r04 & R14: FileField mixed accept dragover', () => {
    it('does not falsely reject dragged MIME types when accept contains extension tokens', () => {
      expect(matchesDraggedItemType('text/csv', ['.csv', 'image/*'])).toBe(true)
      expect(matchesDraggedItemType('text/csv', ['image/*'])).toBe(false)
    })
  })

  describe('r05 & R15: Stepper async validation staleness and single validation in auto mode', () => {
    it('does not commit a step that becomes disabled while validateStep is pending', async () => {
      let resolveValidation!: (ok: boolean) => void
      const [secondDisabled, setSecondDisabled] = createSignal(false)
      const onValueChange = vi.fn<(...args: Array<any>) => void>()

      render(() => (
        <Stepper.Root
          defaultValue="a"
          validateStep={() =>
            new Promise<boolean>((resolve) => {
              resolveValidation = resolve
            })
          }
          onValueChange={onValueChange}
        >
          <Stepper.List>
            <Stepper.Item value="a">
              <Stepper.Trigger>Start</Stepper.Trigger>
            </Stepper.Item>
            <Stepper.Item value="b" disabled={secondDisabled()}>
              <Stepper.Trigger>Mid</Stepper.Trigger>
            </Stepper.Item>
          </Stepper.List>
        </Stepper.Root>
      ))
      flush()

      fireEvent.click(screen.getByRole('button', { name: 'Mid' }))
      setSecondDisabled(true)
      flush()

      resolveValidation(true)
      await Promise.resolve()
      await Promise.resolve()
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('triggers validateStep only once on pointer click when activationMode is automatic', async () => {
      const validateStep = vi.fn<() => boolean>(() => true)
      render(() => (
        <Stepper.Root defaultValue="a" navigationMode="auto" validateStep={validateStep}>
          <Stepper.List>
            <Stepper.Item value="a">
              <Stepper.Trigger>Start</Stepper.Trigger>
            </Stepper.Item>
            <Stepper.Item value="b">
              <Stepper.Trigger>Mid</Stepper.Trigger>
            </Stepper.Item>
          </Stepper.List>
        </Stepper.Root>
      ))
      flush()

      const mid = screen.getByRole('button', { name: 'Mid' })
      fireEvent.pointerDown(mid)
      fireEvent.focus(mid)
      fireEvent.click(mid)
      await Promise.resolve()
      flush()

      expect(validateStep).toHaveBeenCalledTimes(1)
    })
  })

  describe('r06 & R25: Rating disabled keyboard skip and half-star accessible name', () => {
    it('skips disabled items during keyboard navigation', () => {
      render(() => (
        <Rating.Root count={3} defaultValue={1}>
          <Rating.Control>
            <Rating.Item index={1}>1</Rating.Item>
            <Rating.Item index={2} disabled>
              2
            </Rating.Item>
            <Rating.Item index={3}>3</Rating.Item>
          </Rating.Control>
        </Rating.Root>
      ))
      flush()

      const radios = screen.getAllByRole('radio')
      fireEvent.keyDown(radios[0]!, { key: 'ArrowRight' })
      flush()

      expect(radios[2]!.getAttribute('aria-checked')).toBe('true')
    })

    it('announces half-star value in aria-label when allowHalf is active', () => {
      render(() => (
        <Rating.Root count={3} defaultValue={1.5} allowHalf>
          <Rating.Control>
            <Rating.Item index={1}>1</Rating.Item>
            <Rating.Item index={2}>2</Rating.Item>
            <Rating.Item index={3}>3</Rating.Item>
          </Rating.Control>
        </Rating.Root>
      ))
      flush()

      const radios = screen.getAllByRole('radio')
      expect(radios[1]!.getAttribute('aria-label')).toBe('1.5 stars')
    })
  })

  describe('r13: SegmentedControl focusout, single tab stop, and nameless required', () => {
    it('clears data-focused and runs Field onBlur validation when focus leaves group', () => {
      const validate = vi.fn<() => string>(() => 'err')
      render(() => (
        <div>
          <Field.Root validationMode="onBlur" validate={validate}>
            <SegmentedControl.Root defaultValue="A">
              <SegmentedControl.Item value="A">A</SegmentedControl.Item>
              <SegmentedControl.Item value="B">B</SegmentedControl.Item>
            </SegmentedControl.Root>
          </Field.Root>
          <button type="button">Outside</button>
        </div>
      ))
      flush()

      const radioA = screen.getByRole('radio', { name: 'A' })
      const outside = screen.getByRole('button', { name: 'Outside' })
      radioA.focus()
      flush()

      const group = screen.getByRole('radiogroup')
      expect(group.hasAttribute('data-focused')).toBe(true)

      fireEvent.focusOut(radioA, { relatedTarget: outside })
      flush()

      expect(group.hasAttribute('data-focused')).toBe(false)
      expect(validate).toHaveBeenCalledTimes(1)
    })

    it('does not leak generated group name into FormData when name prop is omitted', () => {
      render(() => (
        <form data-testid="unnamed-seg-form">
          <SegmentedControl.Root defaultValue="A" required>
            <SegmentedControl.Item value="A">A</SegmentedControl.Item>
            <SegmentedControl.Item value="B">B</SegmentedControl.Item>
          </SegmentedControl.Root>
        </form>
      ))
      flush()

      const form = screen.getByTestId('unnamed-seg-form') as HTMLFormElement
      expect([...new FormData(form).entries()]).toEqual([])
    })
  })

  describe('r18 & R19: Resizable dynamic constraints and partial layout', () => {
    it('enforces dynamically raised min in uncontrolled mode', () => {
      const [min, setMin] = createSignal(20)
      render(() => (
        <Resizable.Root defaultValue={{ a: 60, b: 40 }}>
          <Resizable.Panel id="a" min={min()} data-testid="pa" />
          <Resizable.Handle />
          <Resizable.Panel id="b" data-testid="pb" />
        </Resizable.Root>
      ))
      flush()

      setMin(72)
      flush()

      const handle = screen.getByRole('separator')
      expect(handle.getAttribute('aria-valuemin')).toBe('72')
      expect(handle.getAttribute('aria-valuenow')).toBe('72')
    })

    it('assigns 0 share rather than negative when partial layout sum exceeds 100', () => {
      render(() => (
        <Resizable.Root value={{ a: 120 }}>
          <Resizable.Panel id="a" />
          <Resizable.Handle />
          <Resizable.Panel id="b" />
        </Resizable.Root>
      ))
      flush()

      const handle = screen.getByRole('separator')
      expect(handle.getAttribute('aria-valuenow')).toBe('100')
    })
  })

  describe('r20–R23: Tree sync throw retry, pending expand cancel, same-turn check, virtualized tab stop', () => {
    it('allows retrying loadChildren after a synchronous throw', async () => {
      let calls = 0
      const loadChildren = vi.fn<
        () => Promise<Array<{ id: string; name: string; hasChildren?: boolean }>>
      >(() => {
        calls += 1
        if (calls === 1) {
          throw new Error('sync boom')
        }
        return Promise.resolve([{ id: 'child', name: 'Child' }])
      })
      let actions!: Tree.Root.Actions

      render(() => (
        <Tree.Root
          items={
            [{ id: 'root', name: 'Root', hasChildren: true }] as Array<{
              id: string
              name: string
              hasChildren?: boolean
            }>
          }
          loadChildren={loadChildren}
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))
      flush()

      actions.expand('root')
      await Promise.resolve()
      flush()

      actions.expand('root')
      await Promise.resolve()
      await Promise.resolve()
      flush()

      expect(loadChildren).toHaveBeenCalledTimes(2)
      expect(screen.getByText('Child')).toBeTruthy()
    })

    it('does not expand after load resolves if collapseAll was called while loading', async () => {
      let resolveLoad!: (items: Array<{ id: string; name: string; hasChildren?: boolean }>) => void
      let actions!: Tree.Root.Actions

      render(() => (
        <Tree.Root
          items={
            [{ id: 'root', name: 'Root', hasChildren: true }] as Array<{
              id: string
              name: string
              hasChildren?: boolean
            }>
          }
          loadChildren={() =>
            new Promise<Array<{ id: string; name: string; hasChildren?: boolean }>>((resolve) => {
              resolveLoad = resolve
            })
          }
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))
      flush()

      actions.expand('root')
      actions.collapseAll()
      resolveLoad([{ id: 'child', name: 'Child' }])
      await Promise.resolve()
      await Promise.resolve()
      flush()

      expect(screen.queryByText('Child')).toBeNull()
    })

    it('does not lose updates when check is called twice in the same turn with checkCascade', () => {
      let actions!: Tree.Root.Actions
      const onChecked = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <Tree.Root
          items={[
            {
              id: 'root',
              name: 'Root',
              children: [
                { id: 'c1', name: 'C1' },
                { id: 'c2', name: 'C2' },
              ],
            },
          ]}
          defaultExpandedValue={['root']}
          checkable
          checkCascade
          onCheckedValueChange={onChecked}
          actionsRef={(a) => {
            actions = a
          }}
        />
      ))
      flush()

      actions.check('c1')
      actions.check('c2')
      flush()

      const lastCall = onChecked.mock.calls.at(-1)?.[0] as Array<string>
      expect(new Set(lastCall)).toEqual(new Set(['root', 'c1', 'c2']))
    })

    it('falls back to a mounted item for tab stop in virtualized trees', () => {
      render(() => (
        <Tree.Root
          virtualized
          items={[
            { id: 'one', name: 'one' },
            { id: 'two', name: 'two' },
          ]}
        >
          {(item) => (
            <Show when={item.value !== 'one'}>
              <Tree.Item item={item}>{item.raw.name}</Tree.Item>
            </Show>
          )}
        </Tree.Root>
      ))
      flush()

      const two = screen.getByRole('treeitem', { name: 'two' })
      expect(two.getAttribute('tabindex')).toBe('0')
    })
  })

  describe('r23 & R24: Pagination and Carousel synchronous double-step & undefined href fallback', () => {
    it('preserves both steps when Pagination next() is called twice in the same turn', () => {
      let actions!: Pagination.Root.Actions
      const onPageChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <Pagination.Root
          total={50}
          onPageChange={onPageChange}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Pagination.Item page={1}>1</Pagination.Item>
          <Pagination.Item page={2}>2</Pagination.Item>
          <Pagination.Item page={3}>3</Pagination.Item>
        </Pagination.Root>
      ))
      flush()

      actions.next()
      actions.next()
      flush()

      expect(onPageChange.mock.calls.map((c) => c[0])).toEqual([2, 3])
    })

    it('renders Pagination.Item as button when getHref returns undefined for that page', () => {
      render(() => (
        <Pagination.Root total={50} getHref={(p) => (p === 4 ? undefined : `#p${p}`)}>
          <Pagination.Item page={2}>2</Pagination.Item>
          <Pagination.Item page={4}>4</Pagination.Item>
        </Pagination.Root>
      ))
      flush()

      expect(screen.getByRole('link', { name: '2' }).tagName).toBe('A')
      expect(screen.getByRole('button', { name: '4' }).tagName).toBe('BUTTON')
    })

    it('preserves both steps when Carousel scrollNext() is called twice in the same turn', () => {
      let actions!: Carousel.Root.Actions
      const onIndexChange = vi.fn<(...args: Array<any>) => void>()
      render(() => (
        <Carousel.Root
          onIndexChange={onIndexChange}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Carousel.Viewport>
            <Carousel.Track>
              <Carousel.Item>0</Carousel.Item>
              <Carousel.Item>1</Carousel.Item>
              <Carousel.Item>2</Carousel.Item>
            </Carousel.Track>
          </Carousel.Viewport>
        </Carousel.Root>
      ))
      flush()

      actions.scrollNext()
      actions.scrollNext()
      flush()

      expect(onIndexChange.mock.calls.map((c) => c[0])).toEqual([1, 2])
    })
  })

  describe('pR #90 review follow-ups', () => {
    it('preserves same-name FileFields and sibling inputs in FormData immediately after form.reset()', () => {
      const f1 = new File(['alpha'], 'a.txt', { type: 'text/plain' })
      const f2 = new File(['beta'], 'b.txt', { type: 'text/plain' })
      const { container } = render(() => (
        <form>
          <input type="text" name="shared" value="keep-me" />
          <FileField.Root name="shared" value={[f1]}>
            <FileField.HiddenInput />
          </FileField.Root>
          <FileField.Root name="shared" value={[f2]}>
            <FileField.HiddenInput />
          </FileField.Root>
        </form>
      ))
      flush()

      const form = container.querySelector('form')!
      form.reset()
      const fd = new FormData(form)
      // jsdom does not auto-dispatch `formdata` from `new FormData(form)`; dispatch it to match browser behavior.
      const fdEvent = new Event('formdata', { bubbles: true }) as FormDataEvent
      Object.defineProperty(fdEvent, 'formData', { value: fd })
      form.dispatchEvent(fdEvent)

      const entries = fd.getAll('shared')
      expect(entries[0]).toBe('keep-me')
      expect((entries[1] as File).name).toBe('a.txt')
      expect((entries[2] as File).name).toBe('b.txt')
      expect(entries).toHaveLength(3)
    })

    it('does not flip visibleMonth when onFocusedDateChange cancels cross-month ArrowRight', async () => {
      const onVisibleMonthChange = vi.fn<(...args: Array<any>) => void>()
      const onFocusedDateChange = vi.fn<(...args: Array<any>) => void>((_next, details) => {
        details.cancel()
      })
      render(() => (
        <MiniCalendar
          locale="en-US"
          defaultVisibleMonth={{ year: 2025, month: 12 }}
          defaultFocusedDate={{ year: 2025, month: 12, day: 31 }}
          onVisibleMonthChange={onVisibleMonthChange}
          onFocusedDateChange={onFocusedDateChange}
        />
      ))
      flush()

      const dec31 = screen.getByRole('button', { name: /December 31, 2025/i })
      dec31.focus()
      fireEvent.keyDown(dec31, { key: 'ArrowRight' })
      flush()
      await Promise.resolve()

      expect(onFocusedDateChange).toHaveBeenCalledTimes(1)
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
      expect(screen.getByTestId('cal-heading').textContent).toContain('December 2025')
      expect(dec31.getAttribute('tabindex')).toBe('0')
    })

    it('disables month button in minView="month" when every day in that month is disabled', () => {
      const { container } = render(() => (
        <MiniCalendar
          locale="en-US"
          minView="month"
          defaultView="month"
          defaultVisibleMonth={{ year: 2026, month: 1 }}
          isDateDisabled={(d) => d.year === 2026 && d.month === 2}
        />
      ))
      flush()

      const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('button'))
      const janBtn = buttons.find((b) => b.textContent?.trim() === 'Jan')!
      const febBtn = buttons.find((b) => b.textContent?.trim() === 'Feb')!
      expect(janBtn.getAttribute('aria-disabled')).toBeNull()
      expect(janBtn.hasAttribute('data-disabled')).toBe(false)
      expect(febBtn.getAttribute('aria-disabled')).toBe('true')
      expect(febBtn.hasAttribute('data-disabled')).toBe(true)
    })

    it('does not reset Textarea on outer form reset when explicit form ID does not exist', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => void>()
      const { container } = render(() => (
        <form id="outer-form">
          <Textarea form="nonexistent-form" defaultValue="init" onValueChange={onValueChange} />
        </form>
      ))
      flush()

      const textarea = container.querySelector('textarea')!
      fireEvent.input(textarea, { target: { value: 'edited' } })
      flush()
      onValueChange.mockClear()

      const outerForm = container.querySelector<HTMLFormElement>('#outer-form')!
      outerForm.reset()
      flush()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('restores FileField files after a native reset button click whose default clear runs after microtasks', async () => {
      const originalDataTransfer = globalThis.DataTransfer
      class StubDataTransfer {
        private list: Array<File> = []
        items = {
          add: (f: File) => {
            this.list.push(f)
          },
        }
        get files(): FileList {
          const arr = [...this.list]
          return Object.assign(arr, {
            item: (i: number) => arr[i] ?? null,
          }) as unknown as FileList
        }
      }
      globalThis.DataTransfer = StubDataTransfer as unknown as typeof DataTransfer

      try {
        const file = new File(['hello'], 'keep.txt', { type: 'text/plain' })
        const { container } = render(() => (
          <form>
            <FileField.Root name="doc" value={[file]}>
              <FileField.HiddenInput />
            </FileField.Root>
            <button type="reset">Reset</button>
          </form>
        ))
        flush()

        const form = container.querySelector('form')!
        const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
        let currentFiles: FileList = Object.assign([file], {
          item: (i: number) => (i === 0 ? file : null),
        }) as unknown as FileList
        Object.defineProperty(input, 'files', {
          configurable: true,
          get: () => currentFiles,
          set: (next: FileList) => {
            currentFiles = next
          },
        })
        expect(input.files?.length).toBe(1)

        // Simulate native <button type="reset"> ordering: reset event dispatches,
        // microtask checkpoint runs while input.files is still populated, then browser clears input.files.
        form.dispatchEvent(new Event('reset', { bubbles: true, cancelable: true }))
        await Promise.resolve()
        expect(input.files?.length).toBe(1)

        // Browser default action clears input.files after the microtask checkpoint
        currentFiles = Object.assign([], { item: () => null }) as unknown as FileList
        expect(input.files?.length).toBe(0)

        // Next macrotask restores the retained file after native reset finishes
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0)
        })
        expect(input.files?.length).toBe(1)
        expect(input.files?.[0]?.name).toBe('keep.txt')
      } finally {
        globalThis.DataTransfer = originalDataTransfer
      }
    })

    it('does not restore stale FileField files if controlled value is cleared after form.reset()', async () => {
      const originalDataTransfer = globalThis.DataTransfer
      class StubDataTransfer {
        private list: Array<File> = []
        items = {
          add: (f: File) => {
            this.list.push(f)
          },
        }
        get files(): FileList {
          const arr = [...this.list]
          return Object.assign(arr, {
            item: (i: number) => arr[i] ?? null,
          }) as unknown as FileList
        }
      }
      globalThis.DataTransfer = StubDataTransfer as unknown as typeof DataTransfer

      try {
        const file = new File(['hello'], 'stale.txt', { type: 'text/plain' })
        const [controlled, setControlled] = createSignal<Array<File>>([file])
        const { container } = render(() => (
          <form>
            <FileField.Root name="doc" required value={controlled()} onValueChange={setControlled}>
              <FileField.HiddenInput />
            </FileField.Root>
          </form>
        ))
        flush()

        const form = container.querySelector('form')!
        const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
        let currentFiles: FileList = Object.assign([file], {
          item: (i: number) => (i === 0 ? file : null),
        }) as unknown as FileList
        Object.defineProperty(input, 'files', {
          configurable: true,
          get: () => currentFiles,
          set: (next: FileList) => {
            currentFiles = next
          },
        })
        expect(input.files?.length).toBe(1)

        // Reset form (clearing native input.files), then actively clear controlled value to [] in the same turn
        form.reset()
        currentFiles = Object.assign([], { item: () => null }) as unknown as FileList
        setControlled([])
        flush()

        const immediateFd = new FormData(form)
        const fdEvent = new Event('formdata', { bubbles: true }) as FormDataEvent
        Object.defineProperty(fdEvent, 'formData', { value: immediateFd })
        form.dispatchEvent(fdEvent)
        expect(
          immediateFd
            .getAll('doc')
            .some((entry) => entry instanceof File && entry.name === 'stale.txt'),
        ).toBe(false)

        await Promise.resolve()
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0)
        })
        flush()

        expect(input.files?.length).toBe(0)
      } finally {
        globalThis.DataTransfer = originalDataTransfer
      }
    })

    it('rolls back focusedDate and preserves tabindex=0 when cross-page onVisibleMonthChange is canceled in month and year views', async () => {
      // Month view: Dec 2025 -> ArrowRight (Jan 2026) canceled
      const monthView = render(() => (
        <MiniCalendar
          locale="en-US"
          defaultView="month"
          defaultVisibleMonth={{ year: 2025, month: 12 }}
          defaultFocusedDate={{ year: 2025, month: 12, day: 15 }}
          onVisibleMonthChange={(_next, details) => {
            details.cancel()
          }}
        />
      ))
      flush()

      const decBtn = Array.from(
        monthView.container.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.trim() === 'Dec')!
      decBtn.focus()
      fireEvent.keyDown(decBtn, { key: 'ArrowRight' })
      flush()
      await Promise.resolve()

      expect(
        monthView.container.querySelector('[data-testid="cal-heading"]')?.textContent,
      ).toContain('2025')
      expect(decBtn.getAttribute('tabindex')).toBe('0')
      expect(monthView.container.querySelectorAll('[role="grid"] [tabindex="0"]').length).toBe(1)
      monthView.unmount()

      // Year view: 2039 (end of 2028-2039 page) -> ArrowRight (2040, next page) canceled
      const yearView = render(() => (
        <MiniCalendar
          locale="en-US"
          defaultView="year"
          defaultVisibleMonth={{ year: 2039, month: 1 }}
          defaultFocusedDate={{ year: 2039, month: 1, day: 1 }}
          onVisibleMonthChange={(_next, details) => {
            details.cancel()
          }}
        />
      ))
      flush()

      const year2039Btn = Array.from(
        yearView.container.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.trim() === '2039')!
      year2039Btn.focus()
      fireEvent.keyDown(year2039Btn, { key: 'ArrowRight' })
      flush()
      await Promise.resolve()

      expect(year2039Btn.getAttribute('tabindex')).toBe('0')
      expect(yearView.container.querySelectorAll('[role="grid"] [tabindex="0"]').length).toBe(1)
    })

    it('keeps pending FileField restore active when a reset listener reads FormData before native clear', async () => {
      const originalDataTransfer = globalThis.DataTransfer
      class StubDataTransfer {
        private list: Array<File> = []
        items = {
          add: (f: File) => {
            this.list.push(f)
          },
        }
        get files(): FileList {
          const arr = [...this.list]
          return Object.assign(arr, {
            item: (i: number) => arr[i] ?? null,
          }) as unknown as FileList
        }
      }
      globalThis.DataTransfer = StubDataTransfer as unknown as typeof DataTransfer

      try {
        const file = new File(['hello'], 'keep.txt', { type: 'text/plain' })
        const { container } = render(() => (
          <form>
            <FileField.Root name="doc" value={[file]}>
              <FileField.HiddenInput />
            </FileField.Root>
          </form>
        ))
        flush()

        const form = container.querySelector('form')!
        const input = container.querySelector<HTMLInputElement>('input[type="file"]')!
        let currentFiles: FileList = Object.assign([file], {
          item: (i: number) => (i === 0 ? file : null),
        }) as unknown as FileList
        Object.defineProperty(input, 'files', {
          configurable: true,
          get: () => currentFiles,
          set: (next: FileList) => {
            currentFiles = next
          },
        })

        // Another reset listener reads FormData synchronously before browser clears input.files
        form.addEventListener('reset', () => {
          const earlyFd = new FormData(form)
          const fdEvent = new Event('formdata', { bubbles: true }) as FormDataEvent
          Object.defineProperty(fdEvent, 'formData', { value: earlyFd })
          form.dispatchEvent(fdEvent)
        })

        form.dispatchEvent(new Event('reset', { bubbles: true, cancelable: true }))
        await Promise.resolve()

        // Browser default reset clears input.files after reset listeners & microtask
        currentFiles = Object.assign([], { item: () => null }) as unknown as FileList
        expect(input.files?.length).toBe(0)

        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0)
        })
        expect(input.files?.length).toBe(1)
        expect(input.files?.[0]?.name).toBe('keep.txt')
      } finally {
        globalThis.DataTransfer = originalDataTransfer
      }
    })

    it('advances month view across years when numberOfMonths=2 and preserves tabindex=0', async () => {
      const { container } = render(() => (
        <MiniCalendar
          locale="en-US"
          numberOfMonths={2}
          defaultView="month"
          defaultVisibleMonth={{ year: 2025, month: 12 }}
          defaultFocusedDate={{ year: 2025, month: 12, day: 15 }}
        />
      ))
      flush()

      const decBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.trim() === 'Dec',
      )!
      decBtn.focus()
      fireEvent.keyDown(decBtn, { key: 'ArrowRight' })
      flush()
      await Promise.resolve()

      expect(container.querySelector('[data-testid="cal-heading"]')?.textContent).toContain('2026')
      const janBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.textContent?.trim() === 'Jan',
      )!
      expect(janBtn.getAttribute('tabindex')).toBe('0')
      expect(container.querySelectorAll('[role="grid"] [tabindex="0"]').length).toBe(1)
    })

    it('preserves tabindex=0 when controlled visibleMonth rejects page changes in month and year views', async () => {
      // Month view with controlled visibleMonth that ignores updates (does not call cancel)
      const monthView = render(() => (
        <MiniCalendar
          locale="en-US"
          defaultView="month"
          visibleMonth={{ year: 2025, month: 12 }}
          defaultFocusedDate={{ year: 2025, month: 12, day: 15 }}
        />
      ))
      flush()

      const decBtn = Array.from(
        monthView.container.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.trim() === 'Dec')!
      decBtn.focus()
      fireEvent.keyDown(decBtn, { key: 'ArrowRight' })
      flush()
      await Promise.resolve()

      expect(
        monthView.container.querySelector('[data-testid="cal-heading"]')?.textContent,
      ).toContain('2025')
      expect(decBtn.getAttribute('tabindex')).toBe('0')
      expect(monthView.container.querySelectorAll('[role="grid"] [tabindex="0"]').length).toBe(1)
      monthView.unmount()

      // Year view with controlled visibleMonth that ignores updates
      const yearView = render(() => (
        <MiniCalendar
          locale="en-US"
          defaultView="year"
          visibleMonth={{ year: 2039, month: 1 }}
          defaultFocusedDate={{ year: 2039, month: 1, day: 1 }}
        />
      ))
      flush()

      const year2039Btn = Array.from(
        yearView.container.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.trim() === '2039')!
      year2039Btn.focus()
      fireEvent.keyDown(year2039Btn, { key: 'ArrowRight' })
      flush()
      await Promise.resolve()

      expect(year2039Btn.getAttribute('tabindex')).toBe('0')
      expect(yearView.container.querySelectorAll('[role="grid"] [tabindex="0"]').length).toBe(1)
      yearView.unmount()

      // Controlled visibleMonth that DOES accept updates advances normally
      const [ym, setYm] = createSignal({ year: 2025, month: 12 })
      const acceptedView = render(() => (
        <MiniCalendar
          locale="en-US"
          defaultView="month"
          visibleMonth={ym()}
          onVisibleMonthChange={(next) => {
            setYm(next)
          }}
          defaultFocusedDate={{ year: 2025, month: 12, day: 15 }}
        />
      ))
      flush()

      const decBtn2 = Array.from(
        acceptedView.container.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.trim() === 'Dec')!
      decBtn2.focus()
      fireEvent.keyDown(decBtn2, { key: 'ArrowRight' })
      flush()
      await Promise.resolve()

      expect(
        acceptedView.container.querySelector('[data-testid="cal-heading"]')?.textContent,
      ).toContain('2026')
      const janBtn2 = Array.from(
        acceptedView.container.querySelectorAll<HTMLButtonElement>('button'),
      ).find((b) => b.textContent?.trim() === 'Jan')!
      expect(janBtn2.getAttribute('tabindex')).toBe('0')
      expect(acceptedView.container.querySelectorAll('[role="grid"] [tabindex="0"]').length).toBe(1)
    })

    it('clamps out-of-range Carousel defaultIndex before wrapping on loop scrollNext()', () => {
      let actions: Carousel.Root.Actions | undefined
      const onIndexChange = vi.fn<(index: number, details: unknown) => void>()
      render(() => (
        <Carousel.Root
          loop
          defaultIndex={4}
          onIndexChange={onIndexChange}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Carousel.Viewport>
            <Carousel.Track>
              <Carousel.Item>Slide 0</Carousel.Item>
              <Carousel.Item>Slide 1</Carousel.Item>
              <Carousel.Item>Slide 2</Carousel.Item>
            </Carousel.Track>
          </Carousel.Viewport>
        </Carousel.Root>
      ))
      flush()

      actions!.scrollNext()
      flush()
      expect(onIndexChange).toHaveBeenCalledTimes(1)
      expect(onIndexChange).toHaveBeenCalledWith(0, expect.anything())
    })

    it('does not fire Pagination onPageChange when calling next() on an out-of-range clamped last page', () => {
      let actions: Pagination.Root.Actions | undefined
      const onPageChange = vi.fn<(page: number, details: unknown) => void>()
      render(() => (
        <Pagination.Root
          total={50}
          pageSize={10}
          defaultPage={8}
          onPageChange={onPageChange}
          actionsRef={(a) => {
            actions = a
          }}
        >
          <Pagination.List />
        </Pagination.Root>
      ))
      flush()

      actions!.next()
      flush()
      expect(onPageChange).not.toHaveBeenCalled()
    })

    it('preserves nameless required SegmentedControl validity after form.reset() when controlled value changes from null', () => {
      const [val, setVal] = createSignal<string | null>(null)
      const { container } = render(() => (
        <form>
          <SegmentedControl.Root required value={val()} onValueChange={setVal}>
            <SegmentedControl.Item value="A">A</SegmentedControl.Item>
            <SegmentedControl.Item value="B">B</SegmentedControl.Item>
          </SegmentedControl.Root>
        </form>
      ))
      flush()

      const form = container.querySelector('form')!
      expect(form.checkValidity()).toBe(false)

      setVal('A')
      flush()
      expect(form.checkValidity()).toBe(true)

      form.reset()
      flush()
      expect(form.checkValidity()).toBe(true)
    })

    it('treats empty-string option as valid for nameless required SegmentedControl including after form.reset()', () => {
      const [val, setVal] = createSignal<string | null>('')
      const { container } = render(() => (
        <form>
          <SegmentedControl.Root required value={val()} onValueChange={setVal}>
            <SegmentedControl.Item value="">All</SegmentedControl.Item>
            <SegmentedControl.Item value="A">A</SegmentedControl.Item>
          </SegmentedControl.Root>
        </form>
      ))
      flush()

      const form = container.querySelector('form')!
      expect(form.checkValidity()).toBe(true)

      setVal(null)
      flush()
      expect(form.checkValidity()).toBe(false)

      setVal('')
      flush()
      expect(form.checkValidity()).toBe(true)

      form.reset()
      flush()
      expect(form.checkValidity()).toBe(true)
    })
  })
})
