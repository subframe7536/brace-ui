import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Avatar } from '../index'

interface MockImage {
  complete: boolean
  naturalWidth: number
  onload: (() => void) | null
  onerror: (() => void) | null
  referrerPolicy: string
  crossOrigin: string | null
  sizes: string
  src: string
  srcset: string
}

function installMockImage(options: { completeOnSet?: boolean; naturalWidth?: number } = {}) {
  const { completeOnSet = false, naturalWidth = 100 } = options
  const images: Array<MockImage> = []
  window.Image = function MockImage() {
    let srcValue = ''
    let srcsetValue = ''
    const img: MockImage = {
      complete: false,
      naturalWidth: 0,
      onload: null,
      onerror: null,
      referrerPolicy: '',
      crossOrigin: null,
      sizes: '',
      get src() {
        return srcValue
      },
      set src(value: string) {
        srcValue = value
        if (completeOnSet) {
          img.complete = true
          img.naturalWidth = naturalWidth
        }
      },
      get srcset() {
        return srcsetValue
      },
      set srcset(value: string) {
        srcsetValue = value
        if (completeOnSet) {
          img.complete = true
          img.naturalWidth = naturalWidth
        }
      },
    }
    images.push(img)
    return img
  } as unknown as typeof window.Image
  return images
}

describe('<Avatar.Fallback />', () => {
  const OriginalImage = window.Image

  afterEach(() => {
    window.Image = OriginalImage
    vi.useRealTimers()
  })

  it('renders a span element by default and forwards ref', () => {
    let capturedRef: HTMLSpanElement | undefined

    render(() => (
      <Avatar.Root>
        <Avatar.Fallback
          data-testid="fallback"
          ref={(el) => {
            capturedRef = el
          }}
        >
          JD
        </Avatar.Fallback>
      </Avatar.Root>
    ))

    const fallback = screen.getByTestId('fallback')
    expect(fallback.tagName).toBe('SPAN')
    expect(capturedRef).toBe(fallback)
    expect(fallback.textContent).toBe('JD')
  })

  it('throws when rendered outside Avatar.Root', () => {
    expect(() => render(() => <Avatar.Fallback>JD</Avatar.Fallback>)).toThrow(
      /brace-ui: AvatarRootContext is missing/,
    )
  })

  it('does not render children if the image loaded', () => {
    installMockImage({ completeOnSet: true })

    render(() => (
      <Avatar.Root>
        <Avatar.Image src="avatar.png" alt="Jane" />
        <Avatar.Fallback data-testid="fallback">JD</Avatar.Fallback>
      </Avatar.Root>
    ))

    expect(screen.queryByTestId('fallback')).toBeNull()
  })

  it('renders the fallback if the image fails to load', () => {
    const images = installMockImage()

    render(() => (
      <Avatar.Root>
        <Avatar.Image src="broken.png" alt="Jane" />
        <Avatar.Fallback>AC</Avatar.Fallback>
      </Avatar.Root>
    ))

    images.at(-1)?.onerror?.()
    flush()
    expect(screen.getByText('AC')).toBeTruthy()
  })

  it('hides once Avatar.Image finishes loading', () => {
    const images = installMockImage()

    render(() => (
      <Avatar.Root>
        <Avatar.Image src="avatar.png" alt="Jane" />
        <Avatar.Fallback>JD</Avatar.Fallback>
      </Avatar.Root>
    ))

    expect(screen.getByText('JD')).toBeTruthy()

    images.at(-1)?.onload?.()
    flush()
    expect(screen.queryByText('JD')).toBeNull()
  })

  it('shows the fallback when a loaded image is unmounted', () => {
    installMockImage({ completeOnSet: true })
    const [showImage, setShowImage] = createSignal(true)

    render(() => (
      <div>
        <button type="button" onClick={() => setShowImage(false)}>
          Hide image
        </button>
        <Avatar.Root>
          <Show when={showImage()}>
            <Avatar.Image data-testid="image" src="avatar.png" />
          </Show>
          <Avatar.Fallback data-testid="fallback">AC</Avatar.Fallback>
        </Avatar.Root>
      </div>
    ))

    expect(screen.queryByTestId('fallback')).toBeNull()
    expect(screen.getByTestId('image')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Hide image' }))
    expect(screen.getByTestId('fallback')).toBeTruthy()
    expect(screen.queryByTestId('image')).toBeNull()
  })

  it('keeps fallback mounted and image unmounted while the image is loading', () => {
    installMockImage()
    const [showImage, setShowImage] = createSignal(false)

    render(() => (
      <div>
        <button type="button" onClick={() => setShowImage(true)}>
          Show image
        </button>
        <Avatar.Root>
          <Avatar.Image data-testid="image" src={showImage() ? 'avatar.png' : undefined} />
          <Avatar.Fallback data-testid="fallback">AC</Avatar.Fallback>
        </Avatar.Root>
      </div>
    ))

    expect(screen.queryByTestId('image')).toBeNull()
    expect(screen.getByTestId('fallback')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Show image' }))
    expect(screen.queryByTestId('image')).toBeNull()
    expect(screen.getByTestId('fallback')).toBeTruthy()
  })

  describe('prop: delay', () => {
    it('shows the fallback when the delay has elapsed', () => {
      vi.useFakeTimers()

      render(() => (
        <Avatar.Root>
          <Avatar.Fallback delay={100}>AC</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(screen.queryByText('AC')).toBeNull()

      vi.advanceTimersByTime(99)
      flush()
      expect(screen.queryByText('AC')).toBeNull()

      vi.advanceTimersByTime(1)
      flush()
      expect(screen.getByText('AC')).toBeTruthy()
    })

    it('shows the fallback immediately when delay is 0', () => {
      vi.useFakeTimers()

      render(() => (
        <Avatar.Root>
          <Avatar.Image />
          <Avatar.Fallback delay={0}>AC</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(screen.getByText('AC')).toBeTruthy()
    })

    it('shows the fallback when delay changes to 0', () => {
      vi.useFakeTimers()
      const [delay, setDelay] = createSignal<number | undefined>(100)

      render(() => (
        <Avatar.Root>
          <Avatar.Image />
          <Avatar.Fallback delay={delay()}>AC</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(screen.queryByText('AC')).toBeNull()

      setDelay(0)
      flush()
      expect(screen.getByText('AC')).toBeTruthy()
    })

    it('keeps the fallback visible when delay changes from undefined to a number', () => {
      vi.useFakeTimers()
      const [delay, setDelay] = createSignal<number | undefined>(undefined)

      render(() => (
        <Avatar.Root>
          <Avatar.Image />
          <Avatar.Fallback delay={delay()}>AC</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(screen.getByText('AC')).toBeTruthy()

      setDelay(100)
      flush()
      expect(screen.getByText('AC')).toBeTruthy()
    })

    it('keeps the fallback visible across a number -> undefined -> number delay change', () => {
      vi.useFakeTimers()
      const [delay, setDelay] = createSignal<number | undefined>(100)

      render(() => (
        <Avatar.Root>
          <Avatar.Image />
          <Avatar.Fallback delay={delay()}>AC</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(screen.queryByText('AC')).toBeNull()

      setDelay(undefined)
      flush()
      expect(screen.getByText('AC')).toBeTruthy()

      setDelay(100)
      flush()
      expect(screen.getByText('AC')).toBeTruthy()
    })
  })
})
