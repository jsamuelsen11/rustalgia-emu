# Architecture

## Purpose

This folder shows Rustalgia's architecture as a whole.
An [ADR](../adr/README.md) records one decision and is not rewritten once approved, so none can hold the whole picture.
An overview holds it: every module in plain words, how the modules fit together, and what is still open.
An overview explains the ADRs and decides nothing.

## Layout

| File | Holds |
|---|---|
| [overview.md](overview.md) | The whole system: the modules, the rules, walk-throughs, and what is decided and open |

## Conventions

- Files are named `<name>.md`, and start from [`_template.md`](_template.md).
- Every statement links to the ADR or research note it comes from.
  Where those are silent, the overview says "not yet decided".
- If an overview and an ADR disagree, the ADR is right, and the overview is corrected.
- An overview is edited in place and is not replaced by a new document.
  The owner approves each change by merging, and `date` is the day of the last change.
- A pull request that adds or replaces an ADR updates the overview in the same change, when the ADR changes the picture.
- The status values are defined in [the documentation guide](../README.md#status).
