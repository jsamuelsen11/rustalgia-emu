/**
 * The windows of the landing page's "Recently changed" list. A day is `YYYY-MM-DD`. The build and the reader's browser
 * both use this module, so it takes "today" from its caller.
 */
export const WINDOWS = [7, 14, 30, 90] as const;
export const DEFAULT_WINDOW = 7;
/** The fewest documents the list holds, however old they are, so that its box is never empty. */
export const FLOOR = 8;

/** A count of documents in words. */
export function documentsOf(count: number): string {
  return `${String(count)} ${count === 1 ? 'document' : 'documents'}`;
}

/** Whole days from `day` to `today`, both `YYYY-MM-DD`; negative when `day` is later. */
export function daysBefore(today: string, day: string): number {
  // Each is read as midnight UTC, so no change of clocks makes a day longer or shorter.
  return (Date.parse(today) - Date.parse(day)) / 86_400_000;
}

/** True when `day` is at most `days` days before `today`. A later day counts as inside. */
export function inWindow(day: string, today: string, days: number): boolean {
  return daysBefore(today, day) <= days;
}

/** The stored window when it is one of `WINDOWS`, otherwise the default. */
export function windowOf(stored: string | null): number {
  return WINDOWS.find((days) => String(days) === stored) ?? DEFAULT_WINDOW;
}

/** The next wider window, or undefined for the widest. */
export function nextWindow(days: number): number | undefined {
  return WINDOWS.find((wider) => wider > days);
}
