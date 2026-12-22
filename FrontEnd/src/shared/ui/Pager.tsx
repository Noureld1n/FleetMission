import { Button } from '@/components/ui/button'
import type { CursorPages } from '@/shared/ui/useCursorPages'

/** Hidden while everything fits on one page. */
export function Pager({
  pages,
  nextCursor,
  busy,
}: {
  pages: CursorPages
  nextCursor: string | null
  busy: boolean
}) {
  if (!pages.hasPrevious && !nextCursor) return null
  return (
    <nav aria-label="Pages" className="mt-5 flex justify-end gap-3">
      <Button variant="outline" disabled={!pages.hasPrevious || busy} onClick={pages.previous}>
        Previous
      </Button>
      <Button
        variant="outline"
        disabled={!nextCursor || busy}
        onClick={() => nextCursor && pages.next(nextCursor)}
      >
        Next
      </Button>
    </nav>
  )
}
