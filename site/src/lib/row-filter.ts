/** The filter of the index tables. It runs in the browser, so it stands apart from the code that builds the tables. */

/**
 * True when the row has the status and the kind, where one is given, and its text holds every word of the query, in
 * any order.
 */
export function matches(
  row: { text: string; status: string; kind: string },
  query: string,
  status: string,
  kind: string,
): boolean {
  const text = row.text.toLowerCase();
  const words = query.toLowerCase().split(/\s+/);
  return (
    (status === '' || row.status === status) &&
    (kind === '' || row.kind === kind) &&
    words.every((word) => text.includes(word))
  );
}
