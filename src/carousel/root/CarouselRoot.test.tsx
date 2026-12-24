import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, For, Show } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Carousel } from '..'
import type { CarouselRootActions, CarouselRootChangeEventDetails } from '..'
import { DirectionProvider } from '../../direction-provider'

type OnIndexChange = (index: number, eventDetails: CarouselRootChangeEventDetails) => void

function renderCarousel(
  props: Partial<Carousel.Root.Props> & {
    slideCount?: number
    showAutoplayTrigger?: boolean
  } = {},
) {
  const slideCount = props.slideCount ?? 4
  const showAutoplayTrigger = props.showAutoplayTrigger ?? false
  const indices = Array.from({ length: slideCount }, (_, i) => i)

  return render(() => (
    <Carousel.Root aria-label="Featured" {...props}>
      <Carousel.Viewport data-testid="viewport">
        <Carousel.Track data-testid="track">
          <For each={indices}>
            {(i) => <Carousel.Item data-testid={`slide-${i}`}>Slide {i + 1}</Carousel.Item>}
          </For>
        </Carousel.Track>
      </Carousel.Viewport>
      <Carousel.Previous>Prev</Carousel.Previous>
      <Carousel.Next>Next</Carousel.Next>
      <Carousel.IndicatorGroup data-testid="indicator-group">
        <For each={indices}>
          {(i) => (
            <Carousel.Indicator index={i} aria-label={`Go to slide ${i + 1}`}>
              {i + 1}
            </Carousel.Indicator>
          )}
        </For>
      </Carousel.IndicatorGroup>
      <Show when={showAutoplayTrigger} fallback={null}>
        <Carousel.AutoplayTrigger>Autoplay</Carousel.AutoplayTrigger>
      </Show>
    </Carousel.Root>
  ))
}

const originalMatchMedia = window.matchMedia

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  })
})

