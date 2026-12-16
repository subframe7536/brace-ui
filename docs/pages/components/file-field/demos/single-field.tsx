import type { JSX } from '@solidjs/web'
import { Field } from 'brace-ui/field'
import { FileField } from 'brace-ui/file-field'
import { Show, createSignal } from 'solid-js'

const MAX_BYTES = 2 * 1024 * 1024

export function FileFieldSingleFieldDemo() {
  const [errorMessage, setErrorMessage] = createSignal('')

  const handleReject = (rejections: Array<FileField.Root.FileRejection>) => {
    const first = rejections[0]
    if (!first) {
      return
    }
    if (first.reason === 'file-too-large') {
      setErrorMessage(`"${first.file.name}" exceeds the 2 MB limit.`)
    } else if (first.reason === 'file-invalid-type') {
      setErrorMessage(`"${first.file.name}" must be a PNG or JPEG image.`)
    } else {
      setErrorMessage(first.message ?? `Rejected "${first.file.name}" (${first.reason}).`)
    }
  }

  return (
    <Field.Root
      name="avatar"
      invalid={errorMessage().length > 0}
      class="flex w-full max-w-sm flex-col gap-1.5"
    >
      <Field.Label class="text-sm font-bold text-neutral-950 dark:text-white">
        Profile avatar
      </Field.Label>
      <FileField.Root
        accept={['image/png', 'image/jpeg']}
        maxSize={MAX_BYTES}
        onValueChange={() => setErrorMessage('')}
        onReject={handleReject}
        class="flex flex-col gap-2"
      >
        <FileField.HiddenInput />
        <div class="flex items-center gap-2">
          <FileField.Trigger class="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-neutral-950 bg-white px-3 text-sm font-medium text-neutral-950 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-white dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:outline-white">
            <PaperclipIcon class="size-3.5" />
            Choose image
          </FileField.Trigger>
          <FileField.Clear class="inline-flex h-8 cursor-pointer items-center border border-neutral-300 bg-transparent px-2.5 text-xs text-neutral-700 hover:not-data-[disabled]:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:not-data-[disabled]:bg-neutral-800 dark:focus-visible:outline-white">
            Clear
          </FileField.Clear>
        </div>

        <FileField.ItemList class="empty:hidden">
          {(file) => (
            <FileField.Item
              file={file}
              class="flex items-center gap-2.5 border border-neutral-300 bg-white px-2.5 py-2 dark:border-neutral-700 dark:bg-neutral-950"
            >
              <FileField.ItemPreview class="size-8 shrink-0 overflow-hidden border border-neutral-200 bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 [&_img]:size-full [&_img]:object-cover" />
              <div class="flex min-w-0 flex-1 flex-col">
                <FileField.ItemName class="truncate text-sm text-neutral-950 dark:text-white" />
                <FileField.ItemSize class="text-xs text-neutral-500 dark:text-neutral-400" />
              </div>
              <FileField.ItemDelete
                aria-label={`Remove ${file.name}`}
                class="inline-flex h-6 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap border-none bg-transparent px-1.5 text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white dark:focus-visible:outline-white"
              >
                Remove
              </FileField.ItemDelete>
            </FileField.Item>
          )}
        </FileField.ItemList>
      </FileField.Root>
      <Field.Description class="m-0 text-xs text-neutral-600 dark:text-neutral-400">
        PNG or JPEG up to 2 MB.
      </Field.Description>
      <Show when={errorMessage()}>
        <p role="alert" class="m-0 text-xs text-red-600 dark:text-red-400">
          {errorMessage()}
        </p>
      </Show>
    </Field.Root>
  )
}

function PaperclipIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" {...props}>
      <path
        d="M13.5 7.5 7.6 13.4a3.25 3.25 0 0 1-4.6-4.6l6.3-6.3a2.15 2.15 0 0 1 3.05 3.05L6.1 11.8a1.08 1.08 0 0 1-1.52-1.52l5.6-5.6"
        stroke-width="1.25"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  )
}
