/** The status words of docs/README.md, "Status". The collection schema and the page both read this one list. */
export const STATUSES = ['draft', 'approved', 'provisional', 'rejected', 'completed', 'superseded', 'retired'] as const;

export type Status = (typeof STATUSES)[number];
