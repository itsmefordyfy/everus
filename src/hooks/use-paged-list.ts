import { useState } from 'react';

/** How many rows a page adds: enough to fill a phone screen twice. */
export const PAGE_SIZE = 20;

/** The first `pages` pages of `items`, and whether more remain. Pure. */
export function pagedSlice<T>(items: readonly T[], pages: number, pageSize: number = PAGE_SIZE): { shown: readonly T[]; remaining: number } {
  const count = Math.max(1, pages) * pageSize;
  return { shown: items.length <= count ? items : items.slice(0, count), remaining: Math.max(0, items.length - count) };
}

/**
 * Lazy drawing for a list inside a `Screen` (a ScrollView, so not virtualized): only the first page is drawn, and the
 * next one when the reader nears the end (`Screen`'s `onEndReached`) or taps Show more (`LoadMore`). The data itself is
 * local and already read; what this saves is mounting hundreds of rows and their pictures at once.
 *
 * `more` is safe to call on every scroll event: it asks for exactly one page past what is drawn now, so a burst of
 * calls before the next render still adds one page.
 */
export function usePagedList<T>(items: readonly T[], pageSize: number = PAGE_SIZE) {
  const [pages, setPages] = useState(1);
  const { shown, remaining } = pagedSlice(items, pages, pageSize);
  return {
    shown,
    remaining,
    hasMore: remaining > 0,
    more: () => {
      if (remaining > 0) setPages(pages + 1);
    },
  };
}
