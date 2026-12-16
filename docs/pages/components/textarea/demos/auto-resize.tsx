import { Field } from 'brace-ui/field'
import { Textarea } from 'brace-ui/textarea'

export function TextareaAutoResizeDemo() {
  return (
    <Field.Root name="notes" class="flex w-full max-w-72 flex-col items-start gap-1">
      <Field.Label class="text-sm font-bold text-neutral-950 dark:text-white">Notes</Field.Label>
      <Textarea
        autoResize
        rows={2}
        placeholder="Add delivery notes… type multiple lines to grow"
        class="min-h-16 max-h-40 w-full resize-none overflow-y-auto border border-neutral-950 dark:border-white bg-white dark:bg-neutral-950 px-2.5 py-2 text-sm any-pointer-coarse:text-base font-normal text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-2 focus:-outline-offset-1 focus:outline-neutral-950 dark:focus:outline-white"
      />
      <Field.Description class="text-sm text-neutral-600 dark:text-neutral-400">
        Grows with your text up to max-height, then scrolls.
      </Field.Description>
    </Field.Root>
  )
}
