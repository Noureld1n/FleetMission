import { useCallback, useState } from 'react'

/** Walks a cursor-paged list back and forth. The API only hands out forward cursors. */
export function useCursorPages() {
  const [visited, setVisited] = useState<string[]>([])
  return {
    cursor: visited.at(-1),
    hasPrevious: visited.length > 0,
    next: useCallback((cursor: string) => setVisited((stack) => [...stack, cursor]), []),
    previous: useCallback(() => setVisited((stack) => stack.slice(0, -1)), []),
    reset: useCallback(() => setVisited([]), []),
  }
}

export type CursorPages = ReturnType<typeof useCursorPages>
