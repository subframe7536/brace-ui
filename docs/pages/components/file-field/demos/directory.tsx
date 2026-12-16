import type { JSX } from '@solidjs/web'
import { FileField } from 'brace-ui/file-field'
import { createSignal } from 'solid-js'

export function FileFieldDirectoryDemo() {
  const [fileCount, setFileCount] = createSignal(0)

  return (
    <FileField.Root
      directory
      onValueChange={(files) => setFileCount(files.length)}
      class="flex w-full max-w-md flex-col gap-3"
    >
      <FileField.HiddenInput />

      <FileField.Dropzone class="group flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-neutral-400 bg-white px-6 py-7 text-center transition-colors hover:border-neutral-950 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 data-[dragging]:border-neutral-950 data-[dragging]:bg-neutral-100 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 dark:border-neutral-600 dark:bg-neutral-950 dark:hover:border-white dark:focus-visible:outline-white dark:data-[dragging]:border-white dark:data-[dragging]:bg-neutral-900">
        <FolderIcon class="size-6 text-neutral-600 group-data-[dragging]:text-neutral-950 dark:text-neutral-400 dark:group-data-[dragging]:text-white" />
        <div class="flex flex-col gap-0.5">
          <span class="text-sm font-bold text-neutral-950 dark:text-white">
            Drop a folder here, or click to select
          </span>
          <span class="text-xs text-neutral-600 dark:text-neutral-400">
            Subfolders are traversed automatically
          </span>
        </div>
        <FileField.Trigger class="mt-1 inline-flex h-8 cursor-pointer items-center border border-neutral-950 bg-neutral-950 px-3 text-xs font-medium text-white hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-white dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:focus-visible:outline-white">
          Choose folder
        </FileField.Trigger>
      </FileField.Dropzone>

      <FileField.ItemList class="flex max-h-56 flex-col gap-1.5 overflow-y-auto empty:hidden">
        {(file) => (
          <FileField.Item
            file={file}
            class="flex items-center justify-between gap-2.5 border border-neutral-300 bg-white px-2.5 py-1.5 dark:border-neutral-700 dark:bg-neutral-950"
          >
            <div class="flex min-w-0 flex-1 flex-col">
              <FileField.ItemName class="truncate text-xs font-medium text-neutral-950 dark:text-white">
                {file.webkitRelativePath || file.name}
              </FileField.ItemName>
              <FileField.ItemSize class="text-xs text-neutral-500 dark:text-neutral-400" />
            </div>
            <FileField.ItemDelete
              aria-label={`Remove ${file.webkitRelativePath || file.name}`}
              class="inline-flex h-6 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap border-none bg-transparent px-1.5 text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white dark:focus-visible:outline-white"
            >
              Remove
            </FileField.ItemDelete>
          </FileField.Item>
        )}
      </FileField.ItemList>

      <div class="flex items-center justify-between">
        <span class="text-xs text-neutral-600 dark:text-neutral-400">
          {fileCount() === 0
            ? 'No folder selected'
            : `${fileCount()} ${fileCount() === 1 ? 'file' : 'files'} selected`}
        </span>
        <FileField.Clear class="inline-flex h-7 cursor-pointer items-center border border-neutral-300 bg-transparent px-2.5 text-xs text-neutral-700 hover:not-data-[disabled]:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-neutral-950 dark:border-neutral-700 dark:text-neutral-300 dark:hover:not-data-[disabled]:bg-neutral-800 dark:focus-visible:outline-white">
          Clear
        </FileField.Clear>
      </div>
    </FileField.Root>
  )
}

function FolderIcon(props: JSX.SvgSVGAttributes<SVGSVGElement>) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" {...props}>
      <path
        d="M3 7a2 2 0 0 1 2-2h4.172a2 2 0 0 1 1.414.586l1.828 1.828A2 2 0 0 0 13.828 8H19a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  )
}
