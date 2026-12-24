/** Rewrites links between documents, written for GitHub's file view, into the site's page addresses. */
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slug } from 'github-slugger';
import { defineMdastPlugin } from 'satteri';
import { DOCS_URL } from './docs-source';
import { isPage, routeFor } from './routes';

/** The prefix the site is served under; `astro.config.ts` reads it from here. */
export const BASE = '/rustalgia-emu';

/** Where the repository lives on GitHub: the target of links to files that have no page, and of "view source". */
export const REPOSITORY = 'https://github.com/jsamuelsen11/rustalgia-emu';

const DOCS_ROOT = fileURLToPath(DOCS_URL);
const EXTENSION = /\.(?:md|mdx)$/i;
const SCHEME = /^(?:[a-z][a-z0-9+.-]*:|\/)/i;

function onGitHub(repoPath: string, rest: string): string {
  return `${REPOSITORY}/blob/main/${repoPath}${rest}`;
}

/**
 * A link's fragment, spelled as the site's heading ids are. Astro makes each id with github-slugger, which drops
 * a character such as the superscript two in "CD-ROM²"; a link written for GitHub's file view keeps it, so the
 * link would point at no heading. A fragment that is already plain lower case is returned as it is.
 */
function anchorOf(fragment: string): string {
  if (fragment === '' || /^[a-z0-9_-]*$/.test(fragment)) {
    return fragment;
  }
  try {
    return slug(decodeURIComponent(fragment));
  } catch {
    return fragment;
  }
}

/** A link target with its fragment, if any, passed through `anchorOf`. */
function withAnchor(url: string): string {
  const hash = url.indexOf('#');
  return hash === -1 ? url : `${url.slice(0, hash + 1)}${anchorOf(url.slice(hash + 1))}`;
}

/**
 * The address a link should have on the site. `fromDocPath` is the document holding the link, relative to `docs/`.
 * A link to a document becomes its page; a link to a template or to a file outside `docs/` goes to GitHub;
 * anything else (anchors, absolute addresses, other files in `docs/`) is returned as given.
 */
export function rewriteLink(url: string, fromDocPath: string, base: string): string {
  if (url.startsWith('#')) {
    return withAnchor(url);
  }
  if (SCHEME.test(url)) {
    return url;
  }
  const cut = url.search(/[#?]/);
  const path = cut === -1 ? url : url.slice(0, cut);
  const rest = cut === -1 ? '' : withAnchor(url.slice(cut));
  const target = posix.join(posix.dirname(fromDocPath), path);
  if (target.startsWith('../')) {
    return onGitHub(posix.join('docs', target), cut === -1 ? '' : url.slice(cut));
  }
  if (!EXTENSION.test(target)) {
    return url;
  }
  return isPage(target)
    ? `${base}/${routeFor(target)}${rest}`
    : onGitHub(`docs/${target}`, cut === -1 ? '' : url.slice(cut));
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

function docPathOf(fileURL: URL | undefined): string {
  if (fileURL === undefined) {
    throw new Error('doc-links: the document has no file address');
  }
  return posix.relative(DOCS_ROOT, fileURLToPath(fileURL));
}
