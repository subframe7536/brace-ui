import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Avatar, AvatarImageDataAttributes } from '../index'
import type { ImageLoadingStatus } from '../index'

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

function mockImageLoading({ completeOnSet = false, naturalWidth = 100 } = {}) {
  const OriginalImage = window.Image
  const images: Array<MockImage> = []

  window.Image = function MockImage() {
    let srcValue = ''
    let srcSetValue = ''
    const obj: MockImage = {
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
          obj.complete = true
          obj.naturalWidth = naturalWidth
        }
      },
      get srcset() {
        return srcSetValue
      },
      set srcset(value: string) {
        srcSetValue = value
        if (completeOnSet) {
          obj.complete = true
          obj.naturalWidth = naturalWidth
        }
      },
    }
    images.push(obj)
    return obj
  } as unknown as typeof window.Image

  return {
    images,
    restore() {
      window.Image = OriginalImage
    },
  }
}

describe('<Avatar.Image />', () => {
  let restoreImage: () => void

  function installImageMock(options?: Parameters<typeof mockImageLoading>[0]) {
    restoreImage()
    const imageMock = mockImageLoading(options)
    restoreImage = imageMock.restore
    return imageMock
  }

  beforeEach(() => {
    restoreImage = mockImageLoading({ completeOnSet: true }).restore
  })

  afterEach(() => {
    restoreImage()
  })

  it('throws when rendered outside Avatar.Root', () => {
    expect(() => render(() => <Avatar.Image src="avatar.png" />)).toThrow(
      /brace-ui: AvatarRootContext is missing/,
    )
  })

  it('renders an img element, forwards ref, class/style functions, and render prop', () => {
    let imgEl: HTMLImageElement | undefined
    let observedStatus: ImageLoadingStatus | undefined

    render(() => (
      <Avatar.Root>
        <Avatar.Image
          ref={(el) => {
            imgEl = el
          }}
          data-testid="image"
          src="avatar.png"
          alt="Jane Doe"
          class={(state) => ['avatar-img', { 'is-loaded': state.imageLoadingStatus === 'loaded' }]}
          style={(state) => ({ opacity: state.imageLoadingStatus === 'loaded' ? '1' : '0' })}
          render={(props, state) => {
            observedStatus = state.imageLoadingStatus
            return <img {...props} />
          }}
        />
      </Avatar.Root>
    ))

    const image = screen.getByTestId('image')
    expect(image.tagName).toBe('IMG')
    expect(imgEl).toBe(image)
    expect(observedStatus).toBe('loaded')
    expect(image.classList.contains('avatar-img')).toBe(true)
    expect(image.classList.contains('is-loaded')).toBe(true)
    expect(image.style.opacity).toBe('1')
  })

  it('passes native image props to the rendered image', () => {
    render(() => (
      <Avatar.Root>
        <Avatar.Image
          crossorigin="anonymous"
          data-testid="image"
          referrerpolicy="no-referrer"
          sizes="48px"
          src="avatar.png"
          srcset="avatar.png 1x, avatar@2x.png 2x"
        />
      </Avatar.Root>
    ))

    const image = screen.getByTestId('image')
    expect(image.getAttribute('crossorigin')).toBe('anonymous')
    expect(image.getAttribute('referrerpolicy')).toBe('no-referrer')
    expect(image.getAttribute('sizes')).toBe('48px')
    expect(image.getAttribute('srcset')).toBe('avatar.png 1x, avatar@2x.png 2x')
  })

  it('shows the image when only srcset is provided', () => {
    render(() => (
      <Avatar.Root>
        <Avatar.Image data-testid="image" sizes="48px" srcset="avatar.png 1x" />
        <Avatar.Fallback>JD</Avatar.Fallback>
      </Avatar.Root>
    ))

    expect(screen.getByTestId('image').getAttribute('srcset')).toBe('avatar.png 1x')
    expect(screen.queryByText('JD')).toBeNull()
  })

  it('passes responsive image props to the loading probe', () => {
    const imageMock = installImageMock()

    render(() => (
      <Avatar.Root>
        <Avatar.Image sizes="48px" src="fallback.png" srcset="avatar.png 1x, avatar@2x.png 2x" />
      </Avatar.Root>
    ))

    const probe = imageMock.images[0]
    expect(probe?.sizes).toBe('48px')
    expect(probe?.srcset).toBe('avatar.png 1x, avatar@2x.png 2x')
    expect(probe?.src).toBe('fallback.png')
  })

  it('passes crossOrigin and referrerPolicy to the loading probe', () => {
    const imageMock = installImageMock()

    render(() => (
      <Avatar.Root>
        <Avatar.Image crossorigin="anonymous" referrerpolicy="no-referrer" src="avatar.png" />
      </Avatar.Root>
    ))

    const probe = imageMock.images[0]
    expect(probe?.crossOrigin).toBe('anonymous')
    expect(probe?.referrerPolicy).toBe('no-referrer')
  })

  it('shows the image immediately for a cached src and hides fallback', () => {
    render(() => (
      <Avatar.Root>
        <Avatar.Image src="https://example.com/cached-avatar.png" alt="Jane Doe" />
        <Avatar.Fallback>JD</Avatar.Fallback>
      </Avatar.Root>
    ))

    expect(screen.getByRole('img').getAttribute('src')).toBe(
      'https://example.com/cached-avatar.png',
    )
    expect(screen.queryByText('JD')).toBeNull()
  })

  it('is safe when window.Image is unavailable', () => {
    const OriginalImage = window.Image
    restoreImage()
    // @ts-expect-error simulating SSR environment without Image constructor
    window.Image = undefined
    restoreImage = () => {
      window.Image = OriginalImage
    }

    expect(() =>
      render(() => (
        <Avatar.Root>
          <Avatar.Image src="avatar.png" />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      )),
    ).not.toThrow()

    expect(screen.getByText('JD')).toBeTruthy()
  })

  it('does not apply data-loading or data-error without keepMounted', () => {
    render(() => (
      <Avatar.Root>
        <Avatar.Image data-testid="image" src="avatar.png" />
      </Avatar.Root>
    ))

    const image = screen.getByTestId('image')
    expect(image.hasAttribute(AvatarImageDataAttributes.loading)).toBe(false)
    expect(image.hasAttribute(AvatarImageDataAttributes.error)).toBe(false)
  })

  it('unmounts the image when src changes to undefined', () => {
    const [src, setSrc] = createSignal<string | undefined>('avatar.png')

    render(() => (
      <Avatar.Root>
        <Avatar.Image data-testid="image" src={src()} />
        <Avatar.Fallback>JD</Avatar.Fallback>
      </Avatar.Root>
    ))

    expect(screen.getByTestId('image')).toBeTruthy()
    expect(screen.queryByText('JD')).toBeNull()

    setSrc(undefined)
    flush()
    expect(screen.queryByTestId('image')).toBeNull()
    expect(screen.getByText('JD')).toBeTruthy()
  })

  describe('prop: onLoadingStatusChange', () => {
    it('fires when the image loads', () => {
      const imageMock = installImageMock()
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image src="avatar.png" onLoadingStatusChange={onLoadingStatusChange} />
        </Avatar.Root>
      ))

      expect(onLoadingStatusChange).toHaveBeenCalledWith('loading')
      imageMock.images.at(-1)?.onload?.()
      flush()
      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['loading', 'loaded'])
    })

    it('fires when the image errors', () => {
      const imageMock = installImageMock()
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image src="avatar.png" onLoadingStatusChange={onLoadingStatusChange} />
        </Avatar.Root>
      ))

      expect(onLoadingStatusChange).toHaveBeenCalledWith('loading')
      imageMock.images.at(-1)?.onerror?.()
      flush()
      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['loading', 'error'])
    })

    it('fires for cached image errors without emitting idle', () => {
      installImageMock({ completeOnSet: true, naturalWidth: 0 })
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image src="avatar.png" onLoadingStatusChange={onLoadingStatusChange} />
        </Avatar.Root>
      ))

      expect(onLoadingStatusChange).toHaveBeenCalledWith('error')
      expect(onLoadingStatusChange).not.toHaveBeenCalledWith('idle')
    })

    it('fires error when neither src nor srcset is provided', () => {
      installImageMock()
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image onLoadingStatusChange={onLoadingStatusChange} />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['error'])
      expect(screen.getByText('JD')).toBeTruthy()
    })

    it('transitions loading -> loaded -> loading -> error across src updates', () => {
      const imageMock = installImageMock()
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()
      const [src, setSrc] = createSignal('avatar-1.png')

      render(() => (
        <Avatar.Root>
          <Avatar.Image src={src()} onLoadingStatusChange={onLoadingStatusChange} />
        </Avatar.Root>
      ))

      imageMock.images.at(-1)?.onload?.()
      flush()

      setSrc('avatar-2.png')
      flush()
      imageMock.images.at(-1)?.onerror?.()
      flush()

      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual([
        'loading',
        'loaded',
        'loading',
        'error',
      ])
    })

    it('ignores stale onload callbacks after src changes', () => {
      const imageMock = installImageMock()
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()
      const [src, setSrc] = createSignal('avatar-1.png')

      render(() => (
        <Avatar.Root>
          <Avatar.Image src={src()} onLoadingStatusChange={onLoadingStatusChange} />
        </Avatar.Root>
      ))

      const firstProbe = imageMock.images[0]
      const staleOnLoad = firstProbe?.onload
      expect(typeof staleOnLoad).toBe('function')

      setSrc('avatar-2.png')
      flush()

      // Cleanup detaches the property AND invoking the previously captured callback must be a no-op.
      expect(firstProbe?.onload).toBeNull()
      let staleCallbackRan = false
      if (staleOnLoad) {
        staleCallbackRan = true
        staleOnLoad()
      }
      flush()
      expect(staleCallbackRan).toBe(true)
      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['loading'])

      imageMock.images.at(-1)?.onload?.()
      flush()
      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['loading', 'loaded'])
    })
  })

  describe('prop: keepMounted', () => {
    it('mounts the image while loading without preloading it', () => {
      const imageMock = installImageMock()

      render(() => (
        <Avatar.Root>
          <Avatar.Image data-testid="image" keepMounted src="avatar.png" />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(screen.getByTestId('image').getAttribute('src')).toBe('avatar.png')
      expect(screen.getByText('JD')).toBeTruthy()
      expect(imageMock.images.length).toBe(0)
    })

    it('derives the status from the rendered element load event', () => {
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            src="avatar.png"
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      fireEvent.load(screen.getByTestId('image'))
      expect(screen.queryByText('JD')).toBeNull()
      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['loading', 'loaded'])
    })

    it('keeps the image mounted when it fails to load', () => {
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            src="avatar.png"
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      fireEvent.error(screen.getByTestId('image'))
      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['loading', 'error'])
      expect(screen.getByTestId('image')).toBeTruthy()
      expect(screen.getByText('JD')).toBeTruthy()
    })

    it('calls the user onError handler', () => {
      const onError = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image data-testid="image" keepMounted src="avatar.png" onError={onError} />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      fireEvent.error(screen.getByTestId('image'))
      expect(onError).toHaveBeenCalledTimes(1)
      expect(screen.getByText('JD')).toBeTruthy()
    })

    it('calls the user onLoad handler', () => {
      const onLoad = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image data-testid="image" keepMounted src="avatar.png" onLoad={onLoad} />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      fireEvent.load(screen.getByTestId('image'))
      expect(onLoad).toHaveBeenCalledTimes(1)
      expect(screen.queryByText('JD')).toBeNull()
    })

    it('lets a user onLoad handler prevent the status update via preventBaseUIHandler', () => {
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            onLoad={(event) => event.preventBaseUIHandler()}
            onLoadingStatusChange={onLoadingStatusChange}
            src="avatar.png"
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      fireEvent.load(screen.getByTestId('image'))
      expect(screen.getByTestId('image').hasAttribute(AvatarImageDataAttributes.loading)).toBe(true)
      expect(screen.getByText('JD')).toBeTruthy()
      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['loading'])
    })

    it('lets a user onError handler prevent the status update via preventBaseUIHandler', () => {
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            onError={(event) => event.preventBaseUIHandler()}
            onLoadingStatusChange={onLoadingStatusChange}
            src="avatar.png"
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      fireEvent.error(screen.getByTestId('image'))
      expect(screen.getByTestId('image').hasAttribute(AvatarImageDataAttributes.error)).toBe(false)
      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['loading'])
    })

    it('resets the status when the src prop changes', () => {
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()
      const [src, setSrc] = createSignal('avatar-1.png')

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            src={src()}
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      fireEvent.load(screen.getByTestId('image'))
      expect(screen.queryByText('JD')).toBeNull()
      onLoadingStatusChange.mockClear()

      setSrc('avatar-2.png')
      flush()
      expect(onLoadingStatusChange).toHaveBeenCalledWith('loading')
      expect(screen.getByText('JD')).toBeTruthy()

      fireEvent.load(screen.getByTestId('image'))
      expect(screen.queryByText('JD')).toBeNull()
      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['loading', 'loaded'])
    })

    it('hides the image from assistive technology until it loads', () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image alt="Jane Doe" data-testid="image" keepMounted src="avatar.png" />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(screen.getByTestId('image').getAttribute('aria-hidden')).toBe('true')
      expect(screen.queryByRole('img')).toBeNull()

      fireEvent.load(screen.getByTestId('image'))
      expect(screen.getByTestId('image').hasAttribute('aria-hidden')).toBe(false)
      expect(screen.getByRole('img', { name: 'Jane Doe' })).toBeTruthy()
    })

    it('keeps the image hidden from assistive technology after an error', () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image alt="Jane Doe" data-testid="image" keepMounted src="avatar.png" />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      fireEvent.error(screen.getByTestId('image'))
      expect(screen.getByTestId('image').hasAttribute(AvatarImageDataAttributes.error)).toBe(true)
      expect(screen.getByTestId('image').getAttribute('aria-hidden')).toBe('true')
      expect(screen.getByText('JD')).toBeTruthy()
    })

    it('hides the image from assistive technology again when the source changes', () => {
      const [src, setSrc] = createSignal('avatar-1.png')

      render(() => (
        <Avatar.Root>
          <Avatar.Image alt="Jane Doe" data-testid="image" keepMounted src={src()} />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      fireEvent.load(screen.getByTestId('image'))
      expect(screen.getByTestId('image').hasAttribute('aria-hidden')).toBe(false)

      setSrc('avatar-2.png')
      flush()
      expect(screen.getByTestId('image').getAttribute('aria-hidden')).toBe('true')
    })

    it('preserves an explicitly provided aria-hidden value', () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image
            alt="Jane Doe"
            aria-hidden="false"
            data-testid="image"
            keepMounted
            src="avatar.png"
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(screen.getByTestId('image').getAttribute('aria-hidden')).toBe('false')

      fireEvent.load(screen.getByTestId('image'))
      expect(screen.queryByText('JD')).toBeNull()
      expect(screen.getByTestId('image').getAttribute('aria-hidden')).toBe('false')
    })

    it('marks the not-loaded states with data attributes', () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image data-testid="image" keepMounted src="avatar.png" />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      const img = screen.getByTestId('image')
      expect(img.hasAttribute(AvatarImageDataAttributes.loading)).toBe(true)
      expect(img.hasAttribute(AvatarImageDataAttributes.error)).toBe(false)

      fireEvent.load(img)
      expect(img.hasAttribute(AvatarImageDataAttributes.loading)).toBe(false)
      expect(img.hasAttribute(AvatarImageDataAttributes.error)).toBe(false)

      fireEvent.error(img)
      expect(img.hasAttribute(AvatarImageDataAttributes.error)).toBe(true)
      expect(img.hasAttribute(AvatarImageDataAttributes.loading)).toBe(false)
    })

    it('does not override source props in a render callback', () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image
            keepMounted
            render={(props) => (
              <img
                alt=""
                data-testid="image"
                sizes="48px"
                src="avatar.png"
                srcset="avatar.png 1x"
                {...props}
              />
            )}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      const image = screen.getByTestId('image')
      expect(image.getAttribute('sizes')).toBe('48px')
      expect(image.getAttribute('src')).toBe('avatar.png')
      expect(image.getAttribute('srcset')).toBe('avatar.png 1x')
    })

    it('applies the source props after the ones configuring the request', () => {
      let keys: Array<string> = []

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            keepMounted
            src="avatar.png"
            loading="lazy"
            sizes="48px"
            srcset="avatar.png 1x, avatar@2x.png 2x"
            render={(props) => {
              keys = Object.keys(props)
              return <img alt="" {...props} />
            }}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      // Attributes are set in props order, and Safari and Firefox start fetching as soon as
      // `src` lands. Anything configuring that request has to be applied before it.
      expect(keys).toEqual(expect.arrayContaining(['loading', 'sizes', 'srcset', 'src']))
      expect(keys.indexOf('src')).toBeGreaterThan(keys.indexOf('loading'))
      expect(keys.indexOf('src')).toBeGreaterThan(keys.indexOf('sizes'))
      expect(keys.indexOf('src')).toBeGreaterThan(keys.indexOf('srcset'))
    })

    it('reports error when keepMounted has no src or srcset', () => {
      const onLoadingStatusChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            onLoadingStatusChange={onLoadingStatusChange}
          />
          <Avatar.Fallback>JD</Avatar.Fallback>
        </Avatar.Root>
      ))

      expect(onLoadingStatusChange.mock.calls.map(([s]) => s)).toEqual(['error'])
      expect(screen.getByText('JD')).toBeTruthy()
    })

    it('updates functional class and style reactively across keepMounted load transitions', () => {
      render(() => (
        <Avatar.Root>
          <Avatar.Image
            data-testid="image"
            keepMounted
            src="avatar.png"
            class={(state) => `status-${state.imageLoadingStatus}`}
            style={(state) => ({ opacity: state.imageLoadingStatus === 'loaded' ? '1' : '0' })}
          />
        </Avatar.Root>
      ))

      const img = screen.getByTestId('image')
      expect(img.className).toBe('status-loading')
      expect(img.style.opacity).toBe('0')

      fireEvent.load(img)
      expect(img.className).toBe('status-loaded')
      expect(img.style.opacity).toBe('1')

      fireEvent.error(img)
      expect(img.className).toBe('status-error')
      expect(img.style.opacity).toBe('0')
    })

    it('does not apply data-ending-style with keepMounted when src changes', () => {
      const [src, setSrc] = createSignal('avatar-1.png')

      render(() => (
        <Avatar.Root>
          <Avatar.Image data-testid="image" keepMounted src={src()} />
        </Avatar.Root>
      ))

      const img = screen.getByTestId('image')
      fireEvent.load(img)
      expect(img.hasAttribute(AvatarImageDataAttributes.loading)).toBe(false)

      setSrc('avatar-2.png')
      flush()
      expect(img.hasAttribute('data-ending-style')).toBe(false)
      expect(img.hasAttribute(AvatarImageDataAttributes.loading)).toBe(true)
    })
  })
})

