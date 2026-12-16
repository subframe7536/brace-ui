import type { JSX } from '@solidjs/web'
import { Autocomplete } from 'brace-ui/autocomplete'

export function FuzzyMatchingAutocompleteDemo(): JSX.Element {
  return (
    <Autocomplete.Root
      items={fuzzyItems}
      filter={fuzzyFilter}
      itemToStringValue={(item) => item.title}
    >
      <label class="flex flex-col gap-1 text-sm font-bold text-neutral-950 dark:text-white">
        Fuzzy search documentation
        <Autocomplete.Input
          placeholder="e.g. React"
          class="h-8 w-[16rem] border border-neutral-950 bg-white dark:bg-neutral-950 px-2 text-sm any-pointer-coarse:text-base font-normal text-neutral-950 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-2 focus:-outline-offset-1 focus:outline-neutral-950 dark:focus:outline-white dark:border-white dark:text-white"
        />
      </label>

      <Autocomplete.Portal>
        <Autocomplete.Positioner class="outline-hidden" sideOffset={4}>
          <Autocomplete.Popup class="w-(--anchor-width) max-w-(--available-width) border border-neutral-950 bg-white text-neutral-950 shadow-[0.25rem_0.25rem_0] shadow-black/12 dark:border-white dark:bg-neutral-950 dark:text-white dark:shadow-none">
            <Autocomplete.Empty>
              <div class="py-3 pr-4 pl-2 text-sm leading-4 text-neutral-500 dark:text-neutral-400">
                No results found for "{<Autocomplete.Value />}"
              </div>
            </Autocomplete.Empty>

            <Autocomplete.List class="flex max-h-[min(var(--available-height),28rem)] flex-col overflow-y-auto overscroll-contain py-1 scroll-pt-1 scroll-pb-1 empty:p-0">
              {(item: FuzzyItem) => (
                <Autocomplete.Item
                  value={item}
                  class="flex cursor-default py-3 pr-2 pl-2 text-sm leading-6 outline-hidden select-none data-[highlighted]:relative data-[highlighted]:z-0 data-[highlighted]:before:content-[''] data-[highlighted]:before:absolute data-[highlighted]:before:inset-x-0 data-[highlighted]:before:inset-y-0 data-[highlighted]:before:z-[-1] data-[highlighted]:before:bg-neutral-100 dark:data-[highlighted]:before:bg-neutral-800"
                >
                  <Autocomplete.Value>
                    {(value) => (
                      <span class="flex w-full flex-col gap-1">
                        <span class="flex items-center justify-between gap-3">
                          <span class="flex-1 font-bold leading-5">
                            {highlightText(item.title, value)}
                          </span>
                        </span>
                        <span class="text-sm text-neutral-500 dark:text-neutral-400">
                          {highlightText(item.description, value)}
                        </span>
                      </span>
                    )}
                  </Autocomplete.Value>
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}

function highlightText(text: string, query: string): JSX.Element {
  const trimmed = query.trim()
  if (!trimmed) {
    return text
  }

  const limited = trimmed.slice(0, 100)
  const escaped = limited.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)
  const regex = new RegExp(`(${escaped})`, 'gi')
  const lower = limited.toLowerCase()

  return text
    .split(regex)
    .map((part) =>
      part.toLowerCase() === lower ? (
        <mark class="bg-transparent font-bold text-blue-800 dark:text-blue-500">{part}</mark>
      ) : (
        part
      ),
    )
}

function matchesFuzzySubsequence(text: string, query: string): boolean {
  let qIndex = 0
  for (let i = 0; i < text.length && qIndex < query.length; i += 1) {
    if (text[i] === query[qIndex]) {
      qIndex += 1
    }
  }
  return qIndex === query.length
}

function matchesWordStartsWith(text: string, query: string): boolean {
  return text.split(/\s+/).some((word) => word.startsWith(query))
}

function fuzzyFilter(item: FuzzyItem, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase()
  if (!normalizedQuery) {
    return true
  }

  const title = item.title.toLowerCase()
  const description = item.description.toLowerCase()
  const category = item.category.toLowerCase()

  if (
    title.includes(normalizedQuery) ||
    category.includes(normalizedQuery) ||
    matchesWordStartsWith(description, normalizedQuery)
  ) {
    return true
  }

  return (
    matchesFuzzySubsequence(title, normalizedQuery) ||
    matchesFuzzySubsequence(category, normalizedQuery)
  )
}

interface FuzzyItem {
  title: string
  description: string
  category: string
}

const fuzzyItems: Array<FuzzyItem> = [
  {
    title: 'React Hooks Guide',
    description: 'Learn how to use React Hooks like useState, useEffect, and custom hooks',
    category: 'React',
  },
  {
    title: 'JavaScript Array Methods',
    description: 'Master array methods like map, filter, reduce, and forEach in JavaScript',
    category: 'JavaScript',
  },
  {
    title: 'CSS Flexbox Layout',
    description: 'Complete guide to CSS Flexbox for responsive web design',
    category: 'CSS',
  },
  {
    title: 'TypeScript Interfaces',
    description: 'Understanding TypeScript interfaces and type definitions',
    category: 'TypeScript',
  },
  {
    title: 'React Performance Optimization',
    description: 'Tips and techniques for optimizing React application performance',
    category: 'React',
  },
  {
    title: 'HTML Semantic Elements',
    description: 'Using semantic HTML elements for better accessibility and SEO',
    category: 'HTML',
  },
  {
    title: 'Node.js Express Server',
    description: 'Building RESTful APIs with Node.js and Express framework',
    category: 'Node.js',
  },
  {
    title: 'Vue Composition API',
    description: 'Modern Vue.js development using the Composition API',
    category: 'Vue.js',
  },
  {
    title: 'Angular Components',
    description: 'Creating reusable Angular components with TypeScript',
    category: 'Angular',
  },
  {
    title: 'Python Django Framework',
    description: 'Web development with Python Django framework',
    category: 'Python',
  },
  {
    title: 'CSS Grid Layout',
    description: 'Advanced CSS Grid techniques for complex layouts',
    category: 'CSS',
  },
  {
    title: 'React Testing Library',
    description: 'Testing React components with React Testing Library',
    category: 'React',
  },
  {
    title: 'MongoDB Queries',
    description: 'Advanced MongoDB queries and aggregation pipelines',
    category: 'Database',
  },
  {
    title: 'Webpack Configuration',
    description: 'Optimizing webpack configuration for production builds',
    category: 'Build Tools',
  },
  {
    title: 'SASS/SCSS Guide',
    description: 'Writing maintainable CSS with SASS and SCSS',
    category: 'CSS',
  },
]
