import type { JSX } from '@solidjs/web'
import { Popover } from 'brace-ui/popover'
import { Select } from 'brace-ui/select'
import { For } from 'solid-js'

import { hairlineButton } from './styles'

const ROLE_OPTIONS = [
  { label: 'Can edit', value: 'edit' },
  { label: 'Can view', value: 'view' },
  { label: 'Owner', value: 'owner' },
] as const

const MEMBERS = [
  { initials: 'AL', name: 'Alex Lin', email: 'alex@subf.dev', defaultRole: 'owner' },
  { initials: 'MK', name: 'Maya Kim', email: 'maya@subf.dev', defaultRole: 'edit' },
  { initials: 'JR', name: 'Jordan Park', email: 'jordan@subf.dev', defaultRole: 'view' },
] as const

export default function SelectDemo(): JSX.Element {
  return (
    <div class="flex flex-1 flex-col justify-between p-6">
      <div>
        <p class="text-sm leading-5 text-(--gray-t1)">
          Manage who can view or edit this workspace.
        </p>
        <div class="mt-4 border-y border-(--color-border)">
          <For each={MEMBERS}>
            {(member) => (
              <div class="flex items-center justify-between gap-3 border-b border-(--color-border) py-2.5 last:border-b-0">
                <div class="flex min-w-0 items-center gap-2.5">
                  <span class="flex size-7 shrink-0 items-center justify-center border border-(--color-border) font-mono text-xs text-(--color-foreground)">
                    {member.initials}
                  </span>
                  <div class="min-w-0">
                    <div class="truncate text-sm font-medium text-(--color-foreground)">
                      {member.name}
                    </div>
                    <div class="truncate text-xs text-(--gray-t1)">{member.email}</div>
                  </div>
                </div>

                <Select.Root items={ROLE_OPTIONS} defaultValue={member.defaultRole}>
                  <Select.Trigger
                    aria-label={`Role for ${member.name}`}
                    class="flex h-7 min-w-24 shrink-0 items-center justify-between gap-1.5 border border-(--color-border) bg-(--color-content) px-2 text-xs text-(--color-foreground) select-none transition-colors hover:bg-(--gray-s2) focus-visible:(outline-2 -outline-offset-1) focus-visible:outline-(--gray-t2)"
                  >
                    <Select.Value />
                    <Select.Icon class="text-(--gray-t1)">
                      <span class="i-lucide:chevrons-up-down size-3" />
                    </Select.Icon>
                  </Select.Trigger>
                  <Select.Portal>
                    <Select.Positioner sideOffset={4} class="z-40 outline-none">
                      <Select.Popup class="min-w-(--anchor-width) data-[side=none]:min-w-[calc(var(--anchor-width)+1.5rem)] origin-(--transform-origin) border border-(--gray-p1) bg-(--color-popup) p-1 text-(--color-foreground) shadow-(--shadow-4) transition-[scale,opacity] duration-150 ease-out data-[starting-style]:(scale-95 opacity-0) data-[ending-style]:(scale-95 opacity-0) data-[side=none]:data-[starting-style]:(scale-100 opacity-100 transition-none) data-[side=none]:data-[ending-style]:transition-none">
                        <Select.List class="outline-none">
                          <For each={ROLE_OPTIONS}>
                            {(role) => (
                              <Select.Item
                                value={role.value}
                                class="grid cursor-default grid-cols-[0.875rem_1fr] items-center gap-1.5 px-2 py-1 text-xs outline-none select-none data-[highlighted]:bg-(--color-foreground) data-[highlighted]:text-(--color-content)"
                              >
                                <Select.ItemIndicator class="col-start-1 flex items-center justify-center">
                                  <span class="i-lucide:check size-3" />
                                </Select.ItemIndicator>
                                <Select.ItemText class="col-start-2">{role.label}</Select.ItemText>
                              </Select.Item>
                            )}
                          </For>
                        </Select.List>
                      </Select.Popup>
                    </Select.Positioner>
                  </Select.Portal>
                </Select.Root>
              </div>
            )}
          </For>
        </div>
      </div>

      <div class="mt-5 flex items-center justify-between">
        <span class="font-mono text-xs text-(--gray-t1)">brace-ui.subf.dev/doc</span>
        <Popover.Root>
          <Popover.Trigger class={hairlineButton}>
            <span class="i-lucide:link size-3.5 text-(--gray-t1)" />
            <span>Link info</span>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner sideOffset={6} class="z-40 outline-none">
              <Popover.Popup class="w-60 origin-(--transform-origin) border border-(--gray-p1) bg-(--color-popup) p-3.5 text-(--color-foreground) shadow-(--shadow-4) transition-[scale,opacity] duration-150 ease-out data-[starting-style]:(scale-95 opacity-0) data-[ending-style]:(scale-95 opacity-0)">
                <Popover.Title class="text-sm font-semibold">Anyone with the link</Popover.Title>
                <Popover.Description class="mt-1 text-xs leading-5 text-(--gray-t1)">
                  Viewers can inspect components and copy code snippets without signing in.
                </Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </div>
  )
}
