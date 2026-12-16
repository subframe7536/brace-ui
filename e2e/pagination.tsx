// Run pnpm exec vite e2e --config vitest.config.ts and open /pagination.html?<case>.
// Reload each case without a hash. Click Next or focus it and press Enter.
// Expect #page-3 and one request for 3, including ?repeat, ?write, and ?write-boundary.
// ?mixed and ?remove become buttons after bubbling. ?boundary and ?write-boundary
// keep focus without href.
// ?cancel and ?router keep the URL unchanged. Only ?cancel keeps page 2.
// ?disable-root, ?disable-part, and ?invalidate keep the URL unchanged and request no page.
// ?disable-uncommitted and ?invalidate-uncommitted remove the stale href even though
// a change was requested before the props committed.
// ?fallback-next / ?fallback-previous start on buttons and retain focus as disabled links.
// ?fallback-opt-out drops focus at the boundary; ?focus-away keeps focus on Outside.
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
    ['boundary', 'write-boundary', 'fallback-next', 'fallback-opt-out'].includes(mode) ? 3 : 5,
  )
  const [disabled, setDisabled] = createSignal(false)
  const [links, setLinks] = createSignal(true)
  let actions: PaginationRootActions
  let outside!: HTMLButtonElement
  const fallbackPage =
    mode === 'mixed' || mode === 'focus-away'
      ? 4
      : mode === 'fallback-previous'
        ? 1
        : mode === 'fallback-next' || mode === 'fallback-opt-out'
          ? 3
          : undefined
  const href = (p: number) => (p === fallbackPage ? undefined : `#page-${p}`)

  return (
    <>
      <button type="button" ref={outside} id="outside">
        Outside
      </button>
      <Pagination.Root
        page={page()}
        pageCount={pageCount()}
        disabled={(mode === 'disable-root' || mode === 'disable-uncommitted') && disabled()}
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
          if (mode === 'focus-away') {
            outside.focus()
          }
          if (mode !== 'disable-uncommitted' && mode !== 'invalidate-uncommitted') {
            flush()
          }
        }}
      >
        <Pagination.Previous>Previous</Pagination.Previous>
        <output>{page()}</output>
        <Pagination.Next
          disabled={mode === 'disable-part' && disabled()}
          focusableWhenDisabled={mode === 'fallback-opt-out' ? false : undefined}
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
              case 'disable-uncommitted':
                setDisabled(true)
                return
              case 'invalidate-uncommitted':
                setPageCount(2)
                return
              default:
                return
            }
            flush()
          }}
        >
          Next
        </Pagination.Next>
      </Pagination.Root>
    </>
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
