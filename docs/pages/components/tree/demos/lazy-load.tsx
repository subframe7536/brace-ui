import type { JSX } from '@solidjs/web'
import { Tree } from 'brace-ui/tree'
import { Match, Switch } from 'solid-js'

interface RemoteNode {
  id: string
  name: string
  isLeaf?: boolean
}

const ROOT_NODES: Array<RemoteNode> = [
  { id: 'packages', name: 'packages' },
  { id: 'scripts', name: 'scripts' },
  { id: 'package.json', name: 'package.json', isLeaf: true },
]

const REMOTE_CHILDREN: Record<string, Array<RemoteNode>> = {
  packages: [
    { id: 'packages/core', name: 'core' },
    { id: 'packages/utils', name: 'utils' },
  ],
  'packages/core': [
    { id: 'packages/core/index.ts', name: 'index.ts', isLeaf: true },
    { id: 'packages/core/tree.ts', name: 'tree.ts', isLeaf: true },
  ],
  'packages/utils': [{ id: 'packages/utils/format.ts', name: 'format.ts', isLeaf: true }],
  scripts: [
    { id: 'scripts/build.ts', name: 'build.ts', isLeaf: true },
    { id: 'scripts/release.ts', name: 'release.ts', isLeaf: true },
  ],
}

async function fetchChildren(node: RemoteNode): Promise<ReadonlyArray<RemoteNode>> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 600)
  })
  return REMOTE_CHILDREN[node.id] ?? []
}

export function TreeLazyLoadDemo() {
  const renderItem = (item: Tree.Root.ItemInstance<RemoteNode>) => (
    <Tree.Item item={item} class="outline-none">
      <Tree.ItemRow class="flex h-7 w-full cursor-pointer items-center px-2 hover:bg-neutral-100 data-[selected]:bg-neutral-200 [:focus-visible>&]:outline-2 [:focus-visible>&]:-outline-offset-2 [:focus-visible>&]:outline-neutral-950 dark:hover:bg-neutral-800 dark:data-[selected]:bg-neutral-700 dark:[:focus-visible>&]:outline-white">
        <Tree.IndentGuide class="inline-flex w-4 shrink-0 self-stretch items-stretch justify-center before:w-px before:bg-neutral-200 before:content-[''] dark:before:bg-neutral-800" />
        <Tree.ItemIndicator class="group inline-flex size-4 shrink-0 items-center justify-center text-neutral-500 data-[leaf]:invisible">
          <Switch
            fallback={
              <ChevronRightIcon class="size-3.5 transition-transform duration-100 group-data-[open]:rotate-90" />
            }
          >
            <Match when={item.loading}>
              <SpinnerIcon class="size-3.5 animate-spin" />
            </Match>
          </Switch>
        </Tree.ItemIndicator>
        <Tree.ItemLabel class="ml-1.5 truncate" />
      </Tree.ItemRow>
      <Tree.Group class="h-(--tree-group-height) overflow-hidden transition-[height] duration-150 ease-[ease-out] data-[ending-style]:h-0 data-[starting-style]:h-0">
        {renderItem}
      </Tree.Group>
    </Tree.Item>
  )

  return (
    <Tree.Root
      aria-label="Remote repository"
      items={ROOT_NODES}
      isItemLeaf={(node) => node.isLeaf === true}
      loadChildren={fetchChildren}
      class="w-full max-w-xs text-sm text-neutral-900 select-none dark:text-neutral-100"
    >
      {renderItem}
    </Tree.Root>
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

function SpinnerIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      aria-hidden="true"
      {...props}
      class={['block', props.class]}
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}
