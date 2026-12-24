/** Rewrites links between documents, written as paths to files, into the site's page addresses. */
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineMdastPlugin } from 'satteri';
import { DOCS_URL } from './docs-source';
import { isPage, routeFor } from './routes';

/** The prefix the site is served under; `astro.config.ts` reads it from here. */
export const BASE = '/rustalgia-emu';

/** Where the repository lives on GitHub: the target of links to files that have no page, and of "view source". */
export const REPOSITORY = 'https://github.com/jsamuelsen11/rustalgia-emu';

const DOCS_ROOT = fileURLToPath(DOCS_URL);
const EXTENSION = /\.mdx$/;
const SCHEME = /^(?:[a-z][a-z0-9+.-]*:|\/)/i;

function onGitHub(repoPath: string, rest: string): string {
  return `${REPOSITORY}/blob/main/${repoPath}${rest}`;
}

/**
 * The address a link should have on the site. `fromDocPath` is the document holding the link, relative to `docs/`.
 * A link to a document becomes its page; a link to a template or to a file outside `docs/` goes to GitHub;
 * anything else (anchors, absolute addresses, other files in `docs/`) is returned as given.
 */
export function rewriteLink(url: string, fromDocPath: string, base: string): string {
  if (url.startsWith('#') || SCHEME.test(url)) {
    return url;
  }
  const cut = url.search(/[#?]/);
  const path = cut === -1 ? url : url.slice(0, cut);
  const rest = cut === -1 ? '' : url.slice(cut);
  const target = posix.join(posix.dirname(fromDocPath), path);
  if (target.startsWith('../')) {
    return onGitHub(posix.join('docs', target), rest);
  }
  if (!EXTENSION.test(target)) {
    return url;
  }
  return isPage(target) ? `${base}/${routeFor(target)}${rest}` : onGitHub(`docs/${target}`, rest);
}

/** Applies `rewriteLink` to every link and every reference definition of a document under `docs/`. */
export const docLinks = defineMdastPlugin({
  name: 'doc-links',
  link(node, ctx) {
    ctx.setField(node, 'url', rewriteLink(node.url, docPathOf(ctx.fileURL), BASE));
  },
  definition(node, ctx) {
    ctx.setField(node, 'url', rewriteLink(node.url, docPathOf(ctx.fileURL), BASE));
  },
});

/** The path, relative to `docs/`, of the document being compiled. */
export function docPathOf(fileURL: URL | undefined): string {
  if (fileURL === undefined) {
    throw new Error('The document being compiled has no file address');
  }
  return posix.relative(DOCS_ROOT, fileURLToPath(fileURL));
}