describe('<Carousel.Root />', () => {
  it('renders region landmark, ARIA roledescription, data attributes, and CSS vars', () => {
    renderCarousel({ slideCount: 3 })

    const root = screen.getByRole('region', { name: 'Featured' })
    expect(root.getAttribute('aria-roledescription')).toBe('carousel')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.getAttribute('data-can-scroll-prev')).toBeNull()
    expect(root.getAttribute('data-can-scroll-next')).toBe('')
    expect(root.style.getPropertyValue('--carousel-index')).toBe('0')
    expect(root.style.getPropertyValue('--carousel-count')).toBe('3')
    expect(root.style.getPropertyValue('--carousel-progress')).toBe('0')

    const prev = screen.getByRole('button', { name: 'Prev' }) as HTMLButtonElement
    const next = screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement
    expect(prev.disabled).toBe(true)
    expect(prev.getAttribute('data-disabled')).toBe('')
    expect(next.disabled).toBe(false)
    expect(next.getAttribute('data-disabled')).toBeNull()
  })

  it('supports uncontrolled navigation via Previous, Next, and Indicator', () => {
    const onIndexChange = vi.fn<OnIndexChange>()
    renderCarousel({ slideCount: 4, defaultIndex: 1, onIndexChange })

    const root = screen.getByRole('region', { name: 'Featured' })
    expect(root.style.getPropertyValue('--carousel-index')).toBe('1')
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')
    expect(screen.getByRole('button', { name: 'Go to slide 2' }).getAttribute('aria-current')).toBe(
      'true',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByTestId('slide-2').getAttribute('data-active')).toBe('')
    expect(onIndexChange).toHaveBeenLastCalledWith(
      2,
      expect.objectContaining({ reason: 'trigger-press' }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Prev' }))
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')
    expect(onIndexChange).toHaveBeenLastCalledWith(
      1,
      expect.objectContaining({ reason: 'trigger-press' }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Go to slide 4' }))
    expect(screen.getByTestId('slide-3').getAttribute('data-active')).toBe('')
    expect(root.style.getPropertyValue('--carousel-progress')).toBe('1')
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true)
    expect(onIndexChange).toHaveBeenLastCalledWith(
      3,
      expect.objectContaining({ reason: 'indicator-press' }),
    )
  })

  it('calls viewport.scrollTo only once per user navigation', () => {
    renderCarousel({ slideCount: 3 })

    const viewport = screen.getByTestId('viewport')
    const scrollToSpy = vi.fn<(options?: ScrollToOptions) => void>()
    viewport.scrollTo = scrollToSpy as unknown as typeof viewport.scrollTo

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    flush()
    expect(scrollToSpy).toHaveBeenCalledTimes(1)
  })

  it('supports controlled index and onIndexChange', () => {
    const [index, setIndex] = createSignal(0)
    render(() => (
      <Carousel.Root
        aria-label="Controlled"
        index={index()}
        onIndexChange={(next) => setIndex(next)}
      >
        <Carousel.Viewport>
          <Carousel.Track>
            <Carousel.Item data-testid="slide-0">Slide 1</Carousel.Item>
            <Carousel.Item data-testid="slide-1">Slide 2</Carousel.Item>
            <Carousel.Item data-testid="slide-2">Slide 3</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
        <Carousel.Next>Next</Carousel.Next>
      </Carousel.Root>
    ))

    expect(screen.getByTestId('slide-0').getAttribute('data-active')).toBe('')

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(index()).toBe(1)
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')

    setIndex(2)
    flush()
    expect(screen.getByTestId('slide-2').getAttribute('data-active')).toBe('')
  })

  it('wraps around at ends when loop is enabled and respects step', () => {
    renderCarousel({ slideCount: 4, loop: true, step: 2 })

    const prev = screen.getByRole('button', { name: 'Prev' }) as HTMLButtonElement
    const next = screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement
    expect(prev.disabled).toBe(false)
    expect(next.disabled).toBe(false)

    fireEvent.click(prev)
    expect(screen.getByTestId('slide-2').getAttribute('data-active')).toBe('')

    fireEvent.click(next)
    expect(screen.getByTestId('slide-0').getAttribute('data-active')).toBe('')
  })

  it('advances and retreats multiple slides with step and exposes --carousel-step', () => {
    renderCarousel({ slideCount: 7, step: 3 })

    const root = screen.getByRole('region', { name: 'Featured' })
    const prev = screen.getByRole('button', { name: 'Prev' })
    const next = screen.getByRole('button', { name: 'Next' })

    expect(root.style.getPropertyValue('--carousel-step')).toBe('3')

    fireEvent.click(next)
    expect(screen.getByTestId('slide-3').getAttribute('data-active')).toBe('')

    fireEvent.click(next)
    expect(screen.getByTestId('slide-6').getAttribute('data-active')).toBe('')

    fireEvent.click(prev)
    expect(screen.getByTestId('slide-3').getAttribute('data-active')).toBe('')

    fireEvent.click(prev)
    expect(screen.getByTestId('slide-0').getAttribute('data-active')).toBe('')
  })

  it('disables all interactive parts, keyboard navigation, and autoplay when disabled', () => {
    vi.useFakeTimers()
    const onIndexChange = vi.fn<OnIndexChange>()
    renderCarousel({
      slideCount: 3,
      defaultIndex: 1,
      loop: true,
      autoplay: true,
      autoplayInterval: 500,
      disabled: true,
      showAutoplayTrigger: true,
      onIndexChange,
    })

    const root = screen.getByRole('region', { name: 'Featured' })
    const viewport = screen.getByTestId('viewport')
    const track = screen.getByTestId('track')
    const slide0 = screen.getByTestId('slide-0')
    const indicatorGroup = screen.getByTestId('indicator-group')
    const prev = screen.getByRole('button', { name: 'Prev' }) as HTMLButtonElement
    const next = screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement
    const indicator = screen.getByRole('button', { name: 'Go to slide 1' }) as HTMLButtonElement
    const autoplayBtn = screen.getByRole('button', { name: 'Autoplay' }) as HTMLButtonElement

    expect(root.getAttribute('data-disabled')).toBe('')
    expect(viewport.getAttribute('data-disabled')).toBe('')
    expect(track.getAttribute('data-disabled')).toBe('')
    expect(slide0.getAttribute('data-disabled')).toBe('')
    expect(indicatorGroup.getAttribute('data-disabled')).toBe('')
    expect(prev.disabled).toBe(true)
    expect(next.disabled).toBe(true)
    expect(indicator.disabled).toBe(true)
    expect(autoplayBtn.disabled).toBe(true)

    fireEvent.click(next)
    fireEvent.click(prev)
    fireEvent.click(indicator)
    fireEvent.keyDown(root, { key: 'ArrowRight' })
    fireEvent.keyDown(root, { key: 'End' })
    vi.advanceTimersByTime(2000)
    flush()

    expect(onIndexChange).not.toHaveBeenCalled()
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')
  })

  it('exposes imperative actions via actionsRef', () => {
    let actions: CarouselRootActions | undefined
    const onIndexChange = vi.fn<OnIndexChange>()
    renderCarousel({
      slideCount: 4,
      onIndexChange,
      showAutoplayTrigger: true,
      actionsRef: (api) => {
        actions = api
      },
    })

    expect(actions).toBeDefined()

    actions?.scrollNext()
    flush()
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')
    expect(onIndexChange).toHaveBeenLastCalledWith(
      1,
      expect.objectContaining({ reason: 'imperative-action' }),
    )

    actions?.scrollTo(3, { instant: true })
    flush()
    expect(screen.getByTestId('slide-3').getAttribute('data-active')).toBe('')

    actions?.scrollPrev()
    flush()
    expect(screen.getByTestId('slide-2').getAttribute('data-active')).toBe('')

    const autoplayBtn = screen.getByRole('button', { name: 'Autoplay' })
    expect(autoplayBtn.getAttribute('aria-pressed')).toBe('false')

    actions?.play()
    flush()
    expect(autoplayBtn.getAttribute('aria-pressed')).toBe('true')
    expect(autoplayBtn.getAttribute('data-playing')).toBe('')

    actions?.pause()
    flush()
    expect(autoplayBtn.getAttribute('aria-pressed')).toBe('false')
    expect(autoplayBtn.getAttribute('data-playing')).toBeNull()
  })

  it('handles keyboard navigation in horizontal, vertical, and RTL modes', () => {
    const onIndexChange = vi.fn<OnIndexChange>()
    const { unmount } = renderCarousel({ slideCount: 4, onIndexChange })

    const root = screen.getByRole('region', { name: 'Featured' })

    fireEvent.keyDown(root, { key: 'ArrowRight' })
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')
    expect(onIndexChange).toHaveBeenLastCalledWith(
      1,
      expect.objectContaining({ reason: 'keyboard' }),
    )

    fireEvent.keyDown(root, { key: 'End' })
    expect(screen.getByTestId('slide-3').getAttribute('data-active')).toBe('')

    fireEvent.keyDown(root, { key: 'ArrowLeft' })
    expect(screen.getByTestId('slide-2').getAttribute('data-active')).toBe('')

    fireEvent.keyDown(root, { key: 'Home' })
    expect(screen.getByTestId('slide-0').getAttribute('data-active')).toBe('')
    unmount()

    // Vertical orientation
    const vertical = renderCarousel({ slideCount: 3, orientation: 'vertical' })
    const vRoot = screen.getByRole('region', { name: 'Featured' })
    expect(vRoot.getAttribute('data-orientation')).toBe('vertical')

    fireEvent.keyDown(vRoot, { key: 'ArrowDown' })
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')

    fireEvent.keyDown(vRoot, { key: 'ArrowUp' })
    expect(screen.getByTestId('slide-0').getAttribute('data-active')).toBe('')
    vertical.unmount()

    // RTL horizontal orientation
    render(() => (
      <DirectionProvider direction="rtl">
        <Carousel.Root aria-label="RTL Carousel">
          <Carousel.Viewport>
            <Carousel.Track>
              <Carousel.Item data-testid="rtl-0">1</Carousel.Item>
              <Carousel.Item data-testid="rtl-1">2</Carousel.Item>
              <Carousel.Item data-testid="rtl-2">3</Carousel.Item>
            </Carousel.Track>
          </Carousel.Viewport>
        </Carousel.Root>
      </DirectionProvider>
    ))
    const rtlRoot = screen.getByRole('region', { name: 'RTL Carousel' })
    fireEvent.keyDown(rtlRoot, { key: 'ArrowLeft' })
    expect(screen.getByTestId('rtl-1').getAttribute('data-active')).toBe('')

    fireEvent.keyDown(rtlRoot, { key: 'ArrowRight' })
    expect(screen.getByTestId('rtl-0').getAttribute('data-active')).toBe('')
  })

  it('pauses autoplay on keyboard focus by default', () => {
    vi.useFakeTimers()
    renderCarousel({ autoplay: true, autoplayInterval: 1000 })
    fireEvent.focusIn(screen.getByRole('button', { name: 'Next' }))
    flush()
    vi.advanceTimersByTime(1000)
    flush()
    expect(screen.getByTestId('slide-0').hasAttribute('data-active')).toBe(true)
  })

  it('keeps autoplay running on keyboard focus when pauseOnFocus is false', () => {
    vi.useFakeTimers()
    renderCarousel({ autoplay: true, autoplayInterval: 1000, pauseOnFocus: false })
    fireEvent.focusIn(screen.getByRole('button', { name: 'Next' }))
    flush()
    vi.advanceTimersByTime(1000)
    flush()
    expect(screen.getByTestId('slide-1').hasAttribute('data-active')).toBe(true)
  })

  it('supports autoplay, AutoplayTrigger, pauseOnHover, and pauseOnFocus without pointer click conflict', () => {
    vi.useFakeTimers()
    const onIndexChange = vi.fn<OnIndexChange>()
    renderCarousel({
      slideCount: 3,
      loop: true,
      autoplay: true,
      autoplayInterval: 1000,
      pauseOnHover: true,
      pauseOnFocus: true,
      showAutoplayTrigger: true,
      onIndexChange,
    })

    const root = screen.getByRole('region', { name: 'Featured' })
    const nextBtn = screen.getByRole('button', { name: 'Next' })
    const autoplayBtn = screen.getByRole('button', { name: 'Autoplay' })
    expect(root.getAttribute('data-playing')).toBe('')
    expect(autoplayBtn.getAttribute('aria-pressed')).toBe('true')

    vi.advanceTimersByTime(1000)
    flush()
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')
    expect(onIndexChange).toHaveBeenLastCalledWith(
      1,
      expect.objectContaining({ reason: 'autoplay' }),
    )

    // Pointer click on Next focuses the button, but autoplay resumes once pointer leaves
    fireEvent.mouseEnter(root)
    fireEvent.pointerDown(nextBtn)
    fireEvent.focusIn(nextBtn)
    fireEvent.click(nextBtn)
    fireEvent.pointerUp(window)
    expect(screen.getByTestId('slide-2').getAttribute('data-active')).toBe('')

    fireEvent.mouseLeave(root)
    vi.advanceTimersByTime(1000)
    flush()
    expect(screen.getByTestId('slide-0').getAttribute('data-active')).toBe('')

    // Keyboard focus pauses autoplay
    fireEvent.focusIn(autoplayBtn)
    vi.advanceTimersByTime(2500)
    flush()
    expect(screen.getByTestId('slide-0').getAttribute('data-active')).toBe('')

    fireEvent.focusOut(autoplayBtn, { relatedTarget: document.body })
    vi.advanceTimersByTime(1000)
    flush()
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')

    // AutoplayTrigger toggles playing state off and back on
    fireEvent.click(autoplayBtn)
    expect(root.getAttribute('data-playing')).toBeNull()
    expect(autoplayBtn.getAttribute('aria-pressed')).toBe('false')

    vi.advanceTimersByTime(2000)
    flush()
    expect(screen.getByTestId('slide-1').getAttribute('data-active')).toBe('')
  })

  it('disables autoplay by default and uses instant scrolling when prefers-reduced-motion is reduce', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn<(query: string) => MediaQueryList>(
        (query: string) =>
          ({
            matches: query === '(prefers-reduced-motion: reduce)',
            media: query,
            onchange: null,
            addListener: vi.fn<() => void>(),
            removeListener: vi.fn<() => void>(),
            addEventListener: vi.fn<() => void>(),
            removeEventListener: vi.fn<() => void>(),
            dispatchEvent: vi.fn<() => boolean>(),
          }) as unknown as MediaQueryList,
      ),
    })

    renderCarousel({ slideCount: 3, autoplay: true, showAutoplayTrigger: true })

    const root = screen.getByRole('region', { name: 'Featured' })
    const viewport = screen.getByTestId('viewport')
    const scrollToSpy = vi.fn<(options?: ScrollToOptions) => void>()
    viewport.scrollTo = scrollToSpy as unknown as typeof viewport.scrollTo

    expect(root.getAttribute('data-playing')).toBeNull()
    expect(screen.getByRole('button', { name: 'Autoplay' }).getAttribute('aria-pressed')).toBe(
      'false',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(scrollToSpy).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }))
  })

  it('respects eventDetails.cancel() and event.preventBaseUIHandler()', () => {
    const onIndexChange = vi.fn<OnIndexChange>((_next, details) => {
      details.cancel()
    })

    const { unmount } = renderCarousel({ slideCount: 3, onIndexChange })
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onIndexChange).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('slide-0').getAttribute('data-active')).toBe('')
    unmount()

    const onIndexChange2 = vi.fn<OnIndexChange>()
    render(() => (
      <Carousel.Root
        aria-label="Preventable"
        onIndexChange={onIndexChange2}
        onKeyDown={(event) => event.preventBaseUIHandler()}
      >
        <Carousel.Viewport>
          <Carousel.Track>
            <Carousel.Item data-testid="p-0">1</Carousel.Item>
            <Carousel.Item data-testid="p-1">2</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
        <Carousel.Next onClick={(event) => event.preventBaseUIHandler()}>Next</Carousel.Next>
      </Carousel.Root>
    ))

    const root = screen.getByRole('region', { name: 'Preventable' })
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.keyDown(root, { key: 'ArrowRight' })
    expect(onIndexChange2).not.toHaveBeenCalled()
    expect(screen.getByTestId('p-0').getAttribute('data-active')).toBe('')
  })

  it('supports render prop, function class/style, and ref composition', () => {
    let rootRef: HTMLElement | undefined
    render(() => (
      <Carousel.Root
        aria-label="Custom"
        ref={(el) => {
          rootRef = el
        }}
        class={(state) => [
          'base-carousel',
          { 'is-horizontal': state.orientation === 'horizontal' },
        ]}
        style={(state) => ({ '--custom-count': String(state.count) })}
        render={(props, state) => <section {...props} data-custom-index={String(state.index)} />}
      >
        <Carousel.Viewport>
          <Carousel.Track>
            <Carousel.Item>1</Carousel.Item>
            <Carousel.Item>2</Carousel.Item>
          </Carousel.Track>
        </Carousel.Viewport>
      </Carousel.Root>
    ))

    const root = screen.getByRole('region', { name: 'Custom' })
    expect(root.tagName).toBe('SECTION')
    expect(rootRef).toBe(root)
    expect(root.classList.contains('base-carousel')).toBe(true)
    expect(root.classList.contains('is-horizontal')).toBe(true)
    expect(root.getAttribute('data-custom-index')).toBe('0')
    expect(root.style.getPropertyValue('--custom-count')).toBe('2')
  })
})

