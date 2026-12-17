import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, Show, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Tree } from '../index'
import type { TreeItemInstance } from '../utils/state'

interface FsNode {
  id: string
  label: string
  kind: 'folder' | 'file'
  children?: Array<FsNode>
}

const ITEMS: Array<FsNode> = [
  {
    id: 'src',
    label: 'src',
    kind: 'folder',
    children: [
      { id: 'a.ts', label: 'a.ts', kind: 'file' },
      { id: 'b.ts', label: 'b.ts', kind: 'file' },
    ],
  },
  {
    id: 'tests',
    label: 'tests',
    kind: 'folder',
    children: [{ id: 'c.test.ts', label: 'c.test.ts', kind: 'file' }],
  },
]

function TreeBranch(props: { item: TreeItemInstance<FsNode>; checkable?: boolean }) {
  return (
    <Tree.Item item={props.item}>
      <Tree.ItemRow>
        <Show when={props.checkable}>
          <Tree.ItemCheckbox data-testid={`chk-${props.item.value}`} />
        </Show>
        <span>{props.item.label}</span>
      </Tree.ItemRow>
      <Show when={props.item.hasChildren}>
        <Tree.Group>
          <For each={props.item.children}>
            {(child) => <TreeBranch item={child} checkable={props.checkable} />}
          </For>
        </Tree.Group>
      </Show>
    </Tree.Item>
  )
}

describe('tree isItemSelectable (F3)', () => {
  it('omits aria-selected on non-selectable folders while preserving navigation, expansion, and leaf selection', () => {
    const onValueChange = vi.fn<(...args: Array<any>) => void>()
    render(() => (
      <Tree.Root
        items={ITEMS}
        selectionMode="multiple"
        defaultExpandedValue={['src', 'tests']}
        isItemSelectable={(item) => item.kind === 'file'}
        onValueChange={onValueChange}
      >
        {(item) => <TreeBranch item={item} />}
      </Tree.Root>
    ))
    flush()

    const srcFolder = screen.getByRole('treeitem', { name: 'src' })
    const testsFolder = screen.getByRole('treeitem', { name: 'tests' })
    const fileA = screen.getByRole('treeitem', { name: 'a.ts' })
    const fileC = screen.getByRole('treeitem', { name: 'c.test.ts' })

    expect(srcFolder.getAttribute('aria-selected')).toBeNull()
    expect(testsFolder.getAttribute('aria-selected')).toBeNull()
    expect(fileA.getAttribute('aria-selected')).toBe('false')
    expect(fileC.getAttribute('aria-selected')).toBe('false')

    fireEvent.click(fileA)
    flush()
    expect(fileA.getAttribute('aria-selected')).toBe('true')
    expect(onValueChange).toHaveBeenLastCalledWith(['a.ts'], expect.anything())

    fireEvent.click(testsFolder)
    flush()
    expect(testsFolder.getAttribute('aria-expanded')).toBe('false')
    expect(testsFolder.getAttribute('aria-selected')).toBeNull()
    expect(fileA.getAttribute('aria-selected')).toBe('true')

    testsFolder.focus()
    fireEvent.keyDown(testsFolder, { key: 'ArrowRight' })
    flush()
    expect(testsFolder.getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(screen.getByRole('treeitem', { name: 'c.test.ts' }), { shiftKey: true })
    flush()
    expect(onValueChange).toHaveBeenLastCalledWith(['a.ts', 'b.ts', 'c.test.ts'], expect.anything())
    expect(testsFolder.getAttribute('aria-selected')).toBeNull()

    fireEvent.keyDown(fileA, { key: 'a', ctrlKey: true })
    flush()
    expect(onValueChange).toHaveBeenLastCalledWith(['a.ts', 'b.ts', 'c.test.ts'], expect.anything())
  })

  it('keeps independent checkbox semantics on non-selectable folders and does not rewrite controlled value', () => {
    const onCheckedValueChange = vi.fn<(...args: Array<any>) => void>()
    const onValueChange = vi.fn<(...args: Array<any>) => void>()
    render(() => (
      <Tree.Root
        items={ITEMS}
        selectionMode="single"
        checkable
        defaultExpandedValue={['src']}
        value="src"
        isItemSelectable={(item) => item.kind === 'file'}
        onValueChange={onValueChange}
        onCheckedValueChange={onCheckedValueChange}
      >
        {(item) => <TreeBranch item={item} checkable />}
      </Tree.Root>
    ))
    flush()

    expect(onValueChange).not.toHaveBeenCalled()

    fireEvent.click(screen.getByTestId('chk-src'))
    flush()
    expect(onCheckedValueChange).toHaveBeenCalledWith(
      expect.arrayContaining(['src', 'a.ts', 'b.ts']),
      expect.anything(),
    )
    expect(screen.getByRole('treeitem', { name: 'src' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('treeitem', { name: 'src' }).getAttribute('aria-selected')).toBeNull()
  })
})
