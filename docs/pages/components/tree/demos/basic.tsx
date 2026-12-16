import type { JSX } from '@solidjs/web'
import { Tree } from 'brace-ui/tree'
import { Match, Switch } from 'solid-js'

interface FileNode {
  id: string
  name: string
  children?: Array<FileNode>
}

const FILES: Array<FileNode> = [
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

export function TreeBasicDemo() {
  const renderItem = (item: Tree.Root.ItemInstance<FileNode>) => (
    <Tree.Item item={item} class="outline-none">
      <Tree.ItemRow class="flex h-7 w-full cursor-pointer items-center px-2 hover:bg-neutral-100 data-[selected]:bg-neutral-200 [:focus-visible>&]:outline-2 [:focus-visible>&]:-outline-offset-2 [:focus-visible>&]:outline-neutral-950 dark:hover:bg-neutral-800 dark:data-[selected]:bg-neutral-700 dark:[:focus-visible>&]:outline-white">
        <Tree.IndentGuide class="inline-flex w-4 shrink-0 self-stretch items-stretch justify-center before:w-px before:bg-neutral-200 before:content-[''] dark:before:bg-neutral-800" />
        <Tree.ItemIndicator class="group inline-flex size-4 shrink-0 items-center justify-center text-neutral-500 data-[leaf]:invisible">
          <ChevronRightIcon class="size-3.5 transition-transform duration-100 group-data-[open]:rotate-90" />
        </Tree.ItemIndicator>
        <Switch fallback={<FileIcon class="ml-1.5 size-4 shrink-0 text-neutral-500" />}>
          <Match when={!item.leaf && item.open}>
            <FolderOpenIcon class="ml-1.5 size-4 shrink-0 text-neutral-500" />
          </Match>
          <Match when={!item.leaf}>
            <FolderIcon class="ml-1.5 size-4 shrink-0 text-neutral-500" />
          </Match>
        </Switch>
        <Tree.ItemLabel class="ml-1.5 truncate" />
      </Tree.ItemRow>
      <Tree.Group class="h-(--tree-group-height) overflow-hidden transition-[height] duration-150 ease-[ease-out] data-[ending-style]:h-0 data-[starting-style]:h-0">
        {renderItem}
      </Tree.Group>
    </Tree.Item>
  )

  return (
    <Tree.Root
      aria-label="Project files"
      items={FILES}
      defaultExpandedValue={['src', 'components']}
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

function FolderIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
      class={['block', props.class]}
    >
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  )
}

function FolderOpenIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
      class={['block', props.class]}
    >
      <path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" />
    </svg>
  )
}

function FileIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
      class={['block', props.class]}
    >
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </svg>
  )
}
