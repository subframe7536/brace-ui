import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'

import { Avatar } from '../index'
import type { ImageLoadingStatus } from '../index'

describe('Avatar.Root', () => {
  const OriginalImage = window.Image

  afterEach(() => {
    window.Image = OriginalImage
  })

  it('renders a span element and forwards ref and native props', () => {
    let spanEl: HTMLSpanElement | undefined

    render(() => (
      <Avatar.Root
        ref={(el) => {
          spanEl = el
        }}
        data-testid="root"
        aria-label="User avatar"
      >
        JD
      </Avatar.Root>
    ))

    const root = screen.getByTestId('root')
    expect(root.tagName).toBe('SPAN')
    expect(spanEl).toBe(root)
    expect(root.getAttribute('aria-label')).toBe('User avatar')
    expect(root.textContent).toBe('JD')
    expect(root.hasAttribute('data-image-loading-status')).toBe(false)
  })

  it('supports function class/style, Solid class arrays/objects, and render prop', () => {
    let observedStatus: ImageLoadingStatus | undefined

    render(() => (
      <Avatar.Root
        data-testid="root"
        class={(state) => ['avatar-root', { 'is-idle': state.imageLoadingStatus === 'idle' }]}
        style={(state) => ({ opacity: state.imageLoadingStatus === 'idle' ? '1' : '0.5' })}
        render={(props, state) => {
          observedStatus = state.imageLoadingStatus
          return <div {...props} />
        }}
      >
        JD
      </Avatar.Root>
    ))

    const root = screen.getByTestId('root')
    expect(root.tagName).toBe('DIV')
    expect(observedStatus).toBe('idle')
    expect(root.classList.contains('avatar-root')).toBe(true)
    expect(root.classList.contains('is-idle')).toBe(true)
    expect(root.style.opacity).toBe('1')
  })

  it('updates root state when child Avatar.Image loading status changes', () => {
    let activeImage: { onload: (() => void) | null; onerror: (() => void) | null } | undefined

    window.Image = function MockImage() {
      const img = {
        complete: false,
        naturalWidth: 0,
        onload: null as (() => void) | null,
        onerror: null as (() => void) | null,
        referrerPolicy: '',
        crossOrigin: null as string | null,
        sizes: '',
        src: '',
        srcset: '',
      }
      activeImage = img
      return img
    } as unknown as typeof window.Image

    const [src, setSrc] = createSignal<string | undefined>('avatar.png')

    render(() => (
      <Avatar.Root data-testid="root" class={(state) => `status-${state.imageLoadingStatus}`}>
        <Avatar.Image src={src()} alt="Jane Doe" />
        <Avatar.Fallback>JD</Avatar.Fallback>
      </Avatar.Root>
    ))

    const root = screen.getByTestId('root')
    expect(root.className).toBe('status-loading')

    activeImage?.onload?.()
    flush()
    expect(root.className).toBe('status-loaded')

    setSrc('broken.png')
    flush()
    expect(root.className).toBe('status-loading')

    activeImage?.onerror?.()
    flush()
    expect(root.className).toBe('status-error')
  })
})
