/** The filter of the index tables. It runs in the browser, so it stands apart from the code that builds the tables. */

/** True when the row has the status, if one is given, and its text holds every word of the query, in any order. */
export function matches(row: { text: string; status: string }, query: string, status: string): boolean {
  const text = row.text.toLowerCase();
  const words = query.toLowerCase().split(/\s+/);
  return (status === '' || row.status === status) && words.every((word) => text.includes(word));
}
