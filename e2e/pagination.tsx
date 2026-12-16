// Run pnpm exec vite e2e --config vitest.config.ts and open /pagination.html?<case>.
// Reload each case without a hash. Click Next or focus it and press Enter.
// Expect #page-3 and one request for 3, including ?repeat, ?write, and ?write-boundary.
// ?mixed and ?remove become buttons after bubbling. ?boundary and ?write-boundary
// keep focus without href.
// ?cancel and ?router keep the URL unchanged. Only ?cancel keeps page 2.
// ?disable-root, ?disable-part, and ?invalidate keep the URL unchanged and request no page.
// Previous should navigate to #page-1 and retain focus at the boundary.
import { render } from '@solidjs/web'
import { createSignal, flush } from 'solid-js'

import { Pagination } from '../src/pagination'
import type { PaginationRootActions } from '../src/pagination'

const mode = location.search.slice(1)
const requests: Array<number> = []
function Demo() {
  const [page, setPage] = createSignal(2)
  const [pageCount, setPageCount] = createSignal(
    mode === 'boundary' || mode === 'write-boundary' ? 3 : 5,
  )
  const [disabled, setDisabled] = createSignal(false)
  const [links, setLinks] = createSignal(true)
  let actions: PaginationRootActions

  const href = (p: number) => (mode === 'mixed' && p === 4 ? undefined : `#page-${p}`)

  return (
    <Pagination.Root
      page={page()}
      pageCount={pageCount()}
      disabled={mode === 'disable-root' && disabled()}
      getHref={links() ? href : undefined}
      actionsRef={(value) => {
        actions = value
      }}
      onPageChange={(p, details) => {
        requests.push(p)
        if (mode === 'cancel') {
          details.cancel()
          return
        }
        if (mode === 'remove') {
          setLinks(false)
        }
        setPage(p)
        flush()
      }}
    >
      <Pagination.Previous>Previous</Pagination.Previous>
      <output>{page()}</output>
      <Pagination.Next
        disabled={mode === 'disable-part' && disabled()}
        onClick={() => {
          switch (mode) {
            case 'write':
            case 'write-boundary':
              actions.next()
              break
            case 'disable-root':
            case 'disable-part':
              setDisabled(true)
              break
            case 'invalidate':
              setPageCount(2)
              break
            default:
              return
          }
          flush()
        }}
      >
        Next
      </Pagination.Next>
    </Pagination.Root>
  )
}
render(Demo, document.getElementById('root')!)
flush()

let repeated = false
document.addEventListener('click', (event) => {
  const anchor = (event.target as Element).closest('a')
  if (!anchor) {
    return
  }
  flush()
  document
    .getElementById('events')!
    .append(
      JSON.stringify([
        anchor.isConnected,
        anchor.getAttribute('href'),
        requests,
        event.defaultPrevented,
      ]),
      '\n',
    )
  if (mode === 'router') {
    event.preventDefault()
  }
  if (mode === 'repeat' && !repeated) {
    repeated = true
    anchor.click()
  }
})
