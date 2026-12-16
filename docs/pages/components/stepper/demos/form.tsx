import { Button } from 'brace-ui/button'
import { Field } from 'brace-ui/field'
import { Form } from 'brace-ui/form'
import type { FormActions, FormValues } from 'brace-ui/form'
import { Stepper } from 'brace-ui/stepper'
import type { StepperValue } from 'brace-ui/stepper'
import { Show, createSignal } from 'solid-js'

const INPUT_CLASS =
  'h-8 w-full border border-neutral-950 bg-white px-2.5 text-xs font-normal text-neutral-950 placeholder:text-neutral-500 focus:outline-2 focus:-outline-offset-1 focus:outline-neutral-950 data-[invalid]:border-red-600 dark:border-white dark:bg-neutral-950 dark:text-white dark:placeholder:text-neutral-400 dark:focus:outline-white dark:data-[invalid]:border-red-500'

const SECONDARY_BUTTON_CLASS =
  'inline-flex h-8 items-center justify-center border border-neutral-950 bg-white px-3 text-xs font-medium text-neutral-950 select-none hover:not-data-[disabled]:bg-neutral-100 active:not-data-[disabled]:bg-neutral-200 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[disabled]:cursor-not-allowed data-[disabled]:border-neutral-400 data-[disabled]:text-neutral-400 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:not-data-[disabled]:bg-neutral-800 dark:active:not-data-[disabled]:bg-neutral-700 dark:focus-visible:outline-white dark:data-[disabled]:border-neutral-600 dark:data-[disabled]:text-neutral-600'

const PRIMARY_BUTTON_CLASS =
  'inline-flex h-8 items-center justify-center border border-neutral-950 bg-neutral-950 px-3 text-xs font-medium text-white select-none hover:not-data-[disabled]:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 data-[disabled]:cursor-not-allowed data-[disabled]:border-neutral-400 data-[disabled]:bg-neutral-400 dark:border-white dark:bg-white dark:text-neutral-950 dark:hover:not-data-[disabled]:bg-neutral-200 dark:focus-visible:outline-white dark:data-[disabled]:border-neutral-600 dark:data-[disabled]:bg-neutral-600 dark:data-[disabled]:text-neutral-400'

const INDICATOR_CLASS =
  'inline-flex size-7 items-center justify-center border border-neutral-400 bg-white text-xs font-medium text-neutral-600 transition-colors group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-neutral-950 data-[active]:border-neutral-950 data-[active]:bg-neutral-950 data-[active]:text-white data-[completed]:border-neutral-950 data-[completed]:bg-neutral-950 data-[completed]:text-white data-[invalid]:border-red-600 data-[invalid]:bg-red-600 data-[invalid]:text-white dark:border-neutral-600 dark:bg-neutral-950 dark:text-neutral-400 dark:group-focus-visible:outline-white dark:data-[active]:border-white dark:data-[active]:bg-white dark:data-[active]:text-neutral-950 dark:data-[completed]:border-white dark:data-[completed]:bg-white dark:data-[completed]:text-neutral-950 dark:data-[invalid]:border-red-500 dark:data-[invalid]:bg-red-500 dark:data-[invalid]:text-white'

