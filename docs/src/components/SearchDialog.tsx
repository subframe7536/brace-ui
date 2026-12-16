import { useLocation, useNavigate } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import { Autocomplete } from 'brace-ui/autocomplete'
import { Dialog } from 'brace-ui/dialog'
import { For, Show, createEffect, createMemo, createSignal } from 'solid-js'
import type { DocsSearchEntry } from 'virtual:docs-search-index'

import { stripBase, withBase } from '../base'

export interface SearchDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface SearchGroup {
  value: string
  items: Array<DocsSearchEntry>
}

interface IndexedEntry {
  entry: DocsSearchEntry
  titleLower: string
  headingLower: string
  keywordsLower: string
}

interface PreparedSearchIndex {
  indexedEntries: ReadonlyArray<IndexedEntry>
  sectionOrder: ReadonlyArray<string>
  defaultPageGroups: ReadonlyArray<SearchGroup>
}

let cachedSearchIndex: PreparedSearchIndex | null = null
let pendingSearchIndex: Promise<PreparedSearchIndex> | null = null

function groupEntries(
  entries: ReadonlyArray<DocsSearchEntry>,
  sectionOrder: ReadonlyArray<string>,
): Array<SearchGroup> {
  const bySection = new Map<string, Array<DocsSearchEntry>>()
  for (const entry of entries) {
    let bucket = bySection.get(entry.section)
    if (!bucket) {
      bucket = []
      bySection.set(entry.section, bucket)
    }
    bucket.push(entry)
  }

  const groups: Array<SearchGroup> = []
  for (const section of sectionOrder) {
    const items = bySection.get(section)
    if (items && items.length > 0) {
      groups.push({ value: section, items })
    }
  }
  return groups
}

function buildPreparedIndex(entries: ReadonlyArray<DocsSearchEntry>): PreparedSearchIndex {
  const indexedEntries: ReadonlyArray<IndexedEntry> = entries.map((entry) => ({
    entry,
    titleLower: entry.title.toLowerCase(),
    headingLower: entry.heading?.toLowerCase() ?? '',
    keywordsLower: entry.keywords.toLowerCase(),
  }))
  const sectionOrder = Array.from(new Set(entries.map((entry) => entry.section)))
  const defaultPageGroups = groupEntries(
    entries.filter((entry) => !entry.heading),
    sectionOrder,
  )
  return { indexedEntries, sectionOrder, defaultPageGroups }
}

function loadSearchIndex(): Promise<PreparedSearchIndex> {
  if (cachedSearchIndex) {
    return Promise.resolve(cachedSearchIndex)
  }
  if (!pendingSearchIndex) {
    pendingSearchIndex = import('virtual:docs-search-index')
      .then(({ DOCS_SEARCH_INDEX }) => {
        cachedSearchIndex = buildPreparedIndex(DOCS_SEARCH_INDEX)
        return cachedSearchIndex
      })
      .catch((error: unknown) => {
        pendingSearchIndex = null
        throw error
      })
  }
  return pendingSearchIndex
}

function scoreEntry(item: IndexedEntry, rawQuery: string, tokens: ReadonlyArray<string>): number {
  let score = 0
  if (!item.entry.heading) {
    score += 40
  }
  if (item.titleLower === rawQuery) {
    score += 100
  } else if (item.titleLower.startsWith(rawQuery)) {
    score += 60
  } else if (item.titleLower.includes(rawQuery)) {
    score += 35
  }
  if (item.headingLower) {
    if (item.headingLower.startsWith(rawQuery)) {
      score += 45
    } else if (item.headingLower.includes(rawQuery)) {
      score += 25
    }
  }
  for (const token of tokens) {
    if (item.titleLower.includes(token)) {
      score += 12
    } else if (item.headingLower.includes(token)) {
      score += 8
    }
  }
  return score
}

