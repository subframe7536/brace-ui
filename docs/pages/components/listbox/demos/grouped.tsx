import { Listbox } from 'brace-ui/listbox'
import { For } from 'solid-js'

interface Member {
  id: string
  fullName: string
}

interface Team {
  name: string
  members: Array<Member>
}

const TEAMS: Array<Team> = [
  {
    name: 'Engineering',
    members: [
      { id: 'user-1', fullName: 'Alex Morgan' },
      { id: 'user-2', fullName: 'Sam Taylor' },
      { id: 'user-3', fullName: 'Jamie Wilson' },
    ],
  },
  {
    name: 'Design',
    members: [
      { id: 'user-4', fullName: 'Robin Chen' },
      { id: 'user-5', fullName: 'Casey Brown' },
      { id: 'user-6', fullName: 'Charlie Davis' },
    ],
  },
]

export default function ExampleListboxGrouped() {
  return (
    <Listbox.Root defaultValue="user-2">
      <div class="w-64 border border-neutral-950 bg-white text-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white has-[[role=listbox]:focus-visible]:outline-2 has-[[role=listbox]:focus-visible]:-outline-offset-1 has-[[role=listbox]:focus-visible]:outline-neutral-950 dark:has-[[role=listbox]:focus-visible]:outline-white">
        <div class="border-b border-neutral-200 px-3.5 py-3 dark:border-neutral-800">
          <Listbox.Label class="cursor-default text-sm font-bold">Assign to</Listbox.Label>
        </div>
        <Listbox.List class="max-h-80 overflow-y-auto outline-hidden">
          <For each={TEAMS}>
            {(team) => (
              <Listbox.Group class="pb-2 last:pb-0">
                <Listbox.GroupLabel class="flex h-8 items-center border-b border-neutral-200 px-3.5 text-xs leading-4 font-bold tracking-wider uppercase select-none dark:border-neutral-800">
                  {team.name}
                </Listbox.GroupLabel>
                <For each={team.members}>
                  {(member) => (
                    <Listbox.Item
                      value={member.id}
                      class="grid cursor-default grid-cols-[1rem_1fr] items-center gap-3 px-3.5 py-1.5 text-sm outline-0 select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white hover:bg-neutral-100 dark:hover:bg-neutral-800 data-disabled:text-neutral-500 dark:data-disabled:text-neutral-400"
                    >
                      <Listbox.ItemIndicator class="col-start-1">
                        <CheckIcon />
                      </Listbox.ItemIndicator>
                      <span class="col-start-2">{member.fullName}</span>
                    </Listbox.Item>
                  )}
                </For>
              </Listbox.Group>
            )}
          </For>
        </Listbox.List>
      </div>
    </Listbox.Root>
  )
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      style={{ display: 'block' }}
    >
      <path d="m2.5 8.5 4 4 7-9" />
    </svg>
  )
}
