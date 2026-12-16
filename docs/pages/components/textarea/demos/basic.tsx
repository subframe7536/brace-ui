import { Textarea } from 'brace-ui/textarea'

export function TextareaBasicDemo() {
  return (
    <label class="flex w-full max-w-72 flex-col items-start gap-1 text-sm font-bold text-neutral-950 dark:text-white">
      Message
      <Textarea
        rows={3}
        placeholder="Type your message here…"
        class="w-full border border-neutral-950 dark:border-white bg-white dark:bg-neutral-950 px-2.5 py-2 text-sm any-pointer-coarse:text-base font-normal text-neutral-950 dark:text-white placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-2 focus:-outline-offset-1 focus:outline-neutral-950 dark:focus:outline-white"
      />
    </label>
  )
}
