/**
 * Pagination utilities for cursor-based pagination
 */

export interface PaginationParams {
  cursor?: string;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Default page size for lists
 */
export const DEFAULT_PAGE_SIZE = 50;

/**
 * Maximum page size allowed
 */
export const MAX_PAGE_SIZE = 100;

/**
 * Validate and normalize pagination params
 */
export function normalizePaginationParams(params: PaginationParams): Required<Omit<PaginationParams, 'cursor'>> & { cursor: string | undefined } {
  return {
    cursor: params.cursor || undefined,
    limit: Math.min(Math.max(params.limit || DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE),
  };
}

/**
 * Create pagination result from items array
 */
export function createPaginatedResult<T extends { id: string }>(
  items: T[],
  limit: number
): PaginatedResult<T> {
  const hasMore = items.length > limit;
  const resultItems = hasMore ? items.slice(0, limit) : items;
  const nextCursor = hasMore && resultItems.length > 0
    ? resultItems[resultItems.length - 1].id
    : null;

  return {
    items: resultItems,
    nextCursor,
    hasMore,
  };
}

/**
 * Encode cursor for URL
 */
export function encodeCursor(cursor: string): string {
  return Buffer.from(cursor).toString('base64');
}

/**
 * Decode cursor from URL
 */
export function decodeCursor(encoded: string): string | null {
  try {
    return Buffer.from(encoded, 'base64').toString('utf-8');
  } catch {
    return null;
  }
}

/**
 * Calculate offset for offset-based pagination (legacy support)
 */
export function calculateOffset(page: number, pageSize: number): number {
  return Math.max(0, (page - 1) * pageSize);
}

/**
 * Calculate total pages from count
 */
export function calculateTotalPages(totalCount: number, pageSize: number): number {
  return Math.ceil(totalCount / pageSize);
}

