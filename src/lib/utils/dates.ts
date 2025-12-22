import {
  format,
  formatDistanceToNow,
  isToday,
  isTomorrow,
  isYesterday,
  isPast,
  addDays,
  parseISO,
  isValid,
} from "date-fns";

/**
 * Format a date for display in the UI
 * Uses absolute dates as per requirements
 */
export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "";

  const d = typeof date === "string" ? parseISO(date) : date;

  if (!isValid(d)) return "";

  if (isToday(d)) {
    return `Today, ${format(d, "MMM d")}`;
  }

  if (isTomorrow(d)) {
    return `Tomorrow, ${format(d, "MMM d")}`;
  }

  if (isYesterday(d)) {
    return `Yesterday, ${format(d, "MMM d")}`;
  }

  return format(d, "MMM d, yyyy");
}

/**
 * Format a date with time
 */
export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "";

  const d = typeof date === "string" ? parseISO(date) : date;

  if (!isValid(d)) return "";

  return format(d, "MMM d, yyyy 'at' h:mm a");
}

/**
 * Format relative time for activity logs and comments
 */
export function formatRelativeTime(date: Date | string | null | undefined): string {
  if (!date) return "";

  const d = typeof date === "string" ? parseISO(date) : date;

  if (!isValid(d)) return "";

  return formatDistanceToNow(d, { addSuffix: true });
}

/**
 * Check if a date is overdue
 */
export function isOverdue(date: Date | string | null | undefined): boolean {
  if (!date) return false;

  const d = typeof date === "string" ? parseISO(date) : date;

  if (!isValid(d)) return false;

  return isPast(d) && !isToday(d);
}

/**
 * Check if a date is due soon (within 24 hours)
 */
export function isDueSoon(date: Date | string | null | undefined): boolean {
  if (!date) return false;

  const d = typeof date === "string" ? parseISO(date) : date;

  if (!isValid(d)) return false;

  const tomorrow = addDays(new Date(), 1);
  return d <= tomorrow && !isPast(d);
}

/**
 * Get calendar month dates for a given month
 */
export function getCalendarDates(year: number, month: number): Date[] {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const dates: Date[] = [];

  // Add days from previous month to fill the first week
  const startDayOfWeek = firstDay.getDay();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    dates.push(new Date(year, month, -i));
  }

  // Add all days of the current month
  for (let day = 1; day <= lastDay.getDate(); day++) {
    dates.push(new Date(year, month, day));
  }

  // Add days from next month to complete the last week
  const endDayOfWeek = lastDay.getDay();
  for (let i = 1; i < 7 - endDayOfWeek; i++) {
    dates.push(new Date(year, month + 1, i));
  }

  return dates;
}

/**
 * Parse ISO date string safely
 */
export function safeParseDate(date: string | null | undefined): Date | null {
  if (!date) return null;

  try {
    const parsed = parseISO(date);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

