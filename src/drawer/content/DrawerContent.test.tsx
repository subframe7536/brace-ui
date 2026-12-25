import { cleanup, render, screen } from '@solidjs/testing-library'
import { afterEach, describe, expect, it } from 'vitest'

import { Drawer } from '../index'

afterEach(cleanup)

describe('Drawer.Content', () => {
  it('renders data-drawer-content without adding public swipe-ignore attributes', () => {
    render(() => (
      <Drawer.Root defaultOpen>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup>
              <Drawer.Content data-testid="content">Drawer Body</Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    ))

    const content = screen.getByTestId('content')
    expect(content.hasAttribute('data-drawer-content')).toBe(true)
    expect(content.hasAttribute('data-base-ui-swipe-ignore')).toBe(false)
    expect(content.textContent).toBe('Drawer Body')
  })
})
