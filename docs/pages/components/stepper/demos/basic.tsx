import { Stepper } from 'brace-ui/stepper'
import { For, Show } from 'solid-js'

const STEPS = [
  {
    value: 'account',
    title: 'Account',
    description: 'Set up login details',
    content: 'Choose your username and email address to create your workspace account.',
  },
  {
    value: 'workspace',
    title: 'Workspace',
    description: 'Name your team',
    content: 'Pick a workspace name and default region for your projects.',
  },
  {
    value: 'review',
    title: 'Review',
    description: 'Confirm and launch',
    content: 'Everything looks ready. Review your settings and finish onboarding.',
  },
] as const

export function StepperBasicDemo() {
  return (
    <Stepper.Root defaultValue="account" class="w-full max-w-lg space-y-5">
      <div class="h-1 w-full bg-neutral-200 dark:bg-neutral-800">
        <div class="h-full w-full origin-left scale-x-(--stepper-progress) bg-neutral-950 transition-transform duration-200 dark:bg-white" />
      </div>

      <Stepper.List class="flex items-start">
        <For each={STEPS}>
          {(step, idx) => (
            <Stepper.Item value={step.value} class="flex flex-1 items-center last:flex-none">
              <Stepper.Trigger class="group flex flex-col items-center gap-1.5 text-center focus-visible:outline-none data-[disabled]:cursor-not-allowed">
                <Stepper.Indicator
                  class="inline-flex size-8 items-center justify-center border border-neutral-400 bg-white text-xs font-medium text-neutral-600 transition-colors group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-neutral-950 data-[active]:border-neutral-950 data-[active]:bg-neutral-950 data-[active]:text-white data-[completed]:border-neutral-950 data-[completed]:bg-neutral-950 data-[completed]:text-white dark:border-neutral-600 dark:bg-neutral-950 dark:text-neutral-400 dark:group-focus-visible:outline-white dark:data-[active]:border-white dark:data-[active]:bg-white dark:data-[active]:text-neutral-950 dark:data-[completed]:border-white dark:data-[completed]:bg-white dark:data-[completed]:text-neutral-950"
                  render={(props, state) => (
                    <span {...props}>
                      <Show when={state.completed} fallback={idx() + 1}>
                        <CheckIcon />
                      </Show>
                    </span>
                  )}
                />
                <div class="flex flex-col">
                  <Stepper.Title class="text-xs font-medium text-neutral-950 dark:text-white">
                    {step.title}
                  </Stepper.Title>
                  <Stepper.Description class="hidden text-[11px] text-neutral-500 sm:block dark:text-neutral-400">
                    {step.description}
                  </Stepper.Description>
                </div>
              </Stepper.Trigger>
              <Show when={idx() < STEPS.length - 1}>
                <Stepper.Separator class="mx-2 mb-5 h-px flex-1 bg-neutral-300 transition-colors data-[completed]:bg-neutral-950 dark:bg-neutral-700 dark:data-[completed]:bg-white" />
              </Show>
            </Stepper.Item>
          )}
        </For>
      </Stepper.List>

      <div class="border border-neutral-300 bg-neutral-50 p-4 text-sm text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
        <For each={STEPS}>
          {(step) => (
            <Stepper.Content value={step.value}>
              <p class="m-0">{step.content}</p>
            </Stepper.Content>
          )}
        </For>
      </div>
    </Stepper.Root>
  )
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="square"
      stroke-linejoin="miter"
      aria-hidden="true"
      class="block shrink-0"
    >
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
    </svg>
  )
}