export function StepperFormDemo() {
  let formActions: FormActions | undefined

  const [step, setStep] = createSignal<StepperValue>('account')
  const [email, setEmail] = createSignal('')
  const [username, setUsername] = createSignal('')
  const [bio, setBio] = createSignal('')
  const [statusMessage, setStatusMessage] = createSignal<string | null>(null)
  const [submitted, setSubmitted] = createSignal<FormValues | null>(null)

  const validateStep = (currentValue: StepperValue): boolean => {
    if (currentValue === 'account') {
      formActions?.validate('email')
      formActions?.validate('username')
      return email().includes('@') && username().trim().length >= 3
    }
    if (currentValue === 'profile') {
      return bio().trim().length > 0
    }
    return true
  }

  return (
    <Form
      class="w-full max-w-lg"
      actionsRef={(actions) => {
        formActions = actions
      }}
      onFormSubmit={(formValues) => {
        setSubmitted(formValues)
        setStatusMessage(null)
      }}
    >
      <Stepper.Root
        id="onboarding-stepper"
        linear
        value={step()}
        onValueChange={(nextValue) => {
          setStep(nextValue)
          setSubmitted(null)
        }}
        validateStep={validateStep}
        canSkipStep={(value) => value === 'profile'}
        onStepInvalid={(failedStep) => {
          setStatusMessage(`Please fix the errors in the "${String(failedStep)}" step.`)
        }}
        onStepComplete={(completedStep, _details, skip) => {
          if (skip) {
            setStatusMessage(`Skipped optional "${String(completedStep)}" step.`)
          } else {
            setStatusMessage(null)
          }
        }}
        class="space-y-5"
      >
        <Stepper.List class="flex items-start">
          <Stepper.Item value="account" class="flex flex-1 items-center">
            <Stepper.Trigger class="group flex flex-col items-center gap-1.5 text-center focus-visible:outline-none">
              <Stepper.Indicator
                class={INDICATOR_CLASS}
                render={(props, state) => (
                  <span {...props}>
                    <Show when={state.completed} fallback={state.invalid ? '!' : '1'}>
                      <CheckIcon />
                    </Show>
                  </span>
                )}
              />
              <Stepper.Title class="text-xs font-medium text-neutral-950 dark:text-white">
                Account
              </Stepper.Title>
            </Stepper.Trigger>
            <Stepper.Separator class="mx-2 mb-5 h-px flex-1 bg-neutral-300 data-[completed]:bg-neutral-950 dark:bg-neutral-700 dark:data-[completed]:bg-white" />
          </Stepper.Item>

          <Stepper.Item value="profile" class="flex flex-1 items-center">
            <Stepper.Trigger class="group flex flex-col items-center gap-1.5 text-center focus-visible:outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50">
              <Stepper.Indicator
                class={INDICATOR_CLASS}
                render={(props, state) => (
                  <span {...props}>
                    <Show when={state.completed} fallback="2">
                      <CheckIcon />
                    </Show>
                  </span>
                )}
              />
              <div class="flex flex-col">
                <Stepper.Title class="text-xs font-medium text-neutral-950 dark:text-white">
                  Profile
                </Stepper.Title>
                <Stepper.Description class="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Optional
                </Stepper.Description>
              </div>
            </Stepper.Trigger>
            <Stepper.Separator class="mx-2 mb-5 h-px flex-1 bg-neutral-300 data-[completed]:bg-neutral-950 dark:bg-neutral-700 dark:data-[completed]:bg-white" />
          </Stepper.Item>

          <Stepper.Item value="confirm" class="flex flex-none items-center">
            <Stepper.Trigger class="group flex flex-col items-center gap-1.5 text-center focus-visible:outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50">
              <Stepper.Indicator class={INDICATOR_CLASS}>3</Stepper.Indicator>
              <Stepper.Title class="text-xs font-medium text-neutral-950 dark:text-white">
                Confirm
              </Stepper.Title>
            </Stepper.Trigger>
          </Stepper.Item>
        </Stepper.List>

        <div class="border border-neutral-300 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <Stepper.Content value="account" keepMounted class="space-y-3">
            <Field.Root name="email" class="flex flex-col items-start gap-1">
              <Field.Label class="text-xs font-semibold text-neutral-950 dark:text-white">
                Email
              </Field.Label>
              <Field.Control
                type="email"
                required
                value={email()}
                onValueChange={(value) => {
                  setEmail(value)
                  setStatusMessage(null)
                }}
                placeholder="you@example.com"
                class={INPUT_CLASS}
              />
              <Field.Error match="valueMissing" class="text-xs text-red-700 dark:text-red-400">
                Email is required.
              </Field.Error>
              <Field.Error match="typeMismatch" class="text-xs text-red-700 dark:text-red-400">
                Enter a valid email address.
              </Field.Error>
            </Field.Root>

            <Field.Root
              name="username"
              validate={(val) =>
                String(val ?? '').trim().length >= 3
                  ? null
                  : 'Username must be at least 3 characters.'
              }
              class="flex flex-col items-start gap-1"
            >
              <Field.Label class="text-xs font-semibold text-neutral-950 dark:text-white">
                Username
              </Field.Label>
              <Field.Control
                required
                value={username()}
                onValueChange={(value) => {
                  setUsername(value)
                  setStatusMessage(null)
                }}
                placeholder="subframe"
                class={INPUT_CLASS}
              />
              <Field.Error class="text-xs text-red-700 dark:text-red-400" />
            </Field.Root>
          </Stepper.Content>

          <Stepper.Content value="profile" keepMounted class="space-y-2">
            <Field.Root name="bio" class="flex flex-col items-start gap-1">
              <Field.Label class="text-xs font-semibold text-neutral-950 dark:text-white">
                Bio (optional)
              </Field.Label>
              <Field.Control
                value={bio()}
                onValueChange={(value) => {
                  setBio(value)
                  setStatusMessage(null)
                }}
                placeholder="Tell us about yourself"
                class={INPUT_CLASS}
              />
              <Field.Description class="text-xs text-neutral-500 dark:text-neutral-400">
                Leave empty and click Next to skip this step.
              </Field.Description>
            </Field.Root>
          </Stepper.Content>

          <Stepper.Content value="confirm" keepMounted class="space-y-2 text-xs">
            <p class="m-0 font-medium text-neutral-950 dark:text-white">Review your details</p>
            <dl class="m-0 grid grid-cols-[80px_1fr] gap-y-1 text-neutral-700 dark:text-neutral-300">
              <dt class="text-neutral-500 dark:text-neutral-400">Email</dt>
              <dd class="m-0 font-medium text-neutral-950 dark:text-white">{email() || '-'}</dd>
              <dt class="text-neutral-500 dark:text-neutral-400">Username</dt>
              <dd class="m-0 font-medium text-neutral-950 dark:text-white">{username() || '-'}</dd>
              <dt class="text-neutral-500 dark:text-neutral-400">Bio</dt>
              <dd class="m-0 font-medium text-neutral-950 dark:text-white">
                {bio().trim() || 'Skipped'}
              </dd>
            </dl>
          </Stepper.Content>
        </div>

        <Show when={statusMessage()}>
          {(message) => (
            <p class="m-0 text-xs text-neutral-600 dark:text-neutral-400">{message()}</p>
          )}
        </Show>

        <Show when={submitted()}>
          {(values) => (
            <p class="m-0 border border-neutral-950 bg-white px-3 py-2 text-xs text-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white">
              Submitted account for <span class="font-semibold">{String(values().email)}</span>.
            </p>
          )}
        </Show>

        <div class="flex items-center justify-between gap-2">
          <Stepper.Previous class={SECONDARY_BUTTON_CLASS}>Previous</Stepper.Previous>
          <Show
            when={step() === 'confirm'}
            fallback={
              <Stepper.Next class={PRIMARY_BUTTON_CLASS}>
                {step() === 'profile' && !bio().trim() ? 'Skip' : 'Next'}
              </Stepper.Next>
            }
          >
            <Button type="submit" class={PRIMARY_BUTTON_CLASS}>
              Submit
            </Button>
          </Show>
        </div>
      </Stepper.Root>
    </Form>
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
