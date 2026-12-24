// Compile each MDX file given on the command line and report what a document may not hold as
// <file>:<line>:<column>: <message>. Exits 1 if any file failed.
import { readFileSync } from 'node:fs';
import { defineMdastPlugin, mdxToJs } from 'satteri';

// A comment is the one expression a document may hold: {/* like this */}.
const ONLY_COMMENTS = /^\s*(?:\/\*(?:(?!\*\/)[\s\S])*\*\/\s*)+$/;

/**
 * The problems of one document, each as "<line>:<column>: <message>"; empty for a valid document.
 * Besides syntax errors these are imports, exports, and expressions. They compile, so nothing else reports
 * them, but `{0}` in a sentence would show on the page as `0`.
 *
 * @param {string} source
 * @returns {string[]}
 */
export function problemsIn(source) {
  /** @type {string[]} */
  const problems = [];
  // The engine gives these nodes no position, so each is searched for, from where the last one was found.
  // Text that also appears earlier, such as in a code block, is reported at that earlier line.
  let from = 0;

  /** @param {string} text @param {(quoted: string) => string} message */
  const report = (text, message) => {
    const found = source.indexOf(text, from);
    const at = found === -1 ? from : found;
    from = found === -1 ? from : found + text.length;
    const before = source.slice(0, at).split('\n');
    const quoted = text.replace(/\s+/g, ' ');
    problems.push(`${before.length}:${(before.at(-1) ?? '').length + 1}: ${message(quoted)}`);
  };
  const expression = (node) => {
    if (!ONLY_COMMENTS.test(node.value)) {
      report(`{${node.value}}`, (text) => `${text} is read as an expression; put it in code, or write \\{ and \\}`);
    }
  };
  const attributes = (node) => {
    for (const attribute of node.attributes) {
      if (attribute.type === 'mdxJsxExpressionAttribute') {
        expression(attribute);
      } else if (attribute.value?.type === 'mdxJsxAttributeValueExpression') {
        expression(attribute.value);
      }
    }
  };
  const refuse = defineMdastPlugin({
    name: 'refuse-expressions',
    mdxjsEsm(node) {
      report(node.value, (text) => `"${text}" is an import or export; put it in code, or reword the line`);
    },
    mdxFlowExpression: expression,
    mdxTextExpression: expression,
    mdxJsxFlowElement: attributes,
    mdxJsxTextElement: attributes,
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