describe('audit regression B6: cached Avatar.Image skips initial data-starting-style', () => {
  it('skips data-starting-style on first mount when keepMounted image is already complete', () => {
    const completeDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete')
    const naturalWidthDesc = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'naturalWidth',
    )
    Object.defineProperty(HTMLImageElement.prototype, 'complete', {
      configurable: true,
      get: () => true,
    })
    Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
      configurable: true,
      get: () => 40,
    })

    try {
      render(() => (
        <Avatar.Root>
          <Avatar.Image keepMounted src="https://example.com/cached.png" alt="Cached" />
          <Avatar.Fallback>FB</Avatar.Fallback>
        </Avatar.Root>
      ))

      const img = screen.getByRole('img', { name: 'Cached' })
      expect(img.hasAttribute('data-starting-style')).toBe(false)
      expect(img.hasAttribute('data-loading')).toBe(false)
      expect(img.hasAttribute('data-error')).toBe(false)
    } finally {
      if (completeDesc) {
        Object.defineProperty(HTMLImageElement.prototype, 'complete', completeDesc)
      } else {
        delete (HTMLImageElement.prototype as { complete?: boolean }).complete
      }
      if (naturalWidthDesc) {
        Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', naturalWidthDesc)
      } else {
        delete (HTMLImageElement.prototype as { naturalWidth?: number }).naturalWidth
      }
    }
  })

  it('skips data-starting-style in default preload mode on cache hit (complete + naturalWidth > 0) while preserving uncached starting-style and error handling', () => {
    const OriginalImage = window.Image
    let mode: 'cached' | 'uncached' | 'sync-error' = 'cached'
    let lastCreatedImage: { onload: (() => void) | null; onerror: (() => void) | null } | undefined

    function recordImage(img: MockImage) {
      lastCreatedImage = img
    }
    class MockImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      crossOrigin: string | null = null
      referrerPolicy = ''
      sizes = ''
      srcset = ''
      complete = false
      naturalWidth = 0

      set src(_value: string) {
        if (mode === 'cached') {
          this.complete = true
          this.naturalWidth = 1
        } else if (mode === 'sync-error') {
          this.complete = true
          this.naturalWidth = 0
        } else {
          this.complete = false
          this.naturalWidth = 0
        }
        recordImage(this)
      }
    }

    ;(window as { Image: unknown }).Image = MockImage
    try {
      // 1. Cache hit: complete=true, naturalWidth=1 -> inserts WITHOUT data-starting-style
      mode = 'cached'
      const cached = render(() => (
        <Avatar.Root>
          <Avatar.Image src="https://example.com/prewarmed.png" alt="Prewarmed" />
          <Avatar.Fallback>FB</Avatar.Fallback>
        </Avatar.Root>
      ))
      flush()
      const cachedImg = screen.getByRole('img', { name: 'Prewarmed' })
      expect(cachedImg.hasAttribute('data-starting-style')).toBe(false)
      cached.unmount()

      // 2. Uncached: complete=false -> loads async WITH data-starting-style
      mode = 'uncached'
      const uncached = render(() => (
        <Avatar.Root>
          <Avatar.Image src="https://example.com/uncached.png" alt="Uncached" />
          <Avatar.Fallback>FB</Avatar.Fallback>
        </Avatar.Root>
      ))
      flush()
      expect(screen.queryByRole('img', { name: 'Uncached' })).toBeNull()
      lastCreatedImage?.onload?.()
      flush()
      const uncachedImg = screen.getByRole('img', { name: 'Uncached' })
      expect(uncachedImg.hasAttribute('data-starting-style')).toBe(true)
      uncached.unmount()

      // 3. Actual error: complete=true, naturalWidth=0 -> renders fallback, no img
      mode = 'sync-error'
      const errored = render(() => (
        <Avatar.Root>
          <Avatar.Image src="https://example.com/broken.png" alt="Broken" />
          <Avatar.Fallback>ERR-FB</Avatar.Fallback>
        </Avatar.Root>
      ))
      flush()
      expect(screen.queryByRole('img', { name: 'Broken' })).toBeNull()
      expect(screen.getByText('ERR-FB')).toBeTruthy()
      errored.unmount()
    } finally {
      ;(window as { Image: unknown }).Image = OriginalImage
    }
  })

  it('skips data-starting-style for keepMounted cached image that resolves naturalWidth after ref, while keeping it for uncached async load', () => {
    const completeDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete')
    const widthDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'naturalWidth')
    let cachedMode = true

    Object.defineProperty(HTMLImageElement.prototype, 'complete', {
      configurable: true,
      get(this: HTMLImageElement) {
        return cachedMode ? true : this.dataset.loaded === '1'
      },
    })
    Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
      configurable: true,
      get(this: HTMLImageElement) {
        // Simulate real browser/Solid order: before src is applied at ref time, naturalWidth is 0
        if (!this.getAttribute('src')) {
          return 0
        }
        return cachedMode || this.dataset.loaded === '1' ? 1 : 0
      },
    })

    try {
      const cached = render(() => (
        <Avatar.Root>
          <Avatar.Image
            keepMounted
            src="https://example.com/cached-km.png"
            alt="Cached KeepMounted"
          />
        </Avatar.Root>
      ))
      flush()
      const cachedImg = screen.getByRole('img', { name: 'Cached KeepMounted' })
      expect(cachedImg.hasAttribute('data-starting-style')).toBe(false)
      cached.unmount()

      cachedMode = false
      const uncached = render(() => (
        <Avatar.Root>
          <Avatar.Image
            keepMounted
            data-testid="uncached-km"
            src="https://example.com/uncached-km.png"
            alt="Uncached KeepMounted"
          />
        </Avatar.Root>
      ))
      flush()
      const uncachedImg = screen.getByTestId('uncached-km') as HTMLImageElement
      expect(uncachedImg.hasAttribute('data-starting-style')).toBe(false)
      uncachedImg.dataset.loaded = '1'
      fireEvent.load(uncachedImg)
      flush()
      expect(uncachedImg.hasAttribute('data-starting-style')).toBe(true)
      uncached.unmount()
    } finally {
      if (completeDesc) {
        Object.defineProperty(HTMLImageElement.prototype, 'complete', completeDesc)
      }
      if (widthDesc) {
        Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', widthDesc)
      }
    }
  })
})
