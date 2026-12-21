import assert from 'node:assert/strict'

import { test } from 'vitest'

import { analyzeDemoPresentation, compareDemoPresentation } from './demo-presentation.mjs'

const analyze = (code) => analyzeDemoPresentation('demo.tsx', code)
const compare = (base, local) => compareDemoPresentation(analyze(base), analyze(local))

test('matches Solid control flow, a namespace alias and whitespace-only class differences', () => {
  const base = `import { ListboxPreview as LB } from '@base-ui/react/listbox';
    export default function Example() {return <LB.Root>{items.map(x => <LB.Item className="a   b" />)}</LB.Root>}`
  const local = `import { Listbox } from 'brace-ui/listbox';
    import { For as Each } from 'solid-js';
    export default function Example() {return <Listbox.Root><Each each={items}>{x => <Listbox.Item class="a b" />}</Each></Listbox.Root>}`
  assert.deepEqual(compare(base, local), [])
})

test('catches wrapper and sibling order changes even if the component/prop sets match', () => {
  const base = 'export default function Example() {return <div><i/><b/></div>}'
  assert.ok(
    compare(
      base,
      'export default function Example() {return <section><div><i/><b/></div></section>}',
    ).some(({ kind }) => kind === 'structure'),
  )
  assert.ok(
    compare(base, 'export default function Example() {return <div><b/><i/></div>}').some(
      ({ kind }) => kind === 'structure',
    ),
  )
})

test('catches token changes and classes moved between identical sibling tags', () => {
  const base =
    'export default function Example() {return <div><i className="a b"/><i className="c"/></div>}'
  const local =
    'export default function Example() {return <div><i class="c"/><i class="b a"/></div>}'
  assert.equal(compare(base, local).filter(({ kind }) => kind === 'class').length, 2)
})

test('checks class names on render-prop targets and local helper JSX', () => {
  const base = `export default function Example() {return <Trigger render={<button className="a"/>}><Icon/></Trigger>}
    function Icon(){return <svg className="b"/>}`
  const local = `export default function Example() {return <Trigger render={p => <button {...p} class="x"/>}><Icon/></Trigger>}
    function Icon(){return <svg class="y"/>}`
  assert.equal(compare(base, local).filter(({ kind }) => kind === 'class').length, 2)
})

test('reports name changes, unresolved dynamic classes, and unreadable demos', () => {
  const base = 'export default function Example() {return <div className="a"/>}'
  assert.deepEqual(
    compare(base, 'export default function Renamed() {return <div class={picked()}/>}').map(
      (d) => d.kind,
    ),
    ['name', 'dynamic-class'],
  )
  assert.equal(compare(base, 'let x = <').at(0)?.kind, 'analysis')
})
