# Spike reports

## Purpose

A spike report records a small, throwaway experiment that answers a question reading cannot: what was built,
how it was run, and what was measured, so that nobody has to run it again.

## Layout

One file for each item of the [research roadmap](../../roadmap/research.md) that asks for a spike, named for the item.
The roadmap lists the spikes; this guide does not repeat the list.
The reports sit in this folder without subfolders.
When the folder is split, it takes the subject names of the [topic studies](../topics/README.md),
as the [research guide](../README.md#placement) says.

## Conventions

- Files are named `R<phase>-<nn>-<slug>.md`, and start from [`_template.md`](_template.md).
- The question and what would count as each answer are written before the experiment runs.
- The Method section records the machine, the toolchain, the exact commands, the hash of the lock file,
  where the throwaway code is kept, and when it will be deleted.
- Spike code is never merged into the product and is not kept in this repository.
  Rustalgia's code is written later from the reports, never copied or ported from a spike or from any project.
- A spike uses only freely licensed test content,
  opened as [ADR 0006](../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md) allows.
- A measurement names the machine, the commit or lock file, and the date, and is marked "(tested locally)".
- A spike that needs hardware this machine lacks runs every part it can,
  writes the rest as exact steps under "Run on owner hardware" inside its Method section, and stays a draft;
  its roadmap item stays unticked until the owner's run is recorded.
- The [research guide](../README.md#conventions) sets the rules for sources, claim markers, quoting, tables, notation,
  and descriptions of algorithms.
  A report holds no code: a code block holds only a command and its output, a path, or configuration.
- Commands go in a `shell` block, and commands shown with their output in a `console` block.
  Each command runs as written: no placeholders, and repeats written as loops.
