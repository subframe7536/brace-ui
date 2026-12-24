import { fireEvent, render } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Tree } from '../index'
import type { TreeItemInstance, TreeRootActions, TreeRootChangeEventDetails } from '../index'

interface FileNode {
  id: string
  name: string
  disabled?: boolean
  isLeaf?: boolean
  children?: Array<FileNode>
}

const SAMPLE_TREE: Array<FileNode> = [
  {
    id: 'src',
    name: 'src',
    children: [
      {
        id: 'components',
        name: 'components',
        children: [
          { id: 'button', name: 'Button.tsx' },
          { id: 'tree', name: 'Tree.tsx' },
        ],
      },
      { id: 'index', name: 'index.ts' },
    ],
  },
  { id: 'package', name: 'package.json' },
  { id: 'readme', name: 'README.md' },
]

function getTreeItem(container: HTMLElement, label: string): HTMLElement {
  const match = Array.from(container.querySelectorAll<HTMLElement>('[role="treeitem"]')).find(
    (el) => el.getAttribute('aria-label') === label,
  )
  if (!match) {
    throw new Error(`Tree item "${label}" not found`)
  }
  return match
}

function queryTreeItem(container: HTMLElement, label: string): HTMLElement | undefined {
  return Array.from(container.querySelectorAll<HTMLElement>('[role="treeitem"]')).find(
    (el) => el.getAttribute('aria-label') === label,
  )
}

async function flushMicrotasks(turns = 4): Promise<void> {
  for (let i = 0; i < turns; i += 1) {
    await Promise.resolve()
  }
  flush()
}

