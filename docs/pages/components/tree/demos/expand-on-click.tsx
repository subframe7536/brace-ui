import type { JSX } from '@solidjs/web'
import { Tree } from 'brace-ui/tree'
import { createSignal } from 'solid-js'

interface FolderNode {
  id: string
  name: string
  children?: Array<FolderNode>
}

const FOLDERS: Array<FolderNode> = [
  {
    id: 'workspace',
    name: 'Workspace',
    children: [
      {
        id: 'packages',
        name: 'packages',
        children: [
          { id: 'core', name: 'core' },
          { id: 'ui', name: 'ui' },
        ],
      },
      { id: 'docs', name: 'docs' },
    ],
  },
  {
    id: 'scripts',
    name: 'scripts',
    children: [
      { id: 'build', name: 'build.mjs' },
      { id: 'release', name: 'release.mjs' },
    ],
  },
  { id: 'readme', name: 'README.md' },
]

export function TreeExpandOnClickDemo() {
  const [expandOnClick, setExpandOnClick] = createSignal(false)
  const [selected, setSelected] = createSignal<string | null>('workspace')

  const renderItem = (item: Tree.Root.ItemInstance<FolderNode>) => (
    <Tree.Item item={item} class="outline-none">
      <Tree.ItemRow class="flex h-7 w-full cursor-pointer items-center px-2 hover:bg-neutral-100 data-[selected]:bg-neutral-200 [:focus-visible>&]:outline-2 [:focus-visible>&]:-outline-offset-2 [:focus-visible>&]:outline-neutral-950 dark:hover:bg-neutral-800 dark:data-[selected]:bg-neutral-700 dark:[:focus-visible>&]:outline-white">
        <Tree.IndentGuide class="inline-flex w-4 shrink-0 self-stretch items-stretch justify-center before:w-px before:bg-neutral-200 before:content-[''] dark:before:bg-neutral-800" />
        <Tree.ItemTrigger class="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center text-neutral-500 hover:bg-neutral-200/80 hover:text-neutral-900 data-[leaf]:invisible dark:hover:bg-neutral-700/80 dark:hover:text-neutral-100">
          <Tree.ItemIndicator class="group inline-flex items-center justify-center">
            <ChevronRightIcon class="size-3.5 transition-transform duration-100 group-data-[open]:rotate-90" />
          </Tree.ItemIndicator>
        </Tree.ItemTrigger>
        <Tree.ItemLabel class="ml-1 truncate" />
      </Tree.ItemRow>
      <Tree.Group class="h-(--tree-group-height) overflow-hidden transition-[height] duration-150 ease-[ease-out] data-[ending-style]:h-0 data-[starting-style]:h-0">
        {renderItem}
      </Tree.Group>
    </Tree.Item>
  )

  return (
    <div class="flex w-full max-w-xs flex-col gap-3">
      <div>
        <button
          type="button"
          onClick={() => setExpandOnClick((prev) => !prev)}
          class="rounded border border-neutral-300 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
        >
          expandOnClick: {String(expandOnClick())}
        </button>
      </div>

      <Tree.Root
        aria-label="Workspace folders"
        items={FOLDERS}
        expandOnClick={expandOnClick()}
        defaultExpandedValue={['workspace']}
        value={selected()}
        onValueChange={setSelected}
        class="w-full text-sm text-neutral-900 select-none dark:text-neutral-100"
      >
        {renderItem}
      </Tree.Root>

      <div class="text-xs text-neutral-500 dark:text-neutral-400">
        Selected: {selected() ?? 'none'}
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
