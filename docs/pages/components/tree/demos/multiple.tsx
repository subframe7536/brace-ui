import type { JSX } from '@solidjs/web'
import { Tree } from 'brace-ui/tree'
import { createSignal } from 'solid-js'

interface TeamNode {
  id: string
  name: string
  children?: Array<TeamNode>
}

const TEAMS: Array<TeamNode> = [
  {
    id: 'engineering',
    name: 'Engineering',
    children: [
      { id: 'frontend', name: 'Frontend' },
      { id: 'backend', name: 'Backend' },
      { id: 'infra', name: 'Infrastructure' },
    ],
  },
  {
    id: 'design',
    name: 'Design',
    children: [
      { id: 'brand', name: 'Brand' },
      { id: 'product', name: 'Product' },
    ],
  },
]

export function TreeMultipleDemo() {
  const [selected, setSelected] = createSignal<Array<string>>(['frontend', 'product'])

  const renderItem = (item: Tree.Root.ItemInstance<TeamNode>) => (
    <Tree.Item item={item} class="outline-none">
      <Tree.ItemRow class="flex h-7 w-full cursor-pointer items-center px-2 hover:bg-neutral-100 data-[selected]:bg-neutral-200 [:focus-visible>&]:outline-2 [:focus-visible>&]:-outline-offset-2 [:focus-visible>&]:outline-neutral-950 dark:hover:bg-neutral-800 dark:data-[selected]:bg-neutral-700 dark:[:focus-visible>&]:outline-white">
        <Tree.IndentGuide class="inline-flex w-4 shrink-0 self-stretch items-stretch justify-center before:w-px before:bg-neutral-200 before:content-[''] dark:before:bg-neutral-800" />
        <Tree.ItemTrigger class="inline-flex size-4 shrink-0 items-center justify-center text-neutral-500 data-[leaf]:invisible">
          <Tree.ItemIndicator class="group inline-flex items-center justify-center">
            <ChevronRightIcon class="size-3.5 transition-transform duration-100 group-data-[open]:rotate-90" />
          </Tree.ItemIndicator>
        </Tree.ItemTrigger>
        <Tree.ItemLabel class="ml-1.5 truncate" />
      </Tree.ItemRow>
      <Tree.Group class="h-(--tree-group-height) overflow-hidden transition-[height] duration-150 ease-[ease-out] data-[ending-style]:h-0 data-[starting-style]:h-0">
        {renderItem}
      </Tree.Group>
    </Tree.Item>
  )

  return (
    <div class="flex w-full max-w-xs flex-col gap-3">
      <Tree.Root
        aria-label="Teams"
        items={TEAMS}
        selectionMode="multiple"
        expandOnClick={false}
        defaultExpandedValue={['engineering', 'design']}
        value={selected()}
        onValueChange={setSelected}
        class="w-full text-sm text-neutral-900 select-none dark:text-neutral-100"
      >
        {renderItem}
      </Tree.Root>

      <div class="flex flex-col gap-0.5 text-xs text-neutral-500 dark:text-neutral-400">
        <div>
          Selected ({selected().length}): {selected().join(', ') || 'none'}
        </div>
        <div>Use Cmd/Ctrl+Click, Shift+Click, or Cmd/Ctrl+A.</div>
      </div>
    </div>
  )
}

function ChevronRightIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
      class={['block', props.class]}
    >
      <path d="m6 4 4 4-4 4" />
    </svg>
  )
}