describe('<Tree.Root />', () => {
  describe('rendering, ARIA, and data attributes', () => {
    it('renders tree with default accessors, ARIA attributes, roving tabindex, and open/closed data attributes', () => {
      const onValueChange =
        vi.fn<(value: string | null, details: TreeRootChangeEventDetails) => void>()

      const { container, getByRole } = render(() => (
        <Tree.Root aria-label="Files" items={SAMPLE_TREE} onValueChange={onValueChange} />
      ))

      const tree = getByRole('tree')
      expect(tree.tagName).toBe('DIV')
      expect(tree.getAttribute('aria-label')).toBe('Files')
      expect(tree.getAttribute('data-selection-mode')).toBe('single')
      expect(tree.getAttribute('aria-multiselectable')).toBeNull()

      const srcItem = getTreeItem(container, 'src')
      const pkgItem = getTreeItem(container, 'package.json')
      expect(srcItem.tagName).toBe('DIV')
      expect(srcItem.getAttribute('aria-level')).toBe('1')
      expect(srcItem.getAttribute('aria-posinset')).toBe('1')
      expect(srcItem.getAttribute('aria-setsize')).toBe('3')
      expect(srcItem.getAttribute('aria-expanded')).toBe('false')
      expect(srcItem.hasAttribute('data-closed')).toBe(true)
      expect(srcItem.hasAttribute('data-open')).toBe(false)
      expect(srcItem.getAttribute('tabindex')).toBe('0')
      expect(pkgItem.getAttribute('tabindex')).toBe('-1')
      expect(pkgItem.getAttribute('aria-expanded')).toBeNull()
      expect(pkgItem.hasAttribute('data-leaf')).toBe(true)
      expect(pkgItem.hasAttribute('data-closed')).toBe(false)

      // Clicking branch selects (narrowed single string value) and opens it
      fireEvent.click(srcItem)
      expect(onValueChange).toHaveBeenCalledWith(
        'src',
        expect.objectContaining({ reason: 'pointer' }),
      )
      expect(srcItem.getAttribute('aria-expanded')).toBe('true')
      expect(srcItem.getAttribute('aria-selected')).toBe('true')
      expect(srcItem.hasAttribute('data-open')).toBe(true)
      expect(srcItem.hasAttribute('data-closed')).toBe(false)
      expect(srcItem.hasAttribute('data-selected')).toBe(true)

      expect(srcItem.querySelector(':scope > [role="group"]')?.tagName).toBe('DIV')
      const componentsItem = getTreeItem(container, 'components')
      expect(componentsItem.getAttribute('aria-level')).toBe('2')
      expect(componentsItem.getAttribute('aria-posinset')).toBe('1')
      expect(componentsItem.getAttribute('aria-setsize')).toBe('2')
      expect(componentsItem.style.getPropertyValue('--tree-level')).toBe('1')

      // Clicking again closes it
      fireEvent.click(srcItem)
      expect(srcItem.getAttribute('aria-expanded')).toBe('false')
      expect(srcItem.hasAttribute('data-closed')).toBe(true)
      expect(container.querySelectorAll('[role="treeitem"]').length).toBe(3)
    })

    it('renders primitive string arrays without custom accessors', () => {
      const { container } = render(() => (
        <Tree.Root aria-label="Strings" items={['Alpha', 'Beta', 'Gamma']} />
      ))

      expect(getTreeItem(container, 'Alpha').getAttribute('aria-posinset')).toBe('1')
      expect(getTreeItem(container, 'Gamma').getAttribute('aria-posinset')).toBe('3')
      expect(getTreeItem(container, 'Alpha').hasAttribute('data-leaf')).toBe(true)
    })

    it('respects expandOnClick={false} while keeping Tree.ItemTrigger functional', () => {
      const { container } = render(() => (
        <Tree.Root aria-label="Files" items={SAMPLE_TREE} expandOnClick={false} />
      ))

      const src = getTreeItem(container, 'src')
      fireEvent.click(src)
      expect(src.getAttribute('aria-selected')).toBe('true')
      expect(src.getAttribute('aria-expanded')).toBe('false')

      // Clicking trigger toggles expansion without changing selection
      const trigger = src.querySelector<HTMLElement>('[data-tree-trigger]')!
      fireEvent.click(trigger)
      expect(src.getAttribute('aria-expanded')).toBe('true')
      expect(src.getAttribute('aria-selected')).toBe('true')
    })

    it('renders Tree.IndentGuide segments matching ancestor depth and state', () => {
      const { container } = render(() => (
        <Tree.Root
          aria-label="Files"
          items={SAMPLE_TREE}
          defaultExpandedValue={['src', 'components']}
          defaultValue="button"
        >
          {function renderItem(item) {
            return (
              <Tree.Item item={item}>
                <Tree.ItemRow class="tree-row">
                  <Tree.IndentGuide
                    class={(state) => `indent-guide depth-${state.depth} level-${state.level}`}
                  />
                  <Tree.ItemTrigger />
                  <Tree.ItemLabel />
                </Tree.ItemRow>
                <Tree.Group>{renderItem}</Tree.Group>
              </Tree.Item>
            )
          }}
        </Tree.Root>
      ))

      const srcRow = getTreeItem(container, 'src').querySelector<HTMLElement>(':scope > .tree-row')!
      const componentsRow = getTreeItem(container, 'components').querySelector<HTMLElement>(
        ':scope > .tree-row',
      )!
      const buttonRow = getTreeItem(container, 'Button.tsx').querySelector<HTMLElement>(
        ':scope > .tree-row',
      )!

      expect(srcRow.querySelectorAll('[data-tree-indent-guide]').length).toBe(0)

      const componentsGuides = componentsRow.querySelectorAll('[data-tree-indent-guide]')
      expect(componentsGuides.length).toBe(1)
      expect(componentsGuides[0]?.getAttribute('data-depth')).toBe('0')
      expect(componentsGuides[0]?.getAttribute('data-level')).toBe('2')
      expect(componentsGuides[0]?.getAttribute('aria-hidden')).toBe('true')
      expect(componentsGuides[0]?.hasAttribute('data-open')).toBe(true)
      expect(componentsGuides[0]?.classList.contains('depth-0')).toBe(true)
      expect(componentsGuides[0]?.classList.contains('level-2')).toBe(true)

      const buttonGuides = buttonRow.querySelectorAll('[data-tree-indent-guide]')
      expect(buttonGuides.length).toBe(2)
      expect(buttonGuides[0]?.getAttribute('data-depth')).toBe('0')
      expect(buttonGuides[1]?.getAttribute('data-depth')).toBe('1')
      expect(buttonGuides[1]?.getAttribute('data-level')).toBe('3')
      expect(buttonGuides[1]?.hasAttribute('data-selected')).toBe(true)
    })

    it('supports nativeButton={false} with custom render element on ItemCheckbox', () => {
      const { container } = render(() => (
        <Tree.Root aria-label="NonNative" items={SAMPLE_TREE} checkable>
          {function renderItem(item) {
            return (
              <Tree.Item item={item}>
                <Tree.ItemRow>
                  <Tree.ItemTrigger />
                  <Tree.ItemCheckbox nativeButton={false} render={(props) => <span {...props} />} />
                  <Tree.ItemLabel />
                </Tree.ItemRow>
                <Tree.Group>{renderItem}</Tree.Group>
              </Tree.Item>
            )
          }}
        </Tree.Root>
      ))

      const src = getTreeItem(container, 'src')
      const trigger = src.querySelector<HTMLElement>('[data-tree-trigger]')!
      const checkbox = src.querySelector<HTMLElement>('[data-tree-checkbox]')!

      expect(trigger.tagName).toBe('SPAN')
      expect(trigger.getAttribute('aria-hidden')).toBe('true')
      expect(checkbox.tagName).toBe('SPAN')
      expect(checkbox.getAttribute('type')).toBeNull()
      expect(checkbox.getAttribute('aria-hidden')).toBe('true')

      fireEvent.click(trigger)
      expect(src.getAttribute('aria-expanded')).toBe('true')

      fireEvent.click(checkbox)
      expect(src.getAttribute('aria-checked')).toBe('true')
    })

    it('exposes useItem() inside Tree.Item and throws outside', () => {
      function CustomBadge() {
        const item = Tree.useItem<FileNode>()
        return (
          <span data-testid={`badge-${item.value}`}>
            {item.value}:{item.lastChild ? 'last' : 'not-last'}
          </span>
        )
      }

      const { getByTestId } = render(() => (
        <Tree.Root aria-label="Hook" items={SAMPLE_TREE}>
          {(item) => (
            <Tree.Item item={item}>
              <Tree.ItemRow>
                <Tree.ItemLabel />
                <CustomBadge />
              </Tree.ItemRow>
            </Tree.Item>
          )}
        </Tree.Root>
      ))

      expect(getByTestId('badge-src').textContent).toBe('src:not-last')
      expect(getByTestId('badge-readme').textContent).toBe('readme:last')

      function Orphan() {
        Tree.useItem()
        return <div />
      }
      expect(() => render(() => <Orphan />)).toThrow(/Tree\.Item/)
    })
  })

  describe('keyboard navigation, typeahead, and RTL', () => {
    it('ignores navigation keys with Ctrl or Meta held', () => {
      const { container } = render(() => <Tree.Root aria-label="Files" items={SAMPLE_TREE} />)

      const src = getTreeItem(container, 'src')
      src.focus()

      for (const modifier of ['ctrlKey', 'metaKey'] as const) {
        for (const key of ['ArrowDown', 'ArrowRight', 'End', 'Enter', ' ', '*']) {
          expect(fireEvent.keyDown(src, { key, [modifier]: true })).toBe(true)
        }
      }
      expect(document.activeElement).toBe(src)
      expect(src.getAttribute('aria-expanded')).toBe('false')

      expect(fireEvent.keyDown(src, { key: 'ArrowRight' })).toBe(false)
      expect(src.getAttribute('aria-expanded')).toBe('true')
    })

    it('moves focus by 10 visible items with PageDown and PageUp, clamped at the edges', () => {
      const items = Array.from({ length: 25 }, (_, i) => ({ id: `n${i}`, name: `Item ${i}` }))
      items[12] = { id: 'n12', name: 'Item 12', disabled: true } as never
      const { container } = render(() => <Tree.Root aria-label="Flat" items={items} />)

      const first = getTreeItem(container, 'Item 0')
      first.focus()

      expect(fireEvent.keyDown(first, { key: 'PageDown' })).toBe(false)
      expect(document.activeElement).toBe(getTreeItem(container, 'Item 10'))
      fireEvent.keyDown(document.activeElement!, { key: 'PageDown' })
      expect(document.activeElement).toBe(getTreeItem(container, 'Item 21'))
      fireEvent.keyDown(document.activeElement!, { key: 'PageDown' })
      expect(document.activeElement).toBe(getTreeItem(container, 'Item 24'))
      fireEvent.keyDown(document.activeElement!, { key: 'PageUp' })
      expect(document.activeElement).toBe(getTreeItem(container, 'Item 14'))
      // Disabled Item 12 is not counted as a navigable item.
      fireEvent.keyDown(document.activeElement!, { key: 'PageUp' })
      expect(document.activeElement).toBe(getTreeItem(container, 'Item 3'))
      fireEvent.keyDown(document.activeElement!, { key: 'PageUp' })
      fireEvent.keyDown(document.activeElement!, { key: 'PageUp' })
      expect(document.activeElement).toBe(first)
    })

    it('handles Ctrl/Meta+Arrow and Ctrl/Meta+Space only in multiple selection mode', () => {
      for (const modifier of ['ctrlKey', 'metaKey'] as const) {
        const { container, unmount } = render(() => (
          <Tree.Root aria-label="Files" items={SAMPLE_TREE} selectionMode="multiple" />
        ))
        const src = getTreeItem(container, 'src')
        const pkg = getTreeItem(container, 'package.json')
        const readme = getTreeItem(container, 'README.md')
        src.focus()

        expect(fireEvent.keyDown(src, { key: 'ArrowDown', [modifier]: true })).toBe(false)
        expect(document.activeElement).toBe(pkg)
        expect(pkg.getAttribute('aria-selected')).toBe('false')
        expect(src.getAttribute('aria-selected')).toBe('false')

        fireEvent.keyDown(pkg, { key: 'ArrowDown', [modifier]: true, shiftKey: true })
        expect(document.activeElement).toBe(readme)
        expect(readme.getAttribute('aria-selected')).toBe('false')

        fireEvent.keyDown(readme, { key: 'ArrowUp', [modifier]: true })
        expect(document.activeElement).toBe(pkg)

        expect(fireEvent.keyDown(pkg, { key: ' ', [modifier]: true })).toBe(false)
        expect(pkg.getAttribute('aria-selected')).toBe('true')
        fireEvent.keyDown(pkg, { key: ' ', [modifier]: true })
        expect(pkg.getAttribute('aria-selected')).toBe('false')

        // Other combos stay ignored.
        expect(fireEvent.keyDown(pkg, { key: 'End', [modifier]: true })).toBe(true)
        expect(document.activeElement).toBe(pkg)
        unmount()
      }
    })

    it('ignores Ctrl/Meta+Arrow and Ctrl/Meta+Space when selectionMode is not multiple', () => {
      for (const selectionMode of ['single', 'none'] as const) {
        const { container, unmount } = render(() => (
          <Tree.Root aria-label="Files" items={SAMPLE_TREE} selectionMode={selectionMode} />
        ))
        const src = getTreeItem(container, 'src')
        src.focus()
        for (const modifier of ['ctrlKey', 'metaKey'] as const) {
          expect(fireEvent.keyDown(src, { key: 'ArrowDown', [modifier]: true })).toBe(true)
          expect(fireEvent.keyDown(src, { key: ' ', [modifier]: true })).toBe(true)
        }
        expect(document.activeElement).toBe(src)
        expect(src.getAttribute('aria-selected')).not.toBe('true')
        unmount()
      }
    })

    it('supports Arrows, Home, End, *, Enter, Space, Typeahead, loopFocus, and RTL', () => {
      const onAction = vi.fn<(item: TreeItemInstance<FileNode>) => void>()

      const { container } = render(() => (
        <Tree.Root aria-label="Files" items={SAMPLE_TREE} loopFocus onAction={onAction} />
      ))

      const src = getTreeItem(container, 'src')
      src.focus()

      // loopFocus wraps ArrowUp from first item to last item
      fireEvent.keyDown(src, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(getTreeItem(container, 'README.md'))
      fireEvent.keyDown(getTreeItem(container, 'README.md'), { key: 'ArrowDown' })
      expect(document.activeElement).toBe(src)

      // ArrowRight expands
      fireEvent.keyDown(src, { key: 'ArrowRight' })
      expect(src.getAttribute('aria-expanded')).toBe('true')

      // ArrowRight again moves to first child
      fireEvent.keyDown(src, { key: 'ArrowRight' })
      const components = getTreeItem(container, 'components')
      expect(document.activeElement).toBe(components)

      // ArrowDown moves to index.ts
      fireEvent.keyDown(components, { key: 'ArrowDown' })
      const index = getTreeItem(container, 'index.ts')
      expect(document.activeElement).toBe(index)

      // Enter selects and fires onAction
      fireEvent.keyDown(index, { key: 'Enter' })
      expect(index.getAttribute('aria-selected')).toBe('true')
      expect(onAction).toHaveBeenCalledTimes(1)
      expect(onAction.mock.calls[0]?.[0]?.value).toBe('index')

      // ArrowLeft from leaf moves to parent
      fireEvent.keyDown(index, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(src)

      // ArrowLeft on open branch closes it
      fireEvent.keyDown(src, { key: 'ArrowLeft' })
      expect(src.getAttribute('aria-expanded')).toBe('false')

      // End moves to last visible item, Home moves to first
      fireEvent.keyDown(src, { key: 'End' })
      expect(document.activeElement).toBe(getTreeItem(container, 'README.md'))
      fireEvent.keyDown(getTreeItem(container, 'README.md'), { key: 'Home' })
      expect(document.activeElement).toBe(src)

      // Typeahead matches "package.json"
      fireEvent.keyDown(src, { key: 'p' })
      expect(document.activeElement).toBe(getTreeItem(container, 'package.json'))

      // RTL via DirectionProvider flips ArrowLeft/ArrowRight
      const { container: rtlContainer } = render(() => (
        <DirectionProvider direction="rtl">
          <Tree.Root aria-label="RTL Files" items={SAMPLE_TREE} />
        </DirectionProvider>
      ))
      const rtlSrc = getTreeItem(rtlContainer, 'src')
      rtlSrc.focus()
      fireEvent.keyDown(rtlSrc, { key: 'ArrowLeft' })
      expect(rtlSrc.getAttribute('aria-expanded')).toBe('true')
      fireEvent.keyDown(rtlSrc, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(getTreeItem(rtlContainer, 'components'))
      fireEvent.keyDown(getTreeItem(rtlContainer, 'components'), { key: 'ArrowRight' })
      expect(document.activeElement).toBe(rtlSrc)
      fireEvent.keyDown(rtlSrc, { key: 'ArrowRight' })
      expect(rtlSrc.getAttribute('aria-expanded')).toBe('false')
    })

    it('supports RTL via DOM dir="rtl" attribute without DirectionProvider', () => {
      const { container } = render(() => (
        <div dir="rtl">
          <Tree.Root aria-label="DOM RTL" items={SAMPLE_TREE} />
        </div>
      ))
      const src = getTreeItem(container, 'src')
      src.focus()
      fireEvent.keyDown(src, { key: 'ArrowLeft' })
      expect(src.getAttribute('aria-expanded')).toBe('true')
    })

    it('clamps ArrowUp/ArrowDown at boundaries when loopFocus is false', () => {
      const { container } = render(() => <Tree.Root aria-label="Clamped" items={SAMPLE_TREE} />)

      const src = getTreeItem(container, 'src')
      const readme = getTreeItem(container, 'README.md')
      src.focus()
      fireEvent.keyDown(src, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(src)

      readme.focus()
      fireEvent.keyDown(readme, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(readme)
    })

    it('expands all enabled sibling branches with * without expanding nested descendants or disabled siblings', () => {
      const siblingTree: Array<FileNode> = [
        {
          id: 'a',
          name: 'Alpha',
          children: [{ id: 'a1', name: 'Alpha-1', children: [{ id: 'a1a', name: 'Deep' }] }],
        },
        {
          id: 'b',
          name: 'Beta',
          disabled: true,
          children: [{ id: 'b1', name: 'Beta-1' }],
        },
        {
          id: 'c',
          name: 'Gamma',
          children: [{ id: 'c1', name: 'Gamma-1' }],
        },
      ]

      const { container } = render(() => <Tree.Root aria-label="Siblings" items={siblingTree} />)

      const alpha = getTreeItem(container, 'Alpha')
      alpha.focus()
      fireEvent.keyDown(alpha, { key: '*' })

      expect(alpha.getAttribute('aria-expanded')).toBe('true')
      expect(getTreeItem(container, 'Beta').getAttribute('aria-expanded')).toBe('false')
      expect(getTreeItem(container, 'Gamma').getAttribute('aria-expanded')).toBe('true')
      // Nested branch Alpha-1 remains closed
      expect(getTreeItem(container, 'Alpha-1').getAttribute('aria-expanded')).toBe('false')
    })

    it('allows unmodified lowercase "a" to reach typeahead even in multiple selection mode and respects typeahead={false}', () => {
      const nodes: Array<FileNode> = [
        { id: 'guides', name: 'Guides' },
        { id: 'about', name: 'About' },
        { id: 'api', name: 'API' },
      ]

      const { container } = render(() => (
        <Tree.Root aria-label="Docs" items={nodes} selectionMode="multiple" />
      ))

      const guides = getTreeItem(container, 'Guides')
      guides.focus()
      // Unmodified 'a' should trigger typeahead to "About", not be swallowed by Ctrl+A
      fireEvent.keyDown(guides, { key: 'a' })
      expect(document.activeElement).toBe(getTreeItem(container, 'About'))

      // typeahead={false} disables character navigation
      const { container: noTaContainer } = render(() => (
        <Tree.Root aria-label="NoTypeahead" items={nodes} typeahead={false} />
      ))
      const noTaGuides = getTreeItem(noTaContainer, 'Guides')
      noTaGuides.focus()
      fireEvent.keyDown(noTaGuides, { key: 'a' })
      expect(document.activeElement).toBe(noTaGuides)
    })

    it('skips disabled first child on ArrowRight and disabled first/last items on Home/End', () => {
      const tree: Array<FileNode> = [
        { id: 'd-first', name: 'DisabledFirst', disabled: true },
        {
          id: 'branch',
          name: 'Branch',
          children: [
            { id: 'd-child', name: 'DisabledChild', disabled: true },
            { id: 'e-child', name: 'EnabledChild' },
          ],
        },
        { id: 'd-last', name: 'DisabledLast', disabled: true },
      ]

      const { container } = render(() => (
        <Tree.Root aria-label="SkipDisabled" items={tree} defaultExpandedValue={['branch']} />
      ))

      const branch = getTreeItem(container, 'Branch')
      const enabledChild = getTreeItem(container, 'EnabledChild')
      expect(branch.getAttribute('tabindex')).toBe('0')

      branch.focus()
      fireEvent.keyDown(branch, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(enabledChild)

      fireEvent.keyDown(enabledChild, { key: 'Home' })
      expect(document.activeElement).toBe(branch)

      fireEvent.keyDown(branch, { key: 'End' })
      expect(document.activeElement).toBe(enabledChild)
    })

    it('ignores key events originating from interactive children inside Tree.ItemAction', () => {
      const { container, getByRole } = render(() => (
        <Tree.Root aria-label="Actions" items={SAMPLE_TREE}>
          {(item) => (
            <Tree.Item item={item}>
              <Tree.ItemRow>
                <Tree.ItemLabel />
                <Tree.ItemAction>
                  <button type="button">Edit {item.label}</button>
                </Tree.ItemAction>
              </Tree.ItemRow>
            </Tree.Item>
          )}
        </Tree.Root>
      ))

      const editBtn = getByRole('button', { name: 'Edit src' })
      editBtn.focus()
      fireEvent.keyDown(editBtn, { key: 'ArrowDown' })
      fireEvent.keyDown(editBtn, { key: 'Enter' })

      expect(document.activeElement).toBe(editBtn)
      expect(getTreeItem(container, 'src').getAttribute('aria-selected')).toBe('false')
    })
  })

  describe('focus recovery and roving tabindex', () => {
    it('moves focus and roving tab stop to collapsed ancestor when active descendant is hidden', () => {
      let actions: TreeRootActions<FileNode> | undefined
      const { container } = render(() => (
        <Tree.Root
          aria-label="Recovery"
          items={SAMPLE_TREE}
          defaultExpandedValue={['src', 'components']}
          actionsRef={(instance) => {
            actions = instance
          }}
        />
      ))

      const button = getTreeItem(container, 'Button.tsx')
      const src = getTreeItem(container, 'src')
      button.focus()
      flush()
      expect(document.activeElement).toBe(button)
      expect(button.getAttribute('tabindex')).toBe('0')

      // Collapse root ancestor 'src' while 'Button.tsx' is focused
      actions?.collapse('src')
      flush()

      expect(queryTreeItem(container, 'Button.tsx')).toBeUndefined()
      expect(src.getAttribute('tabindex')).toBe('0')
      expect(document.activeElement).toBe(src)
    })

    it('recovers focus and tab stop when the focused item is removed from items', () => {
      const [items, setItems] = createSignal<Array<FileNode>>([
        { id: 'a', name: 'Alpha' },
        { id: 'b', name: 'Beta' },
        { id: 'c', name: 'Gamma' },
      ])

      const { container } = render(() => <Tree.Root aria-label="Dynamic" items={items()} />)

      const beta = getTreeItem(container, 'Beta')
      beta.focus()
      expect(document.activeElement).toBe(beta)

      setItems([
        { id: 'a', name: 'Alpha' },
        { id: 'c', name: 'Gamma' },
      ])
      flush()

      const alpha = getTreeItem(container, 'Alpha')
      expect(alpha.getAttribute('tabindex')).toBe('0')
      expect(document.activeElement).toBe(alpha)
    })

    it('clears data-focused on focusout outside tree while preserving roving tabindex', () => {
      const { container, getByRole } = render(() => (
        <div>
          <Tree.Root aria-label="BlurTest" items={SAMPLE_TREE} />
          <button type="button">Outside</button>
        </div>
      ))

      const pkg = getTreeItem(container, 'package.json')
      const outside = getByRole('button', { name: 'Outside' })

      pkg.focus()
      flush()
      expect(pkg.hasAttribute('data-focused')).toBe(true)
      expect(pkg.getAttribute('tabindex')).toBe('0')

      fireEvent.focusOut(pkg, { relatedTarget: outside })
      outside.focus()
      flush()

      expect(pkg.hasAttribute('data-focused')).toBe(false)
      expect(pkg.getAttribute('tabindex')).toBe('0')
    })

    it('initializes roving tab stop on the first visible selected item', () => {
      const { container } = render(() => (
        <Tree.Root aria-label="InitialTabStop" items={SAMPLE_TREE} defaultValue="readme" />
      ))

      expect(getTreeItem(container, 'src').getAttribute('tabindex')).toBe('-1')
      expect(getTreeItem(container, 'README.md').getAttribute('tabindex')).toBe('0')
    })
  })

  describe('selection modes and range selection', () => {
    it('supports selectionMode="none" where Enter toggles branch and aria-selected is omitted', () => {
      const onAction = vi.fn<(item: TreeItemInstance<FileNode>) => void>()
      const { container } = render(() => (
        <Tree.Root
          aria-label="NoSelect"
          items={SAMPLE_TREE}
          selectionMode="none"
          onAction={onAction}
        />
      ))

      const src = getTreeItem(container, 'src')
      expect(src.getAttribute('aria-selected')).toBeNull()

      src.focus()
      fireEvent.keyDown(src, { key: 'Enter' })
      expect(src.getAttribute('aria-expanded')).toBe('true')
      expect(onAction).toHaveBeenCalledTimes(1)

      // Space is a no-op when selectionMode="none" and not checkable
      fireEvent.keyDown(src, { key: ' ' })
      expect(src.getAttribute('aria-selected')).toBeNull()
    })

    it('supports Ctrl+Click deselect in single mode', () => {
      const onValueChange =
        vi.fn<(value: string | null, details: TreeRootChangeEventDetails) => void>()

      const { container } = render(() => (
        <Tree.Root
          aria-label="Single"
          items={SAMPLE_TREE}
          defaultValue="package"
          onValueChange={onValueChange}
        />
      ))

      const pkg = getTreeItem(container, 'package.json')
      expect(pkg.getAttribute('aria-selected')).toBe('true')

      fireEvent.click(pkg, { ctrlKey: true })
      expect(pkg.getAttribute('aria-selected')).toBe('false')
      expect(onValueChange).toHaveBeenLastCalledWith(
        null,
        expect.objectContaining({ reason: 'pointer' }),
      )
    })

    it('supports multiple selection with Ctrl+Click, Shift+Click, Shift+Arrows, Shift+Home/End, Space, and Ctrl+A', () => {
      const onValueChange =
        vi.fn<(value: Array<string>, details: TreeRootChangeEventDetails) => void>()

      const { container, getByRole } = render(() => (
        <Tree.Root
          aria-label="Multi"
          items={SAMPLE_TREE}
          selectionMode="multiple"
          defaultValue={['src']}
          onValueChange={onValueChange}
        />
      ))

      expect(getByRole('tree').getAttribute('aria-multiselectable')).toBe('true')

      const src = getTreeItem(container, 'src')
      const pkg = getTreeItem(container, 'package.json')
      const readme = getTreeItem(container, 'README.md')

      expect(src.getAttribute('aria-selected')).toBe('true')

      // Ctrl+Click toggles without opening branch
      fireEvent.click(readme, { ctrlKey: true })
      expect(onValueChange).toHaveBeenLastCalledWith(['src', 'readme'], expect.anything())
      expect(src.getAttribute('aria-selected')).toBe('true')
      expect(readme.getAttribute('aria-selected')).toBe('true')
      expect(pkg.getAttribute('aria-selected')).toBe('false')

      // Plain click selects only src (and toggles open); click again to close
      fireEvent.click(pkg)
      expect(pkg.getAttribute('aria-selected')).toBe('true')
      expect(src.getAttribute('aria-selected')).toBe('false')
      expect(readme.getAttribute('aria-selected')).toBe('false')

      // Shift+Click from pkg to readme selects both
      fireEvent.click(readme, { shiftKey: true })
      expect(pkg.getAttribute('aria-selected')).toBe('true')
      expect(readme.getAttribute('aria-selected')).toBe('true')
      expect(src.getAttribute('aria-selected')).toBe('false')

      // Shift+Home reverses range from anchor (pkg) to first visible item (src)
      readme.focus()
      fireEvent.keyDown(readme, { key: 'Home', shiftKey: true })
      expect(document.activeElement).toBe(src)
      expect(src.getAttribute('aria-selected')).toBe('true')
      expect(pkg.getAttribute('aria-selected')).toBe('true')
      expect(readme.getAttribute('aria-selected')).toBe('false')

      // Space toggles current item selection in multiple mode
      fireEvent.keyDown(src, { key: ' ' })
      expect(src.getAttribute('aria-selected')).toBe('false')

      // Shift+ArrowDown extends selection from anchor
      fireEvent.click(src, { ctrlKey: true })
      src.focus()
      fireEvent.keyDown(src, { key: 'ArrowDown', shiftKey: true })
      expect(document.activeElement).toBe(pkg)
      expect(pkg.getAttribute('aria-selected')).toBe('true')

      // Ctrl+A selects all enabled loaded items
      fireEvent.keyDown(pkg, { key: 'a', ctrlKey: true })
      expect(src.getAttribute('aria-selected')).toBe('true')
      expect(pkg.getAttribute('aria-selected')).toBe('true')
      expect(readme.getAttribute('aria-selected')).toBe('true')
    })
  })

  describe('checkboxes and cascading', () => {
    it('supports cascading checkboxes with indeterminate parent state and skips disabled children', () => {
      const treeWithDisabledChild: Array<FileNode> = [
        {
          id: 'src',
          name: 'src',
          children: [
            {
              id: 'components',
              name: 'components',
              children: [
                { id: 'button', name: 'Button.tsx' },
                { id: 'tree', name: 'Tree.tsx' },
                { id: 'locked', name: 'Locked.tsx', disabled: true },
              ],
            },
            { id: 'index', name: 'index.ts' },
          ],
        },
      ]
      const onCheckedValueChange =
        vi.fn<(value: Array<string>, details: TreeRootChangeEventDetails) => void>()

      const { container } = render(() => (
        <Tree.Root
          aria-label="Checkable"
          items={treeWithDisabledChild}
          defaultExpandedValue={['src', 'components']}
          checkable
          onCheckedValueChange={onCheckedValueChange}
        />
      ))

      const src = getTreeItem(container, 'src')
      const components = getTreeItem(container, 'components')
      const button = getTreeItem(container, 'Button.tsx')
      const tree = getTreeItem(container, 'Tree.tsx')
      const locked = getTreeItem(container, 'Locked.tsx')

      // Check Button.tsx -> components & src become indeterminate
      button.focus()
      fireEvent.keyDown(button, { key: ' ' })
      expect(button.getAttribute('aria-checked')).toBe('true')
      expect(components.getAttribute('aria-checked')).toBe('mixed')
      expect(components.hasAttribute('data-indeterminate')).toBe(true)
      expect(src.getAttribute('aria-checked')).toBe('mixed')

      // Check Tree.tsx -> components becomes fully checked (ignoring disabled Locked.tsx)
      tree.focus()
      fireEvent.keyDown(tree, { key: ' ' })
      expect(components.getAttribute('aria-checked')).toBe('true')
      expect(components.hasAttribute('data-checked')).toBe(true)
      expect(locked.getAttribute('aria-checked')).toBe('false')
      expect(src.getAttribute('aria-checked')).toBe('mixed')

      // Click checkbox on src -> checks entire enabled subtree without toggling open state
      const srcCheckbox = src.querySelector<HTMLButtonElement>('[data-tree-checkbox]')!
      fireEvent.click(srcCheckbox)
      expect(src.getAttribute('aria-checked')).toBe('true')
      expect(src.getAttribute('aria-expanded')).toBe('true')
      expect(getTreeItem(container, 'index.ts').getAttribute('aria-checked')).toBe('true')
      expect(locked.getAttribute('aria-checked')).toBe('false')

      // Click checkbox on src again -> unchecks entire enabled subtree
      fireEvent.click(srcCheckbox)
      expect(src.getAttribute('aria-checked')).toBe('false')
      expect(button.getAttribute('aria-checked')).toBe('false')
      expect(getTreeItem(container, 'index.ts').getAttribute('aria-checked')).toBe('false')
    })

    it('supports checkCascade={false} for independent node checking', () => {
      const { container } = render(() => (
        <Tree.Root
          aria-label="Independent"
          items={SAMPLE_TREE}
          defaultExpandedValue={['src']}
          checkable
          checkCascade={false}
        />
      ))

      const src = getTreeItem(container, 'src')
      const index = getTreeItem(container, 'index.ts')

      fireEvent.click(src.querySelector<HTMLButtonElement>('[data-tree-checkbox]')!)
      expect(src.getAttribute('aria-checked')).toBe('true')
      expect(index.getAttribute('aria-checked')).toBe('false')

      fireEvent.click(index.querySelector<HTMLButtonElement>('[data-tree-checkbox]')!)
      expect(index.getAttribute('aria-checked')).toBe('true')
      expect(src.getAttribute('aria-checked')).toBe('true')
    })
  })

  describe('lazy loading', () => {
    it('supports async loadChildren, deduplicates in-flight loads, and exposes loading state', async () => {
      let resolveLoad!: (nodes: Array<FileNode>) => void
      const loadChildren = vi.fn<(item: FileNode) => Promise<ReadonlyArray<FileNode>>>(
        () =>
          new Promise<Array<FileNode>>((resolve) => {
            resolveLoad = resolve
          }),
      )
      const onLoadChildrenSuccess = vi.fn<() => void>()
      let actions: TreeRootActions<FileNode> | undefined

      const lazyItems: Array<FileNode> = [
        { id: 'lazy-dir', name: 'lazy-dir' },
        { id: 'static-file', name: 'static.ts', isLeaf: true },
      ]

      const { container } = render(() => (
        <Tree.Root
          aria-label="Lazy"
          items={lazyItems}
          isItemLeaf={(node) => node.isLeaf === true}
          loadChildren={loadChildren}
          onLoadChildrenSuccess={onLoadChildrenSuccess}
          actionsRef={(instance) => {
            actions = instance
          }}
        />
      ))

      const dir = getTreeItem(container, 'lazy-dir')
      expect(dir.getAttribute('aria-expanded')).toBe('false')

      // Trigger load twice while in-flight -> deduplicated
      fireEvent.click(dir)
      fireEvent.click(dir)
      expect(loadChildren).toHaveBeenCalledTimes(1)
      expect(dir.getAttribute('aria-busy')).toBe('true')
      expect(dir.hasAttribute('data-loading')).toBe(true)
      expect(actions?.isLoading('lazy-dir')).toBe(true)

      resolveLoad([{ id: 'loaded-1', name: 'lazy-file.ts', isLeaf: true }])
      await flushMicrotasks()

      expect(onLoadChildrenSuccess).toHaveBeenCalledTimes(1)
      expect(dir.getAttribute('aria-busy')).toBeNull()
      expect(dir.hasAttribute('data-loading')).toBe(false)
      expect(dir.getAttribute('aria-expanded')).toBe('true')
      expect(getTreeItem(container, 'lazy-file.ts')).toBeDefined()
    })

    it('handles loadChildren errors cleanly and allows retry', async () => {
      let attempt = 0
      const onLoadChildrenError = vi.fn<() => void>()
      const loadChildren = vi.fn<(item: FileNode) => Promise<ReadonlyArray<FileNode>>>(async () => {
        attempt += 1
        if (attempt === 1) {
          throw new Error('Network failed')
        }
        return [{ id: 'recovered', name: 'recovered.ts', isLeaf: true }]
      })

      const { container } = render(() => (
        <Tree.Root
          aria-label="LazyError"
          items={[{ id: 'dir', name: 'dir' }]}
          isItemLeaf={(node) => node.isLeaf === true}
          loadChildren={loadChildren}
          onLoadChildrenError={onLoadChildrenError}
        />
      ))

      const dir = getTreeItem(container, 'dir')
      fireEvent.click(dir)
      await flushMicrotasks()

      expect(onLoadChildrenError).toHaveBeenCalledTimes(1)
      expect(dir.hasAttribute('data-loading')).toBe(false)
      expect(dir.getAttribute('aria-expanded')).toBe('false')

      // Retry succeeds
      fireEvent.click(dir)
      await flushMicrotasks()
      expect(loadChildren).toHaveBeenCalledTimes(2)
      expect(dir.getAttribute('aria-expanded')).toBe('true')
      expect(getTreeItem(container, 'recovered.ts')).toBeDefined()
    })

    it('turns a lazy branch into a leaf when loadChildren resolves to an empty array', async () => {
      const { container } = render(() => (
        <Tree.Root
          aria-label="LazyEmpty"
          items={[{ id: 'empty-dir', name: 'empty-dir' }] as Array<FileNode>}
          isItemLeaf={(node) => node.isLeaf === true}
          loadChildren={async () => []}
        />
      ))

      const dir = getTreeItem(container, 'empty-dir')
      expect(dir.getAttribute('aria-expanded')).toBe('false')

      fireEvent.click(dir)
      await flushMicrotasks()

      expect(dir.hasAttribute('data-leaf')).toBe(true)
      expect(dir.getAttribute('aria-expanded')).toBeNull()
    })
  })

  describe('controlled state, cancelable events, and imperative actions', () => {
    it('supports children render function, ItemRow, explicit Group, ItemAction isolation, actionsRef, and cancelable events', () => {
      const actionClick = vi.fn<() => void>()
      let treeActions: TreeRootActions<FileNode> | undefined
      const [expanded, setExpanded] = createSignal<Array<string>>([])
      const [selected, setSelected] = createSignal<string | null>(null)

      const { container, getByText } = render(() => (
        <Tree.Root
          aria-label="Custom"
          items={SAMPLE_TREE}
          expandedValue={expanded()}
          onExpandedValueChange={(value, details) => {
            if (value.includes('components')) {
              details.cancel()
              return
            }
            setExpanded(value)
          }}
          value={selected()}
          onValueChange={(value, details) => {
            if (value === 'readme') {
              details.cancel()
              return
            }
            setSelected(value)
          }}
          actionsRef={(actions) => {
            treeActions = actions
          }}
        >
          {function renderItem(item) {
            return (
              <Tree.Item
                item={item}
                class={(state) => (state.selected ? 'item-selected' : 'item-idle')}
              >
                <Tree.ItemRow class="row-content">
                  <Tree.ItemTrigger>{item.open ? '-' : '+'}</Tree.ItemTrigger>
                  <Tree.ItemLabel />
                  <Tree.ItemAction>
                    <button type="button" onClick={actionClick}>
                      Action {item.label}
                    </button>
                  </Tree.ItemAction>
                </Tree.ItemRow>
                <Tree.Group class="custom-group">{renderItem}</Tree.Group>
              </Tree.Item>
            )
          }}
        </Tree.Root>
      ))

      const src = getTreeItem(container, 'src')
      // Clicking inside Tree.ItemAction does not select or expand the item
      fireEvent.click(getByText('Action src'))
      expect(actionClick).toHaveBeenCalledTimes(1)
      expect(src.getAttribute('aria-expanded')).toBe('false')
      expect(src.getAttribute('aria-selected')).toBe('false')

      // Imperative expand via actionsRef renders only the explicit Tree.Group (no duplicate group)
      treeActions?.expand('src')
      flush()
      expect(src.getAttribute('aria-expanded')).toBe('true')
      const groups = src.querySelectorAll(':scope > [role="group"]')
      expect(groups.length).toBe(1)
      expect(groups[0]?.classList.contains('custom-group')).toBe(true)

      // Canceled expansion for 'components'
      treeActions?.expand('components')
      flush()
      expect(getTreeItem(container, 'components').getAttribute('aria-expanded')).toBe('false')

      // Canceled selection for 'readme'
      fireEvent.click(getTreeItem(container, 'README.md'))
      expect(getTreeItem(container, 'README.md').getAttribute('aria-selected')).toBe('false')
    })

    it('supports imperative expandAll, collapseAll, expandTo, focus, select, clearSelection, check, and getters', async () => {
      let actions: TreeRootActions<FileNode> | undefined
      const { container } = render(() => (
        <Tree.Root
          aria-label="Imperative"
          items={SAMPLE_TREE}
          selectionMode="multiple"
          checkable
          actionsRef={(instance) => {
            actions = instance
          }}
        />
      ))

      actions?.expandAll()
      flush()
      expect(actions?.getExpandedValue()).toEqual(expect.arrayContaining(['src', 'components']))
      expect(actions?.getFlattenedItems().map((item) => item.value)).toEqual([
        'src',
        'components',
        'button',
        'tree',
        'index',
        'package',
        'readme',
      ])

      actions?.collapseAll()
      flush()
      expect(actions?.getExpandedValue()).toEqual([])

      // focus() on deeply nested item expands ancestors and moves DOM focus
      actions?.focus('button')
      await flushMicrotasks()
      expect(actions?.getExpandedValue()).toEqual(expect.arrayContaining(['src', 'components']))
      expect(document.activeElement).toBe(getTreeItem(container, 'Button.tsx'))
      expect(actions?.getFocusedValue()).toBe('button')

      actions?.select('button')
      actions?.select('readme')
      flush()
      expect(actions?.getValue()).toEqual(['button', 'readme'])
      actions?.deselect('button')
      flush()
      expect(actions?.getValue()).toEqual(['readme'])
      actions?.clearSelection()
      flush()
      expect(actions?.getValue()).toEqual([])

      actions?.check('components')
      flush()
      expect(actions?.getCheckedValue()).toEqual(['components', 'button', 'tree'])
      actions?.uncheck('button')
      flush()
      expect(actions?.getItem('components')?.checkedState).toBe('indeterminate')
    })
  })

  describe('disabled, keepMounted, hiddenUntilFound, and pointer isolation', () => {
    it('skips disabled items and supports root disabled prop', () => {
      const itemsWithDisabled: Array<FileNode> = [
        { id: 'a', name: 'Alpha' },
        { id: 'b', name: 'Beta', disabled: true },
        { id: 'c', name: 'Gamma' },
      ]

      const { container } = render(() => (
        <Tree.Root aria-label="Disabled" items={itemsWithDisabled} />
      ))

      const alpha = getTreeItem(container, 'Alpha')
      const beta = getTreeItem(container, 'Beta')
      const gamma = getTreeItem(container, 'Gamma')

      expect(beta.getAttribute('aria-disabled')).toBe('true')
      expect(beta.getAttribute('tabindex')).toBeNull()

      fireEvent.click(beta)
      expect(beta.getAttribute('aria-selected')).toBe('false')

      alpha.focus()
      fireEvent.keyDown(alpha, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(gamma)

      const { container: rootDisabledContainer, getByRole } = render(() => (
        <Tree.Root aria-label="RootDisabled" items={SAMPLE_TREE} disabled />
      ))
      const disabledTree = getByRole('tree', { name: 'RootDisabled' })
      expect(disabledTree.hasAttribute('data-disabled')).toBe(true)
      expect(disabledTree.getAttribute('aria-disabled')).toBe('true')
      const disabledSrc = getTreeItem(rootDisabledContainer, 'src')
      fireEvent.click(disabledSrc)
      expect(disabledSrc.getAttribute('aria-expanded')).toBe('false')
      expect(disabledSrc.getAttribute('aria-selected')).toBe('false')
    })

    it('exposes transition status data attributes and --tree-group-height on open/close', async () => {
      const rafCallbacks: Array<FrameRequestCallback> = []
      const rafSpy = vi
        .spyOn(globalThis, 'requestAnimationFrame')
        .mockImplementation((cb: FrameRequestCallback) => {
          rafCallbacks.push(cb)
          return rafCallbacks.length
        })
      const cancelRafSpy = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {})

      try {
        const { container } = render(() => <Tree.Root aria-label="Animated" items={SAMPLE_TREE} />)

        const src = getTreeItem(container, 'src')
        fireEvent.click(src)
        flush()

        const group = src.querySelector<HTMLElement>(':scope > [role="group"]')!
        expect(group).toBeDefined()
        expect(group.hasAttribute('data-starting-style')).toBe(true)
        expect(group.style.getPropertyValue('--tree-group-height')).toBe('0px')

        // Flush opening animation frame -> transitions to idle, then settles to auto
        while (rafCallbacks.length > 0) {
          const cb = rafCallbacks.shift()!
          cb(performance.now())
          flush()
        }
        expect(group.hasAttribute('data-starting-style')).toBe(false)
        expect(group.style.getPropertyValue('--tree-group-height')).toBe('auto')

        // Mock Web Animations API to verify data-ending-style keeps group mounted until finished
        let resolveFinish!: () => void
        const finished = new Promise<void>((resolve) => {
          resolveFinish = resolve
        })
        Object.defineProperty(group, 'scrollHeight', { value: 56, configurable: true })
        group.getAnimations = () =>
          [
            {
              finished,
              effect: { getComputedTiming: () => ({ duration: 150 }) },
            },
          ] as unknown as Array<Animation>

        // Re-register element via new mount to exercise exit animation path
        const renderExitItem = (item: Tree.Root.ItemInstance<FileNode>) => (
          <Tree.Item item={item}>
            <Tree.ItemRow>
              <Tree.ItemLabel />
            </Tree.ItemRow>
            <Tree.Group
              ref={(el) => {
                Object.defineProperty(el, 'scrollHeight', { value: 84, configurable: true })
                el.getAnimations = () =>
                  [
                    {
                      finished,
                      effect: { getComputedTiming: () => ({ duration: 150 }) },
                    },
                  ] as unknown as Array<Animation>
              }}
            >
              {renderExitItem}
            </Tree.Group>
          </Tree.Item>
        )
        const { container: exitContainer } = render(() => (
          <Tree.Root aria-label="ExitAnim" items={SAMPLE_TREE} defaultExpandedValue={['src']}>
            {renderExitItem}
          </Tree.Root>
        ))

        const exitSrc = getTreeItem(exitContainer, 'src')
        const exitGroup = exitSrc.querySelector<HTMLElement>(':scope > [role="group"]')!
        expect(exitGroup.style.getPropertyValue('--tree-group-height')).toBe('auto')

        fireEvent.click(exitSrc)
        flush()
        expect(exitGroup.hasAttribute('data-ending-style')).toBe(true)
        expect(exitGroup.style.getPropertyValue('--tree-group-height')).toBe('84px')
        expect(exitSrc.querySelector(':scope > [role="group"]')).toBe(exitGroup)

        while (rafCallbacks.length > 0) {
          const cb = rafCallbacks.shift()!
          cb(performance.now())
          flush()
        }
        // Still mounted while animation promise is pending
        expect(exitSrc.querySelector(':scope > [role="group"]')).toBe(exitGroup)

        resolveFinish()
        await flushMicrotasks()
        expect(exitSrc.querySelector(':scope > [role="group"]')).toBeNull()
      } finally {
        rafSpy.mockRestore()
        cancelRafSpy.mockRestore()
      }
    })

    it('separates pure visual ItemIndicator from interactive ItemTrigger when expandOnClick={false}', () => {
      const renderItem = (item: Tree.Root.ItemInstance<FileNode>) => (
        <Tree.Item item={item}>
          <Tree.ItemRow class="tree-row">
            <Tree.ItemTrigger class="trigger-btn">
              <Tree.ItemIndicator class="trigger-icon" />
            </Tree.ItemTrigger>
            <Tree.ItemIndicator class="standalone-icon" />
            <Tree.ItemLabel />
          </Tree.ItemRow>
          <Tree.Group>{renderItem}</Tree.Group>
        </Tree.Item>
      )

      const { container } = render(() => (
        <Tree.Root aria-label="Files" items={SAMPLE_TREE} expandOnClick={false}>
          {renderItem}
        </Tree.Root>
      ))

      const src = getTreeItem(container, 'src')
      const standaloneIcon = src.querySelector<HTMLElement>('.standalone-icon')!
      const triggerBtn = src.querySelector<HTMLElement>('.trigger-btn')!
      const triggerIcon = src.querySelector<HTMLElement>('.trigger-icon')!

      expect(standaloneIcon.hasAttribute('data-closed')).toBe(true)
      expect(standaloneIcon.hasAttribute('data-open')).toBe(false)
      expect(triggerIcon.hasAttribute('data-closed')).toBe(true)

      // Clicking standalone ItemIndicator bubbles to row (selects, does NOT expand when expandOnClick=false)
      fireEvent.click(standaloneIcon)
      flush()
      expect(src.getAttribute('aria-selected')).toBe('true')
      expect(src.getAttribute('aria-expanded')).toBe('false')
      expect(standaloneIcon.hasAttribute('data-open')).toBe(false)

      // Clicking ItemTrigger toggles open state and updates both indicators
      fireEvent.click(triggerBtn)
      flush()
      expect(src.getAttribute('aria-expanded')).toBe('true')
      expect(standaloneIcon.hasAttribute('data-open')).toBe(true)
      expect(triggerIcon.hasAttribute('data-open')).toBe(true)
      expect(getTreeItem(container, 'components')).toBeDefined()
    })

    it('supports keepMounted on closed groups', () => {
      const { container } = render(() => (
        <Tree.Root aria-label="KeepMounted" items={SAMPLE_TREE} keepMounted />
      ))

      const src = getTreeItem(container, 'src')
      const group = src.querySelector<HTMLElement>(':scope > [role="group"]')!
      expect(group).toBeDefined()
      expect(group.hidden).toBe(true)
      expect(getTreeItem(container, 'index.ts')).toBeDefined()

      fireEvent.click(src)
      expect(group.hidden).toBe(false)
    })

    it('supports hiddenUntilFound on closed groups and opens on beforematch', () => {
      const { container } = render(() => (
        <Tree.Root aria-label="Searchable" items={SAMPLE_TREE} hiddenUntilFound />
      ))

      const src = getTreeItem(container, 'src')
      const group = src.querySelector<HTMLElement>(':scope > [role="group"]')!
      expect(group).toBeDefined()
      expect(group.getAttribute('hidden')).toBe('until-found')

      group.dispatchEvent(new Event('beforematch', { bubbles: true }))
      flush()
      expect(src.getAttribute('aria-expanded')).toBe('true')
      expect(group.getAttribute('hidden')).toBeNull()
    })

    it('prevents text selection on rapid/shift mousedown and isolates ItemRow state from expanded children', () => {
      const { container } = render(() => (
        <Tree.Root aria-label="Files" items={SAMPLE_TREE}>
          {function renderItem(item) {
            return (
              <Tree.Item item={item}>
                <Tree.ItemRow class="tree-row">
                  <Tree.ItemTrigger />
                  <Tree.ItemLabel />
                </Tree.ItemRow>
                <Tree.Group>{renderItem}</Tree.Group>
              </Tree.Item>
            )
          }}
        </Tree.Root>
      ))

      const src = getTreeItem(container, 'src')
      const doubleClickDown = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        detail: 2,
      })
      src.dispatchEvent(doubleClickDown)
      expect(doubleClickDown.defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(src)

      const shiftDown = new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        shiftKey: true,
        detail: 1,
      })
      src.dispatchEvent(shiftDown)
      expect(shiftDown.defaultPrevented).toBe(true)

      // Clicking opens src while setting data-selected/data-focused only on src's ItemRow
      fireEvent.click(src)
      const srcRow = src.querySelector<HTMLElement>(':scope > .tree-row')!
      expect(srcRow.hasAttribute('data-open')).toBe(true)
      expect(srcRow.hasAttribute('data-selected')).toBe(true)
      expect(srcRow.hasAttribute('data-focused')).toBe(true)

      const componentsRow = getTreeItem(container, 'components').querySelector<HTMLElement>(
        ':scope > .tree-row',
      )!
      const indexRow = getTreeItem(container, 'index.ts').querySelector<HTMLElement>(
        ':scope > .tree-row',
      )!
      expect(componentsRow.hasAttribute('data-selected')).toBe(false)
      expect(componentsRow.hasAttribute('data-focused')).toBe(false)
      expect(indexRow.hasAttribute('data-selected')).toBe(false)
      expect(indexRow.hasAttribute('data-focused')).toBe(false)
    })

    it('preserves original click events from ItemTrigger and classifies pointer, keyboard, and imperative toggles', () => {
      const calls: Array<{ reason: string; event: Event }> = []
      let srcItem: TreeItemInstance<FileNode> | undefined

      const { container } = render(() => (
        <Tree.Root
          aria-label="Files"
          items={SAMPLE_TREE}
          onExpandedValueChange={(_keys, details) => {
            calls.push({ reason: details.reason, event: details.event })
          }}
        >
          {function renderItem(item) {
            if (item.value === 'src') {
              srcItem = item
            }
            return (
              <Tree.Item item={item}>
                <Tree.ItemRow>
                  <Tree.ItemTrigger render={(props) => <button type="button" {...props} />} />
                  <Tree.ItemLabel />
                </Tree.ItemRow>
                <Tree.Group>{renderItem}</Tree.Group>
              </Tree.Item>
            )
          }}
        </Tree.Root>
      ))

      const src = getTreeItem(container, 'src')
      const trigger = src.querySelector<HTMLButtonElement>('[data-tree-trigger]')!

      // 1. Mouse click on ItemTrigger -> pointer + original MouseEvent
      const mouseClick = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })
      trigger.dispatchEvent(mouseClick)
      flush()
      expect(calls[0]?.reason).toBe('pointer')
      expect(calls[0]?.event).toBe(mouseClick)

      // 2. Keyboard-triggered click on button ItemTrigger (detail === 0, pointerType === '') -> keyboard + original click event
      const keyboardClick = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })
      Object.defineProperty(keyboardClick, 'pointerType', { value: '' })
      trigger.dispatchEvent(keyboardClick)
      flush()
      expect(calls[1]?.reason).toBe('keyboard')
      expect(calls[1]?.event).toBe(keyboardClick)

      // 3. ArrowRight expansion on treeitem -> keyboard + KeyboardEvent
      const arrowKey = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
      })
      src.dispatchEvent(arrowKey)
      flush()
      expect(calls[2]?.reason).toBe('keyboard')
      expect(calls[2]?.event).toBe(arrowKey)

      // 4. Direct item.toggle() API call -> imperative-action + synthetic event
      srcItem!.toggle()
      flush()
      expect(calls[3]?.reason).toBe('imperative-action')
      expect(calls[3]?.event.type).toBe('base-ui')
    })
  })
})
