// Compile each MDX file given on the command line and report what a document may not hold as
// <file>:<line>:<column>: <message>. Exits 1 if any file failed.
import { readFileSync } from 'node:fs';
import { defineMdastPlugin, mdxToJs } from 'satteri';

// A comment is the one expression a document may hold: {/* like this */}.
const ONLY_COMMENTS = /^\s*(?:\/\*(?:(?!\*\/)[\s\S])*\*\/\s*)+$/;

// An opening tag, up to the first > that is not inside an attribute's value.
const OPENING_TAG = /^<(?:"[^"]*"|'[^']*'|\{[^}]*\}|[^>"'{])*>/;

/**
 * The problems of one document, each as "<line>:<column>: <message>"; empty for a valid document.
 * Besides syntax errors these are imports, exports, expressions, and components. They compile, so nothing else
 * reports them, but `{0}` in a sentence would show on the page as `0`, and `<start/>` as nothing.
 * The design's list of components that a document may use is empty, so every tag is refused.
 *
 * @param {string} source
 * @returns {string[]}
 */
export function problemsIn(source) {
  /** @type {string[]} */
  const problems = [];

  /** @param {(quoted: string) => string} message */
  const report = (node, text, message) => {
    const { line, column } = node.position.start;
    problems.push(`${line}:${column}: ${message(text.replace(/\s+/g, ' '))}`);
  };
  const expression = (node) => {
    if (!ONLY_COMMENTS.test(node.value)) {
      const message = (text) => `${text} is read as an expression; put it in code, or write \\{ and \\}`;
      report(node, `{${node.value}}`, message);
    }
  };
  const component = (node) => {
    const element = source.slice(node.position.start.offset, node.position.end.offset);
    const message = (text) => `${text} is read as a component; put it in code, or write \\<`;
    report(node, OPENING_TAG.exec(element)?.[0] ?? element, message);
  };
  const refuse = defineMdastPlugin({
    name: 'refuse-code',
    options: { position: true },
    mdxjsEsm(node) {
      report(node, node.value, (text) => `"${text}" is an import or export; put it in code, or reword the line`);
    },
    mdxFlowExpression: expression,
    mdxTextExpression: expression,
    mdxJsxFlowElement: component,
    mdxJsxTextElement: component,
  });

  try {
    mdxToJs(source, { mdastPlugins: [refuse] });
  } catch (error) {
    // The engine's message starts with "<line>:<column>: "; keep that as the location.
    const text = (error instanceof Error ? error.message : String(error)).split('\n')[0] ?? '';
    const located = /^\d+:\d+: /.test(text) ? text : `1:1: ${text}`;
    problems.push(`${located}; a { or < in prose goes in code, or is written \\{ or \\<`);
  }
  return problems;
}

// Run as a command, and not when a test imports the file.
if (import.meta.main) {
  let failed = false;
  for (const file of process.argv.slice(2)) {
    for (const problem of problemsIn(readFileSync(file, 'utf8'))) {
      failed = true;
      console.error(`${file}:${problem}`);
    }
  }
  process.exit(failed ? 1 : 0);
}
