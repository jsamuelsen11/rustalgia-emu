// Compile each MDX file given on the command line and report syntax errors as
// <file>:<line>:<column>: <message>. Exits 1 if any file failed.
import { readFileSync } from 'node:fs';
import { mdxToJs } from 'satteri';

let failed = false;

for (const file of process.argv.slice(2)) {
  try {
    mdxToJs(readFileSync(file, 'utf8'));
  } catch (error) {
    failed = true;
    // The engine's message starts with "<line>:<column>: "; keep that as the location.
    const text = (error instanceof Error ? error.message : String(error)).split('\n')[0] ?? '';
    const match = /^(\d+):(\d+): (.*)$/.exec(text);
    console.error(`${file}:${match?.[1] ?? 1}:${match?.[2] ?? 1}: ${match?.[3] ?? text}`);
  }
}

process.exit(failed ? 1 : 0);
