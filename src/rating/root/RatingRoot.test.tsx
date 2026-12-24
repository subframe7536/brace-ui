import { fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush, For, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Rating } from '..'
import { DirectionProvider } from '../../direction-provider'
import { Field } from '../../field'
import { Form } from '../../form'

import type { RatingRoot } from './RatingRoot'

function StarRating(props: RatingRoot.Props) {
  const indices = () => Array.from({ length: props.count ?? 5 }, (_, i) => i + 1)
  return (
    <Rating.Root {...props}>
      <Rating.Label>Product rating</Rating.Label>
      <Rating.Control>
        <For each={indices()}>
          {(index) => (
            <Rating.Item index={index}>
              <Rating.ItemIndicator data-testid={`indicator-${index}`}>★</Rating.ItemIndicator>
            </Rating.Item>
          )}
        </For>
      </Rating.Control>
      <Rating.Value data-testid="rating-value" />
    </Rating.Root>
  )
}

describe('<Rating.Root />', () => {
  describe('modifier keys', () => {
    it('ignores keys with Ctrl, Meta, or Alt held so browser shortcuts still work', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const { getAllByRole, getByTestId } = render(() => (
        <StarRating defaultValue={3} allowClear onValueChange={onValueChange} />
      ))

      const radios = getAllByRole('radio')
      radios[2]!.focus()

      for (const modifier of ['ctrlKey', 'metaKey', 'altKey'] as const) {
        for (const key of ['0', 'Backspace', 'Delete', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
          const notPrevented = fireEvent.keyDown(radios[2]!, { key, [modifier]: true })
          expect(notPrevented).toBe(true)
        }
      }
      expect(onValueChange).not.toHaveBeenCalled()
      expect(getByTestId('rating-value').textContent).toBe('3')

      const prevented = !fireEvent.keyDown(radios[2]!, { key: 'ArrowRight' })
      expect(prevented).toBe(true)
      expect(getByTestId('rating-value').textContent).toBe('4')
    })
  })

  describe('uncontrolled and controlled value', () => {
    it('renders default 5 items with initial value 0 and updates on click', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const { getAllByRole, getByTestId } = render(() => (
        <StarRating onValueChange={onValueChange} />
      ))

      const radios = getAllByRole('radio')
      expect(radios).toHaveLength(5)
      expect(getByTestId('rating-value').textContent).toBe('0')

      fireEvent.click(radios[2]!)
      expect(getByTestId('rating-value').textContent).toBe('3')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe(3)
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe('item-press')

      expect(radios[0]!.hasAttribute('data-filled')).toBe(true)
      expect(radios[1]!.hasAttribute('data-filled')).toBe(true)
      expect(radios[2]!.hasAttribute('data-filled')).toBe(true)
      expect(radios[2]!.hasAttribute('data-checked')).toBe(true)
      expect(radios[2]!.getAttribute('aria-checked')).toBe('true')
      expect(radios[3]!.hasAttribute('data-filled')).toBe(false)
      expect(radios[4]!.hasAttribute('data-filled')).toBe(false)

      const ind3 = getByTestId('indicator-3')
      expect(ind3.hasAttribute('data-filled')).toBe(true)
      expect(ind3.hasAttribute('data-checked')).toBe(true)
    })

    it('supports defaultValue and custom count', () => {
      const { getAllByRole, getByTestId } = render(() => <StarRating count={7} defaultValue={4} />)

      const radios = getAllByRole('radio')
      expect(radios).toHaveLength(7)
      expect(getByTestId('rating-value').textContent).toBe('4')
      expect(radios[3]!.getAttribute('aria-checked')).toBe('true')
      expect(radios[3]!.getAttribute('aria-setsize')).toBe('7')
      expect(radios[3]!.getAttribute('aria-posinset')).toBe('4')
    })

    it('supports controlled value', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const [val, setVal] = createSignal(2)

      const { getAllByRole, getByTestId } = render(() => (
        <StarRating
          value={val()}
          onValueChange={(next, details) => {
            onValueChange(next, details)
            setVal(next)
          }}
        />
      ))

      const radios = getAllByRole('radio')
      expect(getByTestId('rating-value').textContent).toBe('2')

      fireEvent.click(radios[4]!)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(getByTestId('rating-value').textContent).toBe('5')
      expect(radios[4]!.getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('allowHalf', () => {
    it('detects half-star clicks and hover preview via pointer position in LTR', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const onHoverValueChange = vi.fn<(value: number | null) => void>()
      const { getAllByRole, getByTestId } = render(() => (
        <StarRating
          allowHalf
          onValueChange={onValueChange}
          onHoverValueChange={onHoverValueChange}
        />
      ))

      const radios = getAllByRole('radio')
      const thirdStar = radios[2]!
      vi.spyOn(thirdStar, 'getBoundingClientRect').mockReturnValue({
        left: 100,
        right: 140,
        top: 0,
        bottom: 40,
        width: 40,
        height: 40,
        x: 100,
        y: 0,
        toJSON: () => ({}),
      })

      fireEvent.pointerMove(thirdStar, { clientX: 110, clientY: 20 })
      expect(onHoverValueChange).toHaveBeenCalledWith(2.5)
      expect(thirdStar.hasAttribute('data-half')).toBe(true)
      expect(thirdStar.hasAttribute('data-filled')).toBe(false)
      expect(thirdStar.hasAttribute('data-highlighted')).toBe(true)
      expect(getByTestId('indicator-3').hasAttribute('data-half')).toBe(true)

      fireEvent.click(thirdStar, { clientX: 110, clientY: 20 })
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toBe(2.5)
      expect(getByTestId('rating-value').textContent).toBe('2.5')
      expect(thirdStar.hasAttribute('data-half')).toBe(true)
      expect(thirdStar.hasAttribute('data-checked')).toBe(true)

      fireEvent.click(thirdStar, { clientX: 135, clientY: 20 })
      expect(onValueChange.mock.calls[1]?.[0]).toBe(3)
      expect(thirdStar.hasAttribute('data-filled')).toBe(true)
      expect(thirdStar.hasAttribute('data-half')).toBe(false)
    })

    it('detects half-star clicks in RTL and vertical orientation', () => {
      const onRtlChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const { getAllByRole } = render(() => (
        <DirectionProvider direction="rtl">
          <StarRating allowHalf onValueChange={onRtlChange} />
        </DirectionProvider>
      ))

      const thirdStar = getAllByRole('radio')[2]!
      vi.spyOn(thirdStar, 'getBoundingClientRect').mockReturnValue({
        left: 100,
        right: 140,
        top: 0,
        bottom: 40,
        width: 40,
        height: 40,
        x: 100,
        y: 0,
        toJSON: () => ({}),
      })

      // In RTL, right half is the first half (2.5), left half is full (3)
      fireEvent.click(thirdStar, { clientX: 135, clientY: 20 })
      expect(onRtlChange.mock.calls[0]?.[0]).toBe(2.5)

      fireEvent.click(thirdStar, { clientX: 105, clientY: 20 })
      expect(onRtlChange.mock.calls[1]?.[0]).toBe(3)
    })

    it('detects half-star clicks in vertical orientation', () => {
      const onVerticalChange =
        vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const { getAllByRole } = render(() => (
        <StarRating allowHalf orientation="vertical" onValueChange={onVerticalChange} />
      ))

      const secondStar = getAllByRole('radio')[1]!
      vi.spyOn(secondStar, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        right: 40,
        top: 40,
        bottom: 80,
        width: 40,
        height: 40,
        x: 0,
        y: 40,
        toJSON: () => ({}),
      })

      fireEvent.click(secondStar, { clientX: 20, clientY: 50 })
      expect(onVerticalChange.mock.calls[0]?.[0]).toBe(1.5)
    })
  })

  describe('allowClear', () => {
    it('clears value to 0 when clicking active item or pressing Backspace/Delete/0', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const { getAllByRole, getByTestId } = render(() => (
        <StarRating allowClear defaultValue={3} onValueChange={onValueChange} />
      ))

      const radios = getAllByRole('radio')
      fireEvent.click(radios[2]!)
      expect(getByTestId('rating-value').textContent).toBe('0')
      expect(onValueChange.mock.calls[0]?.[0]).toBe(0)
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe('clear-press')

      fireEvent.click(radios[3]!)
      expect(getByTestId('rating-value').textContent).toBe('4')

      fireEvent.keyDown(radios[3]!, { key: 'Backspace' })
      expect(getByTestId('rating-value').textContent).toBe('0')
      expect(onValueChange.mock.calls[2]?.[1]?.reason).toBe('clear-press')

      fireEvent.click(radios[1]!)
      fireEvent.keyDown(radios[1]!, { key: 'Delete' })
      expect(getByTestId('rating-value').textContent).toBe('0')

      fireEvent.click(radios[4]!)
      fireEvent.keyDown(radios[4]!, { key: '0' })
      expect(getByTestId('rating-value').textContent).toBe('0')
    })

    it('does not clear when allowClear is false', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const { getAllByRole, getByTestId } = render(() => (
        <StarRating defaultValue={3} onValueChange={onValueChange} />
      ))

      const radios = getAllByRole('radio')
      fireEvent.click(radios[2]!)
      fireEvent.keyDown(radios[2]!, { key: 'Backspace' })
      expect(getByTestId('rating-value').textContent).toBe('3')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('hover preview', () => {
    it('updates hover preview on pointer enter and clears on control pointer leave', () => {
      const onHoverValueChange = vi.fn<(value: number | null) => void>()
      const { getAllByRole, getByRole } = render(() => (
        <StarRating defaultValue={2} onHoverValueChange={onHoverValueChange} />
      ))

      const control = getByRole('radiogroup')
      const radios = getAllByRole('radio')

      fireEvent.pointerEnter(radios[3]!)
      expect(onHoverValueChange).toHaveBeenCalledWith(4)
      expect(radios[3]!.hasAttribute('data-highlighted')).toBe(true)
      expect(radios[3]!.hasAttribute('data-filled')).toBe(true)
      expect(radios[4]!.hasAttribute('data-highlighted')).toBe(false)

      fireEvent.pointerLeave(control)
      expect(onHoverValueChange).toHaveBeenCalledWith(null)
      expect(radios[3]!.hasAttribute('data-highlighted')).toBe(false)
      expect(radios[3]!.hasAttribute('data-filled')).toBe(false)
      expect(radios[1]!.hasAttribute('data-filled')).toBe(true)
    })

    it('supports controlled hoverValue', () => {
      const [hover, setHover] = createSignal<number | null>(4)
      const { getAllByRole } = render(() => (
        <StarRating defaultValue={1} hoverValue={hover()} onHoverValueChange={setHover} />
      ))

      const radios = getAllByRole('radio')
      expect(radios[3]!.hasAttribute('data-highlighted')).toBe(true)
      expect(radios[3]!.hasAttribute('data-filled')).toBe(true)

      setHover(null)
      flush()
      expect(radios[3]!.hasAttribute('data-highlighted')).toBe(false)
      expect(radios[3]!.hasAttribute('data-filled')).toBe(false)
    })
  })

  describe('keyboard navigation', () => {
    it('navigates with Arrow keys, Home, End, and Space/Enter', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const { getAllByRole, getByTestId } = render(() => (
        <StarRating defaultValue={2} onValueChange={onValueChange} />
      ))

      const radios = getAllByRole('radio')
      radios[1]!.focus()

      fireEvent.keyDown(radios[1]!, { key: 'ArrowRight' })
      expect(getByTestId('rating-value').textContent).toBe('3')
      expect(document.activeElement).toBe(radios[2])
      expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe('keyboard')

      fireEvent.keyDown(radios[2]!, { key: 'ArrowUp' })
      expect(getByTestId('rating-value').textContent).toBe('4')
      expect(document.activeElement).toBe(radios[3])

      fireEvent.keyDown(radios[3]!, { key: 'ArrowLeft' })
      expect(getByTestId('rating-value').textContent).toBe('3')

      fireEvent.keyDown(radios[2]!, { key: 'ArrowDown' })
      expect(getByTestId('rating-value').textContent).toBe('2')

      fireEvent.keyDown(radios[1]!, { key: 'End' })
      expect(getByTestId('rating-value').textContent).toBe('5')
      expect(document.activeElement).toBe(radios[4])

      fireEvent.keyDown(radios[4]!, { key: 'Home' })
      expect(getByTestId('rating-value').textContent).toBe('1')
      expect(document.activeElement).toBe(radios[0])
    })

    it('reverses ArrowLeft and ArrowRight in RTL direction', () => {
      const { getAllByRole, getByTestId } = render(() => (
        <DirectionProvider direction="rtl">
          <StarRating defaultValue={3} />
        </DirectionProvider>
      ))

      const radios = getAllByRole('radio')
      radios[2]!.focus()

      fireEvent.keyDown(radios[2]!, { key: 'ArrowLeft' })
      expect(getByTestId('rating-value').textContent).toBe('4')

      fireEvent.keyDown(radios[3]!, { key: 'ArrowRight' })
      expect(getByTestId('rating-value').textContent).toBe('3')
    })

    it('steps by 0.5 with Arrow keys when allowHalf is enabled', () => {
      const { getAllByRole, getByTestId } = render(() => <StarRating allowHalf defaultValue={2} />)

      const radios = getAllByRole('radio')
      radios[1]!.focus()

      fireEvent.keyDown(radios[1]!, { key: 'ArrowRight' })
      expect(getByTestId('rating-value').textContent).toBe('2.5')

      fireEvent.keyDown(radios[2]!, { key: 'ArrowRight' })
      expect(getByTestId('rating-value').textContent).toBe('3')

      fireEvent.keyDown(radios[2]!, { key: 'Home' })
      expect(getByTestId('rating-value').textContent).toBe('0.5')
    })
  })

  describe('disabled and readOnly', () => {
    it('prevents interaction and sets attributes when disabled', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const onHoverValueChange = vi.fn<(value: number | null) => void>()
      const { getAllByRole, getByRole } = render(() => (
        <StarRating
          disabled
          defaultValue={3}
          onValueChange={onValueChange}
          onHoverValueChange={onHoverValueChange}
        />
      ))

      const control = getByRole('radiogroup')
      const radios = getAllByRole('radio')

      expect(control.getAttribute('aria-disabled')).toBe('true')
      expect(control.hasAttribute('data-disabled')).toBe(true)
      expect(radios[0]!.getAttribute('aria-disabled')).toBe('true')
      expect(radios[0]!.hasAttribute('tabindex')).toBe(false)

      fireEvent.pointerEnter(radios[4]!)
      fireEvent.click(radios[4]!)
      fireEvent.keyDown(radios[2]!, { key: 'ArrowRight' })

      expect(onValueChange).not.toHaveBeenCalled()
      expect(onHoverValueChange).not.toHaveBeenCalled()
    })

    it('prevents value changes and hover preview when readOnly', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const onHoverValueChange = vi.fn<(value: number | null) => void>()
      const { getAllByRole, getByRole } = render(() => (
        <StarRating
          readOnly
          defaultValue={4}
          onValueChange={onValueChange}
          onHoverValueChange={onHoverValueChange}
        />
      ))

      const control = getByRole('radiogroup')
      const radios = getAllByRole('radio')

      expect(control.getAttribute('aria-readonly')).toBe('true')
      expect(control.hasAttribute('data-readonly')).toBe(true)

      fireEvent.pointerEnter(radios[0]!)
      fireEvent.click(radios[0]!)
      fireEvent.keyDown(radios[3]!, { key: 'ArrowLeft' })

      expect(onValueChange).not.toHaveBeenCalled()
      expect(onHoverValueChange).not.toHaveBeenCalled()
    })
  })

  describe('field and Form integration', () => {
    it('integrates with Field.Root, Field.Label, and Field.Description', () => {
      const { getAllByRole, getByRole, getByTestId } = render(() => (
        <Field.Root name="score" data-testid="field-root">
          <Field.Label>Overall score</Field.Label>
          <Rating.Root defaultValue={0} data-testid="rating-root">
            <Rating.Control>
              <For each={[1, 2, 3, 4, 5]}>
                {(index) => (
                  <Rating.Item index={index}>
                    <Rating.ItemIndicator>★</Rating.ItemIndicator>
                  </Rating.Item>
                )}
              </For>
            </Rating.Control>
          </Rating.Root>
          <Field.Description>Choose between 1 and 5 stars.</Field.Description>
        </Field.Root>
      ))

      const control = getByRole('radiogroup')
      const fieldRoot = getByTestId('field-root')
      const ratingRoot = getByTestId('rating-root')

      expect(control.getAttribute('aria-labelledby')).toBeTruthy()
      expect(control.getAttribute('aria-describedby')).toBeTruthy()
      expect(ratingRoot.hasAttribute('data-filled')).toBe(false)

      const radios = getAllByRole('radio')
      fireEvent.click(radios[3]!)

      expect(ratingRoot.hasAttribute('data-filled')).toBe(true)
      expect(ratingRoot.hasAttribute('data-dirty')).toBe(true)
      expect(ratingRoot.hasAttribute('data-touched')).toBe(true)
      expect(fieldRoot.hasAttribute('data-filled')).toBe(true)
      expect(fieldRoot.hasAttribute('data-dirty')).toBe(true)
    })

    it('submits hidden input value in FormData and resets on native form reset', () => {
      let submitted: FormDataEntryValue | null = null

      const { container, getAllByRole, getByTestId } = render(() => (
        <Form
          onSubmit={(e) => {
            e.preventDefault()
            submitted = new FormData(e.currentTarget).get('rating')
          }}
        >
          <StarRating name="rating" defaultValue={2} required />
          <button type="submit">Submit</button>
          <button type="reset">Reset</button>
        </Form>
      ))

      const form = container.querySelector('form')!
      const radios = getAllByRole('radio')

      fireEvent.click(radios[4]!)
      expect(getByTestId('rating-value').textContent).toBe('5')

      fireEvent.submit(form)
      expect(submitted).toBe('5')

      form.reset()
      flush()
      expect(getByTestId('rating-value').textContent).toBe('2')
    })
  })

  describe('cancellation and preventBaseUIHandler', () => {
    it('cancels value change when eventDetails.cancel() is called', () => {
      const { getAllByRole, getByTestId } = render(() => (
        <StarRating
          defaultValue={2}
          onValueChange={(_val, details) => {
            details.cancel()
          }}
        />
      ))

      fireEvent.click(getAllByRole('radio')[4]!)
      expect(getByTestId('rating-value').textContent).toBe('2')
    })

    it('skips internal click and keydown handlers when event.preventBaseUIHandler() is called', () => {
      const onValueChange = vi.fn<(value: number, details: RatingRoot.ChangeEventDetails) => void>()
      const { getAllByRole } = render(() => (
        <Rating.Root defaultValue={2} onValueChange={onValueChange}>
          <Rating.Control
            onKeyDown={(event) => {
              event.preventBaseUIHandler()
            }}
          >
            <For each={[1, 2, 3, 4, 5]}>
              {(index) => (
                <Rating.Item
                  index={index}
                  onClick={(event) => {
                    event.preventBaseUIHandler()
                  }}
                >
                  <Rating.ItemIndicator>★</Rating.ItemIndicator>
                </Rating.Item>
              )}
            </For>
          </Rating.Control>
        </Rating.Root>
      ))

      const radios = getAllByRole('radio')
      fireEvent.click(radios[4]!)
      fireEvent.keyDown(radios[1]!, { key: 'ArrowRight' })

      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('label, Value, and composition props', () => {
    it('associates Rating.Label with Rating.Control and focuses active item on label click', () => {
      const { getByText, getByRole, getAllByRole } = render(() => <StarRating defaultValue={3} />)

      const label = getByText('Product rating')
      const control = getByRole('radiogroup')
      const radios = getAllByRole('radio')

      expect(label.id).toBeTruthy()
      expect(control.getAttribute('aria-labelledby')).toBe(label.id)

      fireEvent.click(label)
      expect(document.activeElement).toBe(radios[2])
    })

    it('names items with an English default, a getItemAriaLabel formatter, or a per-item label', () => {
      const items = () => (
        <Rating.Control>
          <For each={[1, 2, 3]}>
            {(index) => (
              <Show when={index === 3} fallback={<Rating.Item index={index}>★</Rating.Item>}>
                <Rating.Item index={index} aria-label="Top">
                  ★
                </Rating.Item>
              </Show>
            )}
          </For>
        </Rating.Control>
      )

      const first = render(() => <Rating.Root count={3}>{items()}</Rating.Root>)
      expect(first.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual([
        '1 star',
        '2 stars',
        'Top',
      ])
      first.unmount()

      const second = render(() => (
        <Rating.Root count={3} getItemAriaLabel={(index, count) => `${index} / ${count} étoiles`}>
          {items()}
        </Rating.Root>
      ))
      expect(second.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual([
        '1 / 3 étoiles',
        '2 / 3 étoiles',
        'Top',
      ])
    })

    it('supports function children on Rating.Value', () => {
      const { getByTestId, getAllByRole } = render(() => (
        <Rating.Root defaultValue={3} count={5}>
          <Rating.Control>
            <For each={[1, 2, 3, 4, 5]}>
              {(index) => <Rating.Item index={index}>★</Rating.Item>}
            </For>
          </Rating.Control>
          <Rating.Value data-testid="custom-val">
            {(value, state) => `${value} of ${state.count}`}
          </Rating.Value>
        </Rating.Root>
      ))

      expect(getByTestId('custom-val').textContent).toBe('3 of 5')
      fireEvent.click(getAllByRole('radio')[4]!)
      expect(getByTestId('custom-val').textContent).toBe('5 of 5')
    })

    it('supports render, functional class, functional style, and ref composition', () => {
      let rootNode: HTMLElement | undefined
      let itemNode: HTMLElement | undefined

      const { getByTestId } = render(() => (
        <Rating.Root
          defaultValue={2}
          data-testid="root"
          ref={(el) => {
            rootNode = el
          }}
          class={(state) => (state.filled ? 'is-filled' : 'is-empty')}
          style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
          render={(props) => <section {...props} />}
        >
          <Rating.Control>
            <Rating.Item
              index={1}
              data-testid="item-1"
              ref={(el) => {
                itemNode = el
              }}
              class={(state) => (state.filled ? 'star-on' : 'star-off')}
              render={(props) => <button type="button" {...props} />}
            >
              <Rating.ItemIndicator>★</Rating.ItemIndicator>
            </Rating.Item>
          </Rating.Control>
        </Rating.Root>
      ))

      const root = getByTestId('root')
      const item = getByTestId('item-1')

      expect(root.tagName).toBe('SECTION')
      expect(rootNode).toBe(root)
      expect(root.classList.contains('is-filled')).toBe(true)
      expect(root.style.opacity).toBe('1')

      expect(item.tagName).toBe('BUTTON')
      expect(itemNode).toBe(item)
      expect(item.classList.contains('star-on')).toBe(true)
    })
  })
})
