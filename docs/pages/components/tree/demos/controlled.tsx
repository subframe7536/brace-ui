import type { JSX } from '@solidjs/web'
import { Tree } from 'brace-ui/tree'
import type { TreeRootActions } from 'brace-ui/tree'
import { createSignal } from 'solid-js'

interface DocNode {
  id: string
  name: string
  children?: Array<DocNode>
}

const DOCS: Array<DocNode> = [
  {
    id: 'guides',
    name: 'Guides',
    children: [
      { id: 'getting-started', name: 'Getting Started' },
      { id: 'styling', name: 'Styling' },
    ],
  },
  {
    id: 'components',
    name: 'Components',
    children: [
      { id: 'accordion', name: 'Accordion' },
      { id: 'tree', name: 'Tree' },
    ],
  },
]

export function TreeControlledDemo() {
  const [expandedValue, setExpandedValue] = createSignal<Array<string>>(['guides'])
  const [value, setValue] = createSignal<string | null>('getting-started')
  let actions: TreeRootActions<DocNode> | undefined

  const renderItem = (item: Tree.Root.ItemInstance<DocNode>) => (
    <Tree.Item item={item} class="outline-none">
      <Tree.ItemRow class="flex h-7 w-full cursor-pointer items-center px-2 hover:bg-neutral-100 data-[selected]:bg-neutral-200 [:focus-visible>&]:outline-2 [:focus-visible>&]:-outline-offset-2 [:focus-visible>&]:outline-neutral-950 dark:hover:bg-neutral-800 dark:data-[selected]:bg-neutral-700 dark:[:focus-visible>&]:outline-white">
        <Tree.IndentGuide class="inline-flex w-4 shrink-0 self-stretch items-stretch justify-center before:w-px before:bg-neutral-200 before:content-[''] dark:before:bg-neutral-800" />
        <Tree.ItemIndicator class="group inline-flex size-4 shrink-0 items-center justify-center text-neutral-500 data-[leaf]:invisible">
          <ChevronRightIcon class="size-3.5 transition-transform duration-100 group-data-[open]:rotate-90" />
        </Tree.ItemIndicator>
        <Tree.ItemLabel class="ml-1.5 truncate" />
      </Tree.ItemRow>
      <Tree.Group class="h-(--tree-group-height) overflow-hidden transition-[height] duration-150 ease-[ease-out] data-[ending-style]:h-0 data-[starting-style]:h-0">
        {renderItem}
      </Tree.Group>
    </Tree.Item>
  )

  return (
    <div class="flex w-full max-w-xs flex-col gap-3">
      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => actions?.expandAll()}
          class="rounded border border-neutral-300 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
        >
          Expand all
        </button>
        <button
          type="button"
          onClick={() => actions?.collapseAll()}
          class="rounded border border-neutral-300 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
        >
          Collapse all
        </button>
        <button
          type="button"
          onClick={() => setValue(null)}
          class="rounded border border-neutral-300 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
        >
          Clear selection
        </button>
      </div>

      <Tree.Root
        aria-label="Documentation"
        items={DOCS}
        expandedValue={expandedValue()}
        onExpandedValueChange={setExpandedValue}
        value={value()}
        onValueChange={setValue}
        actionsRef={(instance) => {
          actions = instance
        }}
        class="w-full text-sm text-neutral-900 select-none dark:text-neutral-100"
      >
        {renderItem}
      </Tree.Root>

      <div class="flex flex-col gap-0.5 text-xs text-neutral-500 dark:text-neutral-400">
        <div>Selected: {value() ?? 'none'}</div>
        <div>Expanded: {expandedValue().length > 0 ? expandedValue().join(', ') : 'none'}</div>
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
