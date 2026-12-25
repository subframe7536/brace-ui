import { describe, expect, it } from 'vitest'

import {
  buildRegistry,
  collectCheckedKeys,
  flattenKeys,
  getAncestorKeys,
  getDescendantKeys,
  getSiblingKeys,
  resolveCheckedStates,
  sameKeys,
} from './registry'

interface NodeData {
  id?: string | number
  value?: string | number
  label?: string
  name?: string
  disabled?: boolean
  isLeaf?: boolean
  children?: Array<NodeData>
  items?: Array<NodeData>
}

const SAMPLE_NODES: Array<NodeData> = [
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

describe('tree registry utilities', () => {
  it('supports string items, numeric ids, value/label fallbacks, and index-path fallback', () => {
    const stringReg = buildRegistry(['Alpha', 'Beta'], {}, {})
    expect(stringReg.rootKeys).toEqual(['Alpha', 'Beta'])
    expect(stringReg.nodes.get('Alpha')?.label).toBe('Alpha')

    const mixed: Array<NodeData> = [
      { id: 10, label: 'Ten' },
      { value: 'val-2', name: 'Second' },
      { name: 'FallbackPath' },
    ]
    const mixedReg = buildRegistry(mixed, {}, {})
    expect(mixedReg.rootKeys).toEqual(['10', 'val-2', '2'])
    expect(mixedReg.nodes.get('10')?.label).toBe('Ten')
    expect(mixedReg.nodes.get('val-2')?.label).toBe('Second')
    expect(mixedReg.nodes.get('2')?.label).toBe('FallbackPath')
  })

  it('keeps first occurrence on duplicate keys and respects custom accessors', () => {
    const items: Array<NodeData> = [
      {
        id: 'dup',
        name: 'First',
        items: [{ id: 'child', name: 'Child' }],
      },
      { id: 'dup', name: 'Second' },
    ]
    const reg = buildRegistry(
      items,
      {
        itemToStringValue: (item) => String(item.id),
        itemToStringLabel: (item) => item.name,
        getItemChildren: (item) => item.items,
      },
      {},
    )
    expect(reg.rootKeys).toEqual(['dup'])
    expect(reg.nodes.get('dup')?.label).toBe('First')
    expect(reg.nodes.get('dup')?.childrenKeys).toEqual(['child'])
    expect(reg.nodes.get('child')?.level).toBe(2)
  })

  it('computes ancestors, descendants, siblings, and flattened keys accurately', () => {
    const reg = buildRegistry(SAMPLE_NODES, {}, {})

    expect(getAncestorKeys(reg, 'button')).toEqual(['components', 'src'])
    expect(getAncestorKeys(reg, 'src')).toEqual([])
    expect(getDescendantKeys(reg, 'src')).toEqual(['components', 'button', 'tree', 'index'])
    expect(getSiblingKeys(reg, 'button')).toEqual(['button', 'tree'])
    expect(getSiblingKeys(reg, 'src')).toEqual(['src', 'package', 'readme'])

    expect(flattenKeys(reg, () => false)).toEqual(['src', 'package', 'readme'])
    expect(flattenKeys(reg, (key) => key === 'src')).toEqual([
      'src',
      'components',
      'index',
      'package',
      'readme',
    ])
    expect(flattenKeys(reg, (key) => key === 'src' || key === 'components')).toEqual([
      'src',
      'components',
      'button',
      'tree',
      'index',
      'package',
      'readme',
    ])
    expect(sameKeys(['a', 'b'], ['a', 'b'])).toBe(true)
    expect(sameKeys(['a', 'b'], ['a', 'c'])).toBe(false)
  })

  it('marks unloaded lazy branches as hasChildren and needsLoad unless isItemLeaf returns true', () => {
    const lazyItems: Array<NodeData> = [
      { id: 'dir', name: 'dir' },
      { id: 'file', name: 'file.ts', isLeaf: true },
      { id: 'empty', name: 'empty', children: [] },
    ]
    const reg = buildRegistry(
      lazyItems,
      {
        loadChildren: async () => [],
        isItemLeaf: (item) => item.isLeaf === true,
      },
      {},
    )
    expect(reg.nodes.get('dir')?.hasChildren).toBe(true)
    expect(reg.nodes.get('dir')?.needsLoad).toBe(true)
    expect(reg.nodes.get('file')?.hasChildren).toBe(false)
    expect(reg.nodes.get('file')?.needsLoad).toBe(false)
    expect(reg.nodes.get('empty')?.hasChildren).toBe(false)
    expect(reg.nodes.get('empty')?.needsLoad).toBe(false)
  })

  it('resolves cascading and non-cascading checked states while skipping disabled children', () => {
    const items: Array<NodeData> = [
      {
        id: 'parent',
        name: 'Parent',
        children: [
          { id: 'c1', name: 'Child 1' },
          { id: 'c2', name: 'Child 2', disabled: true },
          { id: 'c3', name: 'Child 3' },
        ],
      },
    ]
    const reg = buildRegistry(items, {}, {})

    // Checking parent cascades to enabled children only; disabled c2 stays unchecked
    const cascaded = resolveCheckedStates(reg, new Set(['parent']), true)
    expect(cascaded.get('parent')).toBe('checked')
    expect(cascaded.get('c1')).toBe('checked')
    expect(cascaded.get('c2')).toBe('unchecked')
    expect(cascaded.get('c3')).toBe('checked')
    expect(collectCheckedKeys(cascaded)).toEqual(['parent', 'c1', 'c3'])

    // Checking only c1 makes parent indeterminate
    const partial = resolveCheckedStates(reg, new Set(['c1']), true)
    expect(partial.get('parent')).toBe('indeterminate')
    expect(partial.get('c1')).toBe('checked')
    expect(partial.get('c3')).toBe('unchecked')

    // Non-cascading keeps parent independent without indeterminate
    const nonCascaded = resolveCheckedStates(reg, new Set(['c1']), false)
    expect(nonCascaded.get('parent')).toBe('unchecked')
    expect(nonCascaded.get('c1')).toBe('checked')
  })

  it('computes posInSet and setSize after skipping duplicate sibling keys', () => {
    const reg = buildRegistry([{ id: 'a' }, { id: 'a' }, { id: 'b' }], {}, {})
    expect(reg.rootKeys).toEqual(['a', 'b'])
    expect(reg.nodes.get('a')?.posInSet).toBe(1)
    expect(reg.nodes.get('a')?.setSize).toBe(2)
    expect(reg.nodes.get('b')?.posInSet).toBe(2)
    expect(reg.nodes.get('b')?.setSize).toBe(2)
  })

  it('does not cascade check state from a disabled parent to enabled children', () => {
    const items: Array<NodeData> = [
      {
        id: 'p',
        disabled: true,
        children: [{ id: 'c1' }, { id: 'c2' }],
      },
    ]
    const reg = buildRegistry(items, {}, {})
    const states = resolveCheckedStates(reg, new Set(['p']), true)
    expect(states.get('c1')).toBe('unchecked')
    expect(states.get('c2')).toBe('unchecked')
    expect(states.get('p')).toBe('unchecked')
  })
})
