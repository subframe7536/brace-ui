import { Stepper } from 'brace-ui/stepper'
import type { StepperValue } from 'brace-ui/stepper'
import { Show, createSignal } from 'solid-js'

export function StepperVerticalValidationDemo() {
  const [step, setStep] = createSignal<StepperValue>(0)
  const [email, setEmail] = createSignal('')
  const [error, setError] = createSignal<string | null>(null)

  return (
    <Stepper.Root
      orientation="vertical"
      linear
      value={step()}
      onValueChange={(nextValue) => {
        setError(null)
        setStep(nextValue)
      }}
      validateStep={(currentValue) => {
        if (currentValue === 0) {
          return email().includes('@')
        }
        return true
      }}
      onStepInvalid={() => {
        setError('Enter a valid email address before continuing.')
      }}
      class="w-full max-w-md space-y-4"
    >
      <Stepper.List class="flex flex-col">
        <Stepper.Item value={0} class="flex flex-col">
          <Stepper.Trigger class="group flex items-start gap-3 text-left focus-visible:outline-none">
            <Stepper.Indicator
              class="inline-flex size-7 shrink-0 items-center justify-center border border-neutral-400 bg-white text-xs font-medium text-neutral-700 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-neutral-950 data-[active]:border-neutral-950 data-[active]:bg-neutral-950 data-[active]:text-white data-[completed]:border-neutral-950 data-[completed]:bg-neutral-950 data-[completed]:text-white data-[invalid]:border-red-600 data-[invalid]:bg-red-600 data-[invalid]:text-white dark:border-neutral-600 dark:bg-neutral-950 dark:text-neutral-300 dark:group-focus-visible:outline-white dark:data-[active]:border-white dark:data-[active]:bg-white dark:data-[active]:text-neutral-950 dark:data-[completed]:border-white dark:data-[completed]:bg-white dark:data-[completed]:text-neutral-950 dark:data-[invalid]:border-red-500 dark:data-[invalid]:bg-red-500 dark:data-[invalid]:text-white"
              render={(props, state) => (
                <span {...props}>
                  <Show when={state.invalid} fallback={state.completed ? <CheckIcon /> : '1'}>
                    !
                  </Show>
                </span>
              )}
            />
            <div class="flex flex-col">
              <Stepper.Title class="text-sm font-medium text-neutral-950 dark:text-white">
                Contact email
              </Stepper.Title>
              <Stepper.Description class="text-xs text-neutral-500 dark:text-neutral-400">
                Required before advancing to notifications
              </Stepper.Description>
            </div>
          </Stepper.Trigger>
          <div class="ml-3.5 flex gap-4 py-2">
            <Stepper.Separator class="w-px shrink-0 bg-neutral-300 data-[completed]:bg-neutral-950 dark:bg-neutral-700 dark:data-[completed]:bg-white" />
            <Stepper.Content value={0} class="flex-1 space-y-2 pb-2 pl-3">
              <input
                type="email"
                value={email()}
                onInput={(e) => {
                  setEmail(e.currentTarget.value)
                  if (error()) {
                    setError(null)
                  }
                }}
                placeholder="you@example.com"
                class="h-8 w-full border border-neutral-400 bg-white px-2.5 text-xs text-neutral-950 focus-visible:outline-2 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:focus-visible:outline-white"
              />
              <Show when={error()}>
                {(message) => <p class="m-0 text-xs text-red-600 dark:text-red-400">{message()}</p>}
              </Show>
            </Stepper.Content>
          </div>
        </Stepper.Item>

        <Stepper.Item value={1} class="flex flex-col">
          <Stepper.Trigger class="group flex items-start gap-3 text-left focus-visible:outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50">
            <Stepper.Indicator class="inline-flex size-7 shrink-0 items-center justify-center border border-neutral-400 bg-white text-xs font-medium text-neutral-700 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-neutral-950 data-[active]:border-neutral-950 data-[active]:bg-neutral-950 data-[active]:text-white data-[completed]:border-neutral-950 data-[completed]:bg-neutral-950 data-[completed]:text-white dark:border-neutral-600 dark:bg-neutral-950 dark:text-neutral-300 dark:group-focus-visible:outline-white dark:data-[active]:border-white dark:data-[active]:bg-white dark:data-[active]:text-neutral-950 dark:data-[completed]:border-white dark:data-[completed]:bg-white dark:data-[completed]:text-neutral-950">
              <Show when={Number(step()) > 1} fallback={'2'}>
                <CheckIcon />
              </Show>
            </Stepper.Indicator>
            <div class="flex flex-col">
              <Stepper.Title class="text-sm font-medium text-neutral-950 dark:text-white">
                Notifications
              </Stepper.Title>
              <Stepper.Description class="text-xs text-neutral-500 dark:text-neutral-400">
                Choose how you receive updates
              </Stepper.Description>
            </div>
          </Stepper.Trigger>
          <div class="ml-3.5 flex gap-4 py-2">
            <Stepper.Separator class="w-px shrink-0 bg-neutral-300 data-[completed]:bg-neutral-950 dark:bg-neutral-700 dark:data-[completed]:bg-white" />
            <Stepper.Content
              value={1}
              class="flex-1 pb-2 pl-3 text-xs text-neutral-600 dark:text-neutral-300"
            >
              Updates will be sent to{' '}
              <span class="font-medium text-neutral-950 dark:text-white">{email()}</span>.
            </Stepper.Content>
          </div>
        </Stepper.Item>

        <Stepper.Item value={2} class="flex flex-col">
          <Stepper.Trigger class="group flex items-start gap-3 text-left focus-visible:outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50">
            <Stepper.Indicator class="inline-flex size-7 shrink-0 items-center justify-center border border-neutral-400 bg-white text-xs font-medium text-neutral-700 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-neutral-950 data-[active]:border-neutral-950 data-[active]:bg-neutral-950 data-[active]:text-white data-[completed]:border-neutral-950 data-[completed]:bg-neutral-950 data-[completed]:text-white dark:border-neutral-600 dark:bg-neutral-950 dark:text-neutral-300 dark:group-focus-visible:outline-white dark:data-[active]:border-white dark:data-[active]:bg-white dark:data-[active]:text-neutral-950">
              3
            </Stepper.Indicator>
            <div class="flex flex-col">
              <Stepper.Title class="text-sm font-medium text-neutral-950 dark:text-white">
                Complete
              </Stepper.Title>
              <Stepper.Description class="text-xs text-neutral-500 dark:text-neutral-400">
                All steps verified
              </Stepper.Description>
            </div>
          </Stepper.Trigger>
          <Stepper.Content
            value={2}
            class="pt-2 pl-10 text-xs text-neutral-600 dark:text-neutral-300"
          >
            Setup complete for{' '}
            <span class="font-medium text-neutral-950 dark:text-white">{email()}</span>.
          </Stepper.Content>
        </Stepper.Item>
      </Stepper.List>

      <div class="flex items-center gap-2 pt-1">
        <Stepper.Previous class="inline-flex h-8 items-center justify-center border border-neutral-950 bg-white px-3 text-xs font-medium text-neutral-950 hover:not-data-[disabled]:bg-neutral-100 data-[disabled]:cursor-not-allowed data-[disabled]:border-neutral-400 data-[disabled]:text-neutral-400 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800 dark:data-[disabled]:border-neutral-600 dark:data-[disabled]:text-neutral-600">
          Back
        </Stepper.Previous>
        <Stepper.Next class="inline-flex h-8 items-center justify-center border border-neutral-950 bg-neutral-950 px-3 text-xs font-medium text-white hover:not-data-[disabled]:bg-neutral-800 data-[disabled]:cursor-not-allowed data-[disabled]:border-neutral-400 data-[disabled]:bg-neutral-400 dark:border-white dark:bg-white dark:text-neutral-950 dark:hover:not-data-[disabled]:bg-neutral-200 dark:data-[disabled]:border-neutral-600 dark:data-[disabled]:bg-neutral-600 dark:data-[disabled]:text-neutral-400">
          Continue
        </Stepper.Next>
      </div>
    </Stepper.Root>
  )
}

function CheckIcon() {
  return (
    <svg
      width="12"
      height="12"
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
