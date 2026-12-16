import type { JSX } from '@solidjs/web'
import { Tree } from 'brace-ui/tree'
import { createSignal } from 'solid-js'

interface SettingNode {
  id: string
  name: string
  disabled?: boolean
  children?: Array<SettingNode>
}

const SETTINGS: Array<SettingNode> = [
  {
    id: 'workspace',
    name: 'Workspace',
    children: [
      { id: 'general', name: 'General' },
      { id: 'billing', name: 'Billing (Admin only)', disabled: true },
      { id: 'members', name: 'Members' },
    ],
  },
  {
    id: 'security',
    name: 'Security (Locked)',
    disabled: true,
    children: [{ id: 'sso', name: 'SSO' }],
  },
  { id: 'notifications', name: 'Notifications' },
]

export function TreeDisabledDemo() {
  const [disabled, setDisabled] = createSignal(false)

  const renderItem = (item: Tree.Root.ItemInstance<SettingNode>) => (
    <Tree.Item item={item} class="outline-none">
      <Tree.ItemRow class="group/row flex h-7 w-full cursor-pointer items-center px-2 hover:bg-neutral-100 data-[disabled]:cursor-not-allowed data-[disabled]:hover:bg-transparent data-[selected]:bg-neutral-200 [:focus-visible>&]:outline-2 [:focus-visible>&]:-outline-offset-2 [:focus-visible>&]:outline-neutral-950 dark:hover:bg-neutral-800 dark:data-[disabled]:hover:bg-transparent dark:data-[selected]:bg-neutral-700 dark:[:focus-visible>&]:outline-white">
        <Tree.IndentGuide class="inline-flex w-4 shrink-0 self-stretch items-stretch justify-center before:w-px before:bg-neutral-200 before:content-[''] dark:before:bg-neutral-800" />
        <Tree.ItemIndicator class="group inline-flex size-4 shrink-0 items-center justify-center text-neutral-500 data-[disabled]:opacity-40 data-[leaf]:invisible">
          <ChevronRightIcon class="size-3.5 transition-transform duration-100 group-data-[open]:rotate-90" />
        </Tree.ItemIndicator>
        <Tree.ItemLabel class="ml-1.5 truncate group-data-[disabled]/row:opacity-40" />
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
          onClick={() => setDisabled((prev) => !prev)}
          class="rounded border border-neutral-300 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
        >
          {disabled() ? 'Enable tree' : 'Disable entire tree'}
        </button>
      </div>

      <Tree.Root
        aria-label="Settings"
        items={SETTINGS}
        defaultExpandedValue={['workspace']}
        disabled={disabled()}
        class="w-full text-sm text-neutral-900 select-none dark:text-neutral-100"
      >
        {renderItem}
      </Tree.Root>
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
