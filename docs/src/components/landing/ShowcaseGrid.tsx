import type { JSX } from '@solidjs/web'
import { Accordion } from 'brace-ui/accordion'
import { AlertDialog } from 'brace-ui/alert-dialog'
import { Checkbox } from 'brace-ui/checkbox'
import { Dialog } from 'brace-ui/dialog'
import { Input } from 'brace-ui/input'
import { Popover } from 'brace-ui/popover'
import { Select } from 'brace-ui/select'
import { Slider } from 'brace-ui/slider'
import { Switch } from 'brace-ui/switch'
import { Tabs } from 'brace-ui/tabs'
import { For, createSignal } from 'solid-js'

import { withBase } from '../../base'
import { GridNode } from '../DocsLayout'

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

const NOTIFICATIONS = [
  {
    title: 'Disputes',
    description: 'Alert when a payment is disputed.',
    defaultChecked: true,
  },
  {
    title: 'Mentions',
    description: 'Notify when someone tags you in a thread.',
    defaultChecked: true,
  },
  {
    title: 'Product updates',
    description: 'Monthly release notes and guides.',
    defaultChecked: false,
  },
] as const

const DISCLOSURE_ITEMS = [
  {
    title: 'Works with any CSS setup',
    body: 'Zero stylesheets shipped. Use UnoCSS, Tailwind CSS, CSS Modules, or plain CSS via data-* state attributes.',
  },
  {
    title: 'Keyboard & screen reader ready',
    body: 'Arrow-key navigation, focus containment, and WAI-ARIA roles come built into every primitive.',
  },
  {
    title: 'Import only what you need',
    body: 'Subpath exports like brace-ui/dialog keep your bundle lean with only @floating-ui/dom as a dependency.',
  },
] as const

const hairlineButton =
  'inline-flex h-8 items-center justify-center gap-1.5 border border-(--color-border) bg-(--color-content) px-3 text-sm font-medium text-(--color-foreground) select-none transition-colors hover:bg-(--gray-s2) active:bg-(--gray-c1) focus-visible:(outline-2 -outline-offset-1) focus-visible:outline-(--gray-t2)'

const primaryButton =
  'inline-flex h-8 items-center justify-center gap-1.5 border border-(--color-foreground) bg-(--color-foreground) px-3 text-sm font-medium text-(--color-content) select-none transition-opacity hover:opacity-90 focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)'

const hairlineInput =
  'h-8 w-full border border-(--color-border) bg-(--color-content) px-2.5 text-sm text-(--color-foreground) placeholder:text-(--gray-p1) focus:outline-none focus:border-(--color-foreground)'

function CellHeader(props: { index: string; title: string; href: string }): JSX.Element {
  return (
    <div class="flex items-center justify-between border-b border-(--color-border) px-6 py-3">
      <div class="flex items-center gap-2.5">
        <span class="font-mono text-xs text-(--gray-p1)">{props.index}</span>
        <span class="text-sm font-medium text-(--color-foreground)">{props.title}</span>
      </div>
      <a
        href={withBase(props.href)}
        class="inline-flex items-center gap-1 text-xs text-(--gray-t1) transition-colors hover:(underline underline-offset-4 decoration-1) hover:text-(--color-foreground) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
      >
        <span>Docs</span>
        <span class="i-lucide:arrow-up-right size-3" />
      </a>
    </div>
  )
}

