import { render } from '@solidjs/testing-library'
import { flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Resizable } from '../index'
import type { ResizableLayout, ResizablePanelActions, ResizablePanelContextValue } from '../index'

describe('resizable imperative redistribution strategy (F5)', () => {
  it('supports preceding, following (default), and both strategies on resize, collapse, and expand', () => {
    let latestLayout: ResizableLayout = {}
    let middleActions: ResizablePanelActions | undefined
    let middlePanelCtx: ResizablePanelContextValue | undefined

    function MiddleContent() {
      middlePanelCtx = Resizable.usePanel()
      return <div>Middle</div>
    }

    render(() => (
      <Resizable.Root
        defaultValue={{ left: 40, middle: 40, right: 20 }}
        onValueChange={(layout) => {
          latestLayout = layout
        }}
      >
        <Resizable.Panel id="left" min={10} />
        <Resizable.Handle />
        <Resizable.Panel
          id="middle"
          min={20}
          collapsible
          collapsedSize={5}
          actionsRef={(actions) => {
            middleActions = actions
          }}
        >
          <MiddleContent />
        </Resizable.Panel>
        <Resizable.Handle />
        <Resizable.Panel id="right" min={20} />
      </Resizable.Root>
    ))
    flush()

    // Right panel is already at min=20, so default 'following' cannot grow middle.
    middleActions!.resize(50)
    flush()
    expect(middleActions!.getSize()).toBeCloseTo(40, 2)

    // Using 'preceding' steals 10% from left (40 -> 30) while keeping right at 20.
    middleActions!.resize(50, 'preceding')
    flush()
    expect(latestLayout.left).toBeCloseTo(30, 2)
    expect(latestLayout.middle).toBeCloseTo(50, 2)
    expect(latestLayout.right).toBeCloseTo(20, 2)

    // Using 'both' shrinks middle by 10% (50 -> 40) and splits +5% to left and +5% to right.
    middlePanelCtx!.resize(40, 'both')
    flush()
    expect(latestLayout.left).toBeCloseTo(35, 2)
    expect(latestLayout.middle).toBeCloseTo(40, 2)
    expect(latestLayout.right).toBeCloseTo(25, 2)

    // Collapse with 'preceding' gives freed 35% to left (35 -> 70), leaving right at 25.
    middleActions!.collapse('preceding')
    flush()
    expect(middleActions!.isCollapsed()).toBe(true)
    expect(latestLayout.left).toBeCloseTo(70, 2)
    expect(latestLayout.middle).toBeCloseTo(5, 2)
    expect(latestLayout.right).toBeCloseTo(25, 2)

    // Expand with 'preceding' restores last expanded size (40) from left (70 -> 35).
    middlePanelCtx!.expand('preceding')
    flush()
    expect(middleActions!.isCollapsed()).toBe(false)
    expect(latestLayout.left).toBeCloseTo(35, 2)
    expect(latestLayout.middle).toBeCloseTo(40, 2)
    expect(latestLayout.right).toBeCloseTo(25, 2)
  })
})
