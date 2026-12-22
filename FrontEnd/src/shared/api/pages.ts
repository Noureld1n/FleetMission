import type { PageResponse } from '@/shared/types/contracts'

/** Follows the cursor to the end, for lists the screen needs whole. */
export async function getAllPages<T>(
  getPage: (cursor?: string) => Promise<PageResponse<T>>,
): Promise<T[]> {
  const items: T[] = []
  let cursor: string | undefined
  do {
    const page = await getPage(cursor)
    items.push(...page.items)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return items
}