export function ShowcaseGrid(): JSX.Element {
  const [opacity, setOpacity] = createSignal(80)
  const [radius, setRadius] = createSignal(8)
  const [savedNote, setSavedNote] = createSignal(false)

  return (
    <section aria-label="Live component previews">
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) md:border-r">
          <GridNode class="hidden md:block -bottom-1 -right-1" />
          <CellHeader index="01" title="Switches & State" href="/components/switch" />
          <div class="flex flex-1 flex-col justify-between p-6">
            <div>
              <p class="text-sm leading-5 text-(--gray-t1)">
                Choose when you want to hear from us.
              </p>
              <div class="mt-4 border-y border-(--color-border)">
                <For each={NOTIFICATIONS}>
                  {(item) => (
                    <label class="flex cursor-pointer items-center justify-between gap-4 border-b border-(--color-border) py-3 last:border-b-0 select-none">
                      <div>
                        <div class="text-sm font-medium text-(--color-foreground)">
                          {item.title}
                        </div>
                        <div class="text-xs text-(--gray-t1)">{item.description}</div>
                      </div>
                      <Switch.Root
                        defaultChecked={item.defaultChecked}
                        class="flex h-5 w-9 shrink-0 items-center border border-neutral-400 bg-neutral-300 p-0.5 transition-colors duration-150 data-[checked]:(border-neutral-900 bg-neutral-900) dark:border-neutral-600 dark:bg-neutral-600 dark:data-[checked]:(border-white bg-white) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
                      >
                        <Switch.Thumb class="size-3.5 bg-white transition-transform duration-150 data-[checked]:translate-x-4 dark:bg-neutral-950" />
                      </Switch.Root>
                    </label>
                  )}
                </For>
              </div>
            </div>

            <div class="mt-5 flex items-center justify-between gap-3">
              <span class="text-xs text-(--gray-t1)">
                {savedNote() ? 'Preferences saved.' : 'Changes apply immediately.'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSavedNote(true)
                  if (typeof window !== 'undefined') {
                    window.setTimeout(() => setSavedNote(false), 1800)
                  }
                }}
                class={hairlineButton}
              >
                Save
              </button>
            </div>
          </div>
        </div>

        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) lg:border-r">
          <GridNode class="hidden lg:block -bottom-1 -right-1" />
          <CellHeader index="02" title="Tabs & Forms" href="/components/tabs" />
          <div class="flex flex-1 flex-col p-6">
            <Tabs.Root defaultValue="signin" class="flex flex-1 flex-col">
              <Tabs.List class="relative flex border-b border-(--color-border)">
                <Tabs.Tab
                  value="signin"
                  class="relative z-1 px-3 pb-2.5 text-sm font-medium text-(--gray-t1) outline-none select-none transition-colors hover:text-(--color-foreground) data-[active]:text-(--color-foreground) focus-visible:(outline-2 -outline-offset-2) focus-visible:outline-(--gray-t2)"
                >
                  Sign in
                </Tabs.Tab>
                <Tabs.Tab
                  value="register"
                  class="relative z-1 px-3 pb-2.5 text-sm font-medium text-(--gray-t1) outline-none select-none transition-colors hover:text-(--color-foreground) data-[active]:text-(--color-foreground) focus-visible:(outline-2 -outline-offset-2) focus-visible:outline-(--gray-t2)"
                >
                  Create account
                </Tabs.Tab>
                <Tabs.Indicator class="absolute -bottom-px left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) bg-(--color-foreground) transition-[translate,width] duration-150 ease-out" />
              </Tabs.List>

              <Tabs.Panel value="signin" class="mt-4 flex flex-1 flex-col gap-3 [&[hidden]]:hidden">
                <label class="flex flex-col gap-1 text-xs text-(--gray-t1)">
                  <span>Email</span>
                  <Input type="email" placeholder="you@example.com" class={hairlineInput} />
                </label>
                <label class="flex flex-col gap-1 text-xs text-(--gray-t1)">
                  <span>Password</span>
                  <Input type="password" placeholder="••••••••" class={hairlineInput} />
                </label>
                <label class="mt-1 flex cursor-pointer items-center gap-2 text-sm text-(--color-foreground) select-none">
                  <Checkbox.Root
                    defaultChecked
                    class="flex size-4 shrink-0 items-center justify-center border border-(--gray-p1) bg-(--color-content) text-(--color-content) transition-colors data-[checked]:border-(--color-foreground) data-[checked]:bg-(--color-foreground) focus-visible:(outline-2 outline-offset-2) focus-visible:outline-(--gray-t2)"
                  >
                    <Checkbox.Indicator class="flex items-center justify-center data-[unchecked]:hidden">
                      <span class="i-lucide:check size-3" />
                    </Checkbox.Indicator>
                  </Checkbox.Root>
                  <span>Keep me signed in</span>
                </label>
                <div class="mt-auto pt-3">
                  <button type="button" class={`${primaryButton} w-full`}>
                    Continue
                  </button>
                </div>
              </Tabs.Panel>

              <Tabs.Panel
                value="register"
                class="mt-4 flex flex-1 flex-col gap-3 [&[hidden]]:hidden"
              >
                <label class="flex flex-col gap-1 text-xs text-(--gray-t1)">
                  <span>Name</span>
                  <Input placeholder="Your name" class={hairlineInput} />
                </label>
                <label class="flex flex-col gap-1 text-xs text-(--gray-t1)">
                  <span>Work email</span>
                  <Input type="email" placeholder="you@company.com" class={hairlineInput} />
                </label>
                <div class="mt-auto pt-3">
                  <button type="button" class={`${primaryButton} w-full`}>
                    Create account
                  </button>
                </div>
              </Tabs.Panel>
            </Tabs.Root>
          </div>
        </div>

        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) md:border-r lg:border-r-0">
          <GridNode class="hidden md:block lg:hidden -bottom-1 -right-1" />
          <CellHeader index="03" title="Select & Popover" href="/components/select" />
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
                                      <Select.ItemText class="col-start-2">
                                        {role.label}
                                      </Select.ItemText>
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
                      <Popover.Title class="text-sm font-semibold">
                        Anyone with the link
                      </Popover.Title>
                      <Popover.Description class="mt-1 text-xs leading-5 text-(--gray-t1)">
                        Viewers can inspect components and copy code snippets without signing in.
                      </Popover.Description>
                    </Popover.Popup>
                  </Popover.Positioner>
                </Popover.Portal>
              </Popover.Root>
            </div>
          </div>
        </div>

        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) lg:border-b-0 lg:border-r">
          <GridNode class="hidden lg:block -bottom-1 -right-1" />
          <CellHeader index="04" title="Sliders & Signals" href="/components/slider" />
          <div class="flex flex-1 flex-col justify-between p-6">
            <div class="flex flex-col gap-5">
              <div>
                <div class="mb-2 flex items-center justify-between text-xs">
                  <span class="text-(--gray-t1)">Surface opacity</span>
                  <span class="font-mono text-(--color-foreground)">{opacity()}%</span>
                </div>
                <Slider.Root
                  value={opacity()}
                  onValueChange={(next) => {
                    const value = Array.isArray(next) ? (next[0] ?? 80) : next
                    setOpacity(value)
                  }}
                >
                  <Slider.Control class="flex w-full touch-none items-center py-2 select-none">
                    <Slider.Track class="h-1 w-full bg-(--color-border)">
                      <Slider.Indicator class="bg-(--color-foreground)" />
                      <Slider.Thumb
                        aria-label="Surface opacity"
                        class="size-3.5 border border-(--color-foreground) bg-(--color-content) has-[:focus-visible]:(outline-2 outline-offset-2) has-[:focus-visible]:outline-(--gray-t2)"
                      />
                    </Slider.Track>
                  </Slider.Control>
                </Slider.Root>
              </div>

              <div>
                <div class="mb-2 flex items-center justify-between text-xs">
                  <span class="text-(--gray-t1)">Border radius</span>
                  <span class="font-mono text-(--color-foreground)">{radius()}px</span>
                </div>
                <Slider.Root
                  min={0}
                  max={24}
                  step={1}
                  value={radius()}
                  onValueChange={(next) => {
                    const value = Array.isArray(next) ? (next[0] ?? 8) : next
                    setRadius(value)
                  }}
                >
                  <Slider.Control class="flex w-full touch-none items-center py-2 select-none">
                    <Slider.Track class="h-1 w-full bg-(--color-border)">
                      <Slider.Indicator class="bg-(--color-foreground)" />
                      <Slider.Thumb
                        aria-label="Border radius"
                        class="size-3.5 border border-(--color-foreground) bg-(--color-content) has-[:focus-visible]:(outline-2 outline-offset-2) has-[:focus-visible]:outline-(--gray-t2)"
                      />
                    </Slider.Track>
                  </Slider.Control>
                </Slider.Root>
              </div>
            </div>

            <div class="mt-5 border border-(--color-border) p-3">
              <div
                class="border-2 border-(--color-foreground) p-4 text-base font-medium leading-6 text-(--color-foreground)"
                style={{
                  opacity: opacity() / 100,
                  'border-radius': `${radius()}px`,
                }}
              >
                Fine-grained SolidJS 2.0 signal updates only this style attribute.
              </div>
            </div>
          </div>
        </div>

        <div class="relative flex min-w-0 flex-col border-b border-(--color-border) md:border-b-0 md:border-r">
          <GridNode class="hidden md:block -bottom-1 -right-1" />
          <CellHeader index="05" title="Dialogs & Overlays" href="/components/dialog" />
          <div class="flex flex-1 flex-col justify-between p-6">
            <p class="text-sm leading-5 text-(--gray-t1)">
              Focus trapping, Escape dismissal, and CSS enter/exit transitions out of the box.
            </p>

            <div class="my-6 flex flex-col gap-2.5">
              <Dialog.Root>
                <Dialog.Trigger class={`${hairlineButton} w-full justify-between`}>
                  <span>Open modal dialog</span>
                  <span class="font-mono text-xs text-(--gray-p1)">Dialog</span>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Backdrop class="fixed inset-0 z-40 bg-black/35 transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
                  <Dialog.Viewport class="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <Dialog.Popup class="w-full max-w-md border border-(--color-foreground) bg-(--color-popup) p-6 text-(--color-foreground) shadow-(--shadow-4) transition-[scale,opacity] duration-150 ease-out data-[starting-style]:(scale-95 opacity-0) data-[ending-style]:(scale-95 opacity-0)">
                      <Dialog.Title class="text-base font-bold">
                        Keyboard &amp; focus handled
                      </Dialog.Title>
                      <Dialog.Description class="mt-2 text-sm leading-6 text-(--gray-t1)">
                        Tab stays trapped inside this dialog while open, and focus returns to the
                        trigger when closed.
                      </Dialog.Description>
                      <div class="mt-6 flex justify-end gap-2">
                        <Dialog.Close class={hairlineButton}>Close</Dialog.Close>
                      </div>
                    </Dialog.Popup>
                  </Dialog.Viewport>
                </Dialog.Portal>
              </Dialog.Root>

              <AlertDialog.Root>
                <AlertDialog.Trigger class="inline-flex h-8 w-full items-center justify-between gap-1.5 border border-red-300 bg-red-50 px-3 text-sm font-medium text-red-700 select-none transition-colors hover:bg-red-100 active:bg-red-200 dark:(border-red-800 bg-red-950/60 text-red-300 hover:bg-red-950 active:bg-red-900/70) focus-visible:(outline-2 outline-red-600 -outline-offset-1)">
                  <span>Confirm destructive action</span>
                  <span class="font-mono text-xs text-red-600/80 dark:text-red-400/80">
                    AlertDialog
                  </span>
                </AlertDialog.Trigger>
                <AlertDialog.Portal>
                  <AlertDialog.Backdrop class="fixed inset-0 z-40 bg-black/35 transition-opacity duration-150 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
                  <AlertDialog.Popup class="fixed top-1/2 left-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 border border-red-600 bg-red-50 p-6 text-red-950 shadow-(--shadow-4) transition-[scale,opacity] duration-150 ease-out data-[starting-style]:(scale-95 opacity-0) data-[ending-style]:(scale-95 opacity-0) dark:(border-red-500 bg-red-950 text-red-100)">
                    <AlertDialog.Title class="text-base font-bold text-red-700 dark:text-red-300">
                      Discard unsaved changes?
                    </AlertDialog.Title>
                    <AlertDialog.Description class="mt-2 text-sm leading-6 text-red-800/90 dark:text-red-200/85">
                      AlertDialog requires an explicit choice — clicking outside will not dismiss
                      it.
                    </AlertDialog.Description>
                    <div class="mt-6 flex justify-end gap-2">
                      <AlertDialog.Close class="inline-flex h-8 items-center justify-center border border-red-300 bg-transparent px-3 text-sm font-medium text-red-800 select-none transition-colors hover:bg-red-100 dark:(border-red-800 text-red-200 hover:bg-red-900/60) focus-visible:(outline-2 outline-red-600 -outline-offset-1)">
                        Cancel
                      </AlertDialog.Close>
                      <AlertDialog.Close class="inline-flex h-8 items-center justify-center border border-red-600 bg-red-600 px-3 text-sm font-medium text-white select-none transition-colors hover:bg-red-700 dark:(border-red-500 bg-red-600 hover:bg-red-500) focus-visible:(outline-2 outline-red-600 outline-offset-2)">
                        Discard
                      </AlertDialog.Close>
                    </div>
                  </AlertDialog.Popup>
                </AlertDialog.Portal>
              </AlertDialog.Root>
            </div>

            <div class="border-t border-(--color-border) pt-3 text-xs text-(--gray-t1)">
              Press <kbd class="font-mono text-(--color-foreground)">Esc</kbd> to dismiss dialogs
              cleanly.
            </div>
          </div>
        </div>

        <div class="flex min-w-0 flex-col">
          <CellHeader index="06" title="Accordion" href="/components/accordion" />
          <div class="flex flex-1 flex-col p-6">
            <Accordion.Root
              defaultValue={[DISCLOSURE_ITEMS[0].title]}
              class="border-y border-(--color-border)"
            >
              <For each={DISCLOSURE_ITEMS}>
                {(item) => (
                  <Accordion.Item
                    value={item.title}
                    class="border-b border-(--color-border) last:border-b-0"
                  >
                    <Accordion.Header>
                      <Accordion.Trigger class="group flex w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium text-(--color-foreground) select-none transition-colors hover:text-(--gray-t1) focus-visible:(outline-2 -outline-offset-2) focus-visible:outline-(--gray-t2)">
                        <span>{item.title}</span>
                        <span class="i-lucide:plus size-3.5 shrink-0 text-(--gray-t1) transition-transform duration-150 group-data-[panel-open]:rotate-45" />
                      </Accordion.Trigger>
                    </Accordion.Header>
                    <Accordion.Panel class="h-(--accordion-panel-height) overflow-hidden transition-[height] duration-150 ease-out data-[starting-style]:h-0 data-[ending-style]:h-0">
                      <p class="pb-3 text-sm leading-5 text-(--gray-t1)">{item.body}</p>
                    </Accordion.Panel>
                  </Accordion.Item>
                )}
              </For>
            </Accordion.Root>
          </div>
        </div>
      </div>
    </section>
  )
}