describe('carousel pages and playback', () => {
  it('groups navigation, labels controls and exposes current metrics through actions', () => {
    let api!: CarouselRootActions
    renderCarousel({
      slideCount: 5,
      slidesPerPage: 2,
      actionsRef: (value) => {
        api = value
      },
    })
    const track = screen.getByTestId('track')
    expect(screen.getByRole('button', { name: 'Next' }).getAttribute('aria-controls')).toBe(
      track.id,
    )
    expect(track.getAttribute('aria-live')).toBe('polite')
    expect(api.getCount()).toBe(5)
    expect(screen.getByRole('region').style.getPropertyValue('--carousel-page-count')).toBe('3')
    expect(screen.getByTestId('slide-1').hasAttribute('data-active')).toBe(true)
    expect(screen.getByTestId('slide-0').hasAttribute('data-first')).toBe(true)
    expect(screen.getByTestId('slide-4').hasAttribute('data-last')).toBe(true)
    expect(api.canScrollPrev()).toBe(false)
    api.scrollNext()
    flush()
    expect(api.getIndex()).toBe(2)
    expect(api.getProgress()).toBe(0.5)
    api.scrollNext()
    flush()
    expect(api.getIndex()).toBe(4)
    expect(api.canScrollNext()).toBe(false)
    api.scrollPrev()
    flush()
    expect(api.getIndex()).toBe(2)
  })
  it('moves the single tab stop and selects the destination page', () => {
    renderCarousel({ slidesPerPage: 2 })
    const dots = screen.getByTestId('indicator-group').querySelectorAll('button')
    expect([...dots].map((dot) => dot.tabIndex)).toEqual([0, -1, -1, -1])
    dots[0]!.focus()
    fireEvent.keyDown(dots[0]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(dots[1])
    expect(screen.getByTestId('slide-2').hasAttribute('data-active')).toBe(true)
  })
  it('preserves the remaining interval while hovered', () => {
    vi.useFakeTimers()
    let api!: CarouselRootActions
    renderCarousel({
      defaultPlaying: true,
      autoplayInterval: 1000,
      actionsRef: (value) => {
        api = value
      },
    })
    const region = screen.getByRole('region')
    expect(region.style.getPropertyValue('--carousel-interval')).toBe('1000ms')
    vi.advanceTimersByTime(700)
    fireEvent.mouseEnter(region)
    expect(region.hasAttribute('data-paused')).toBe(true)
    vi.advanceTimersByTime(1000)
    fireEvent.mouseLeave(region)
    vi.advanceTimersByTime(299)
    flush()
    expect(api.getIndex()).toBe(0)
    vi.advanceTimersByTime(1)
    flush()
    expect(api.getIndex()).toBe(1)
  })
  it('does not override a controlled playback value', () => {
    const changes = vi.fn<(value: boolean) => void>()
    renderCarousel({
      playing: false,
      defaultPlaying: true,
      onPlayingChange: changes,
      showAutoplayTrigger: true,
    })
    const toggle = screen.getByRole('button', { name: 'Autoplay' })
    fireEvent.click(toggle)
    expect(changes).toHaveBeenCalledWith(true, expect.objectContaining({ reason: 'trigger-press' }))
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
  })
  it('supports cancellation of playback changes', () => {
    let api!: CarouselRootActions
    renderCarousel({
      defaultPlaying: true,
      actionsRef: (value) => {
        api = value
      },
      onPlayingChange: (_, details) => details.cancel(),
    })
    api.pause()
    flush()
    expect(api.isPlaying()).toBe(true)
  })
})