function searchDocs(index: PreparedSearchIndex, rawQuery: string): ReadonlyArray<SearchGroup> {
  const trimmed = rawQuery.trim().toLowerCase()
  if (!trimmed) {
    return index.defaultPageGroups
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean)
  const matches: Array<{ entry: DocsSearchEntry; score: number }> = []

  for (const item of index.indexedEntries) {
    if (tokens.every((token) => item.keywordsLower.includes(token))) {
      matches.push({
        entry: item.entry,
        score: scoreEntry(item, trimmed, tokens),
      })
    }
  }

  matches.sort((a, b) => b.score - a.score)
  return groupEntries(
    matches.slice(0, 50).map((m) => m.entry),
    index.sectionOrder,
  )
}

function SearchBreadcrumbSeparator(): JSX.Element {
  return (
    <svg
      aria-hidden="true"
      class="size-4 shrink-0 text-(--gray-c3)"
      width="16"
      height="16"
      fill="none"
      viewBox="0 0 16 16"
    >
      <path
        fill="currentColor"
        fill-rule="evenodd"
        d="M5.47 13.03a.75.75 0 0 1 0-1.06L9.44 8 5.47 4.03a.75.75 0 0 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0"
        clip-rule="evenodd"
      />
    </svg>
  )
}

export function SearchDialog(props: SearchDialogProps): JSX.Element {
  const navigate = useNavigate()
  const location = useLocation()
  const [query, setQuery] = createSignal('')
  const [searchIndex, setSearchIndex] = createSignal<PreparedSearchIndex | null>(cachedSearchIndex)
  const [loading, setLoading] = createSignal(false)
  let inputRef: HTMLInputElement | undefined

  createEffect(
    () => props.open,
    (open) => {
      if (!open || searchIndex()) {
        return
      }
      setLoading(true)
      void loadSearchIndex()
        .then((prepared) => {
          setSearchIndex(prepared)
        })
        .catch(() => {
          // Leave search index unset so the next open can retry.
        })
        .finally(() => {
          setLoading(false)
        })
    },
  )

  const visibleGroups = createMemo(() => {
    const index = searchIndex()
    if (!index) {
      return []
    }
    return searchDocs(index, query())
  })

  function handleOpenChangeComplete(nextOpen: boolean) {
    if (!nextOpen) {
      setQuery('')
    }
  }

  function handleSelectEntry(event: MouseEvent, entry: DocsSearchEntry) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return
    }
    event.preventDefault()

    if (entry.external) {
      props.onOpenChange(false)
      window.location.assign(withBase(entry.url))
      return
    }

    const [targetPath, targetHash] = entry.url.split('#')
    const currentPath = stripBase(location.pathname).replace(/\/+$/, '') || '/'
    props.onOpenChange(false)

    if (currentPath === targetPath && targetHash) {
      const targetEl = document.getElementById(targetHash)
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'instant' })
        window.history.replaceState(null, '', withBase(entry.url))
      }
      return
    }

    navigate(withBase(entry.url))
  }

  return (
    <Dialog.Root
      open={props.open}
      onOpenChange={props.onOpenChange}
      onOpenChangeComplete={handleOpenChangeComplete}
    >
      <Dialog.Portal>
        <Dialog.Backdrop class="fixed inset-0 z-50 bg-black/20 transition-opacity duration-150 dark:bg-black/70 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0" />
        <Dialog.Viewport class="fixed inset-0 z-50 flex items-start justify-center overflow-hidden px-4 pt-20">
          <Dialog.Popup
            initialFocus={() => inputRef}
            class="relative flex max-h-96 w-full max-w-xl flex-col overflow-hidden border border-(--color-border) bg-(--gray-s1) text-(--gray-t2) shadow-(--shadow-4) transition duration-150 dark:bg-[oklch(20%_0.005_264deg)] data-[starting-style]:(-translate-y-4 scale-95 opacity-0) data-[ending-style]:(-translate-y-4 scale-95 opacity-0)"
          >
            <Dialog.Title class="sr-only">Search documentation</Dialog.Title>

            <Autocomplete.Root
              items={visibleGroups()}
              value={query()}
              onValueChange={(value) => setQuery(value)}
              itemToStringValue={(item: DocsSearchEntry) => item.breadcrumbs.join(' ')}
              filter={null}
              inline
              autoHighlight="always"
              keepHighlight
            >
              <div class="relative flex h-12 shrink-0 items-center border-b border-(--color-border)">
                <span
                  aria-hidden="true"
                  class="i-lucide:search pointer-events-none absolute left-4 size-4 text-(--gray-p1)"
                />
                <Autocomplete.Input
                  ref={(el) => {
                    inputRef = el
                  }}
                  placeholder="Search"
                  aria-label="Search"
                  class="size-full bg-transparent pr-10 pl-10 text-base font-normal text-(--gray-t2) outline-none placeholder:text-(--gray-p1)"
                />
                <Show when={query().length > 0}>
                  <button
                    type="button"
                    aria-label="Clear search query"
                    onClick={() => {
                      setQuery('')
                      inputRef?.focus()
                    }}
                    class="absolute right-3 inline-flex size-6 items-center justify-center text-(--gray-p1) transition-colors hover:bg-(--gray-c1) hover:text-(--color-foreground)"
                  >
                    <span aria-hidden="true" class="i-lucide:x size-3.5" />
                  </button>
                </Show>
              </div>

              <div class="flex min-h-20 flex-1 overflow-hidden">
                <div class="docs-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-pt-9 scroll-pb-2">
                  <Show
                    when={!loading() || searchIndex()}
                    fallback={
                      <div class="px-3 py-6 text-center text-base font-normal text-(--gray-t1)">
                        Loading…
                      </div>
                    }
                  >
                    <Autocomplete.Empty class="empty:hidden">
                      <div class="px-3 py-6 text-center text-base font-normal text-(--gray-t1)">
                        No results found.
                      </div>
                    </Autocomplete.Empty>

                    <Autocomplete.List class="p-2 outline-none data-[empty]:hidden">
                      {(group: SearchGroup) => (
                        <Autocomplete.Group items={group.items} class="block">
                          <Autocomplete.GroupLabel class="flex h-8 items-center pl-2 font-mono text-xs uppercase tracking-wider text-(--gray-t1) select-none">
                            {group.value}
                          </Autocomplete.GroupLabel>
                          <Autocomplete.Collection>
                            {(entry: DocsSearchEntry) => (
                              <Autocomplete.Item
                                value={entry}
                                onClick={(event) => handleSelectEntry(event, entry)}
                                render={(itemProps) => (
                                  <a
                                    {...(itemProps as JSX.AnchorHTMLAttributes<HTMLAnchorElement>)}
                                    href={withBase(entry.url)}
                                    rel={entry.external ? 'external' : undefined}
                                  />
                                )}
                                class="flex h-8 cursor-default items-center gap-1 pr-2 pl-6 text-base leading-none font-normal text-(--gray-t2) no-underline outline-none select-none data-[highlighted]:bg-(--gray-c1)"
                              >
                                <For each={entry.breadcrumbs}>
                                  {(part, idx) => (
                                    <>
                                      <span
                                        class={
                                          idx() === entry.breadcrumbs.length - 1
                                            ? 'flex h-full items-center overflow-hidden text-ellipsis whitespace-nowrap'
                                            : 'flex h-full shrink-0 items-center whitespace-nowrap'
                                        }
                                      >
                                        {part}
                                      </span>
                                      <Show when={idx() < entry.breadcrumbs.length - 1}>
                                        <SearchBreadcrumbSeparator />
                                      </Show>
                                    </>
                                  )}
                                </For>
                              </Autocomplete.Item>
                            )}
                          </Autocomplete.Collection>
                        </Autocomplete.Group>
                      )}
                    </Autocomplete.List>
                  </Show>
                </div>
              </div>

              <div class="flex shrink-0 items-center border-t border-(--color-border) py-2 pr-2 pl-4 text-sm leading-none text-(--gray-p1)">
                <div class="flex items-center gap-3">
                  <kbd
                    aria-label="Enter"
                    class="flex size-5 items-center justify-center border border-(--color-border) bg-(--gray-s2) text-xs text-(--gray-t1)"
                  >
                    <span aria-hidden="true" class="i-lucide:corner-down-left size-3" />
                  </kbd>
                  <span>Go to page</span>
                </div>
              </div>
            </Autocomplete.Root>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
