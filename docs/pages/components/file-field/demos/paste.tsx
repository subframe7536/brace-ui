import type { JSX } from '@solidjs/web'
import { FileField } from 'brace-ui/file-field'
import { For, Show, createSignal } from 'solid-js'

export function FileFieldPasteDemo() {
  const [pasteEnabled, setPasteEnabled] = createSignal(false)
  const [rejections, setRejections] = createSignal<Array<FileField.Root.FileRejection>>([])

  return (
    <div class="flex w-full max-w-md flex-col gap-3">
      <div class="flex items-center justify-between gap-3 border border-neutral-300 bg-neutral-50 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-900/60">
        <div class="flex flex-col gap-0.5">
          <span class="text-xs font-medium text-neutral-950 dark:text-white">
            {pasteEnabled() ? 'Window paste active' : 'Clipboard paste is off'}
          </span>
          <span class="text-xs text-neutral-600 dark:text-neutral-400">
            {pasteEnabled()
              ? 'Press Ctrl+V (or Cmd+V) anywhere here—no dropzone focus needed.'
              : 'Enable to test pasting files outside the dropzone without intercepting the rest of this page.'}
          </span>
        </div>
        <button
          type="button"
          aria-pressed={pasteEnabled()}
          onClick={() => setPasteEnabled((prev) => !prev)}
          class="inline-flex h-7 shrink-0 cursor-pointer items-center border border-neutral-300 bg-white px-2.5 text-xs font-medium text-neutral-900 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-neutral-600 dark:bg-neutral-950 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
        >
          {pasteEnabled() ? 'Disable paste' : 'Enable paste'}
        </button>
      </div>

      <FileField.Root
        multiple
        accept="image/*,.pdf"
        maxFiles={5}
        maxSize={5 * 1024 * 1024}
        onValueChange={() => setRejections([])}
        onReject={(next) => setRejections(next)}
        class="flex flex-col gap-3"
      >
        <FileField.HiddenInput />

        <FileField.Dropzone
          allowPaste={pasteEnabled()}
          class="group flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-neutral-400 bg-white px-6 py-8 text-center transition-colors hover:border-neutral-950 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[dragging]:border-neutral-950 data-[dragging]:bg-neutral-100 data-[drag-invalid]:border-red-600 data-[drag-invalid]:bg-red-50 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 dark:border-neutral-600 dark:bg-neutral-950 dark:hover:border-white dark:focus-visible:outline-white dark:data-[dragging]:border-white dark:data-[dragging]:bg-neutral-900 dark:data-[drag-invalid]:border-red-400 dark:data-[drag-invalid]:bg-red-950/30"
        >
          <ClipboardIcon class="size-6 text-neutral-600 group-data-[dragging]:text-neutral-950 dark:text-neutral-400 dark:group-data-[dragging]:text-white" />
          <div class="flex flex-col gap-0.5">
            <span class="text-sm font-bold text-neutral-950 dark:text-white">
              {pasteEnabled()
                ? 'Paste anywhere (Ctrl+V / Cmd+V), drag and drop, or click to choose'
                : 'Drag and drop files here, or click to choose'}
            </span>
            <span class="text-xs text-neutral-600 dark:text-neutral-400">
              {pasteEnabled()
                ? 'With allowPaste enabled and pasteTarget omitted, pasting outside this box attaches images or PDFs (up to 5 MB, max 5 files)'
                : 'Click "Enable paste" above to opt in to window-level paste (images or PDFs up to 5 MB, max 5 files)'}
            </span>
          </div>
        </FileField.Dropzone>

        <Show when={rejections().length > 0}>
          <ul class="m-0 list-none space-y-1 p-0 text-xs text-red-600 dark:text-red-400">
            <For each={rejections()}>
              {(rejection) => (
                <li>
                  {rejection.file.name}: {rejection.message ?? rejection.reason}
                </li>
              )}
            </For>
          </ul>
        </Show>

        <FileField.ItemList class="flex flex-col gap-2 empty:hidden">
          {(file) => (
            <FileField.Item
              file={file}
              class="flex items-center gap-3 border border-neutral-300 bg-white p-2 dark:border-neutral-700 dark:bg-neutral-950"
            >
              <FileField.ItemPreview
                class="flex size-10 shrink-0 items-center justify-center overflow-hidden border border-neutral-200 bg-neutral-100 text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 [&_img]:size-full [&_img]:object-cover"
                fallback={<FileIcon class="size-5" />}
              />
              <div class="flex min-w-0 flex-1 flex-col">
                <FileField.ItemName class="truncate text-sm font-medium text-neutral-950 dark:text-white" />
                <FileField.ItemSize class="text-xs text-neutral-500 dark:text-neutral-400" />
              </div>
              <FileField.ItemDelete
                aria-label={`Remove ${file.name}`}
                class="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white dark:focus-visible:outline-white"
              >
                <CloseIcon class="size-4" />
              </FileField.ItemDelete>
            </FileField.Item>
          )}
        </FileField.ItemList>

        <div class="flex justify-end">
          <FileField.Clear class="inline-flex h-7 cursor-pointer items-center border border-neutral-300 bg-transparent px-2.5 text-xs text-neutral-700 hover:not-data-[disabled]:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:not-data-[disabled]:bg-neutral-800 dark:focus-visible:outline-white">
            Clear all
          </FileField.Clear>
        </div>
      </FileField.Root>
    </div>
  )
}

function ClipboardIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path
        d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  )
}

function FileIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" {...props}>
      <path
        d="M5 3.5A1.5 1.5 0 0 1 6.5 2h4.879a1.5 1.5 0 0 1 1.06.44l2.622 2.62a1.5 1.5 0 0 1 .439 1.061V16.5A1.5 1.5 0 0 1 14 18H6.5A1.5 1.5 0 0 1 5 16.5v-13Z"
        stroke-width="1.25"
      />
    </svg>
  )
}

function CloseIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" {...props}>
      <path d="M4 4l8 8M12 4l-8 8" stroke-width="1.5" stroke-linecap="round" />
    </svg>
  )
}
