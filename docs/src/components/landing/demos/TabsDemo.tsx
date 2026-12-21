import type { JSX } from '@solidjs/web'
import { Checkbox } from 'brace-ui/checkbox'
import { Input } from 'brace-ui/input'
import { Tabs } from 'brace-ui/tabs'

import { primaryButton, hairlineInput } from './styles'

export default function TabsDemo(): JSX.Element {
  return (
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

        <Tabs.Panel value="register" class="mt-4 flex flex-1 flex-col gap-3 [&[hidden]]:hidden">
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
  )
}
