import { Field } from 'brace-ui/field'
import { Textarea } from 'brace-ui/textarea'
import { createSignal } from 'solid-js'

export function TextareaControlledDemo() {
  const [bio, setBio] = createSignal(
    'Product designer in Lisbon. I write about type and interfaces.',
  )

  return (
    <Field.Root name="bio" class="flex w-full max-w-72 flex-col items-start gap-1">
      <Field.Label class="text-sm font-bold text-neutral-950 dark:text-white">Bio</Field.Label>
      <Textarea
        value={bio()}
        onValueChange={setBio}
        maxlength={160}
        rows={3}
        class="w-full border border-neutral-950 dark:border-white bg-white dark:bg-neutral-950 px-2.5 py-2 text-sm any-pointer-coarse:text-base font-normal text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-2 focus:-outline-offset-1 focus:outline-neutral-950 dark:focus:outline-white"
      />
      <Field.Description class="text-sm text-neutral-600 dark:text-neutral-400">
        {bio().length} / 160 characters
      </Field.Description>
    </Field.Root>
  )
}
