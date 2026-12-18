# Architecture

## Purpose

This folder shows Rustalgia's architecture as a whole.
An [ADR](../adr/README.md) records one decision and is not rewritten once approved, so none can hold the whole picture.
An overview holds it: a diagram, each part in plain words, the rules, walk-throughs, and the decisions it rests on.
An overview explains the ADRs and decides nothing.

## Layout

| File | Holds |
|---|---|
| [overview.md](overview.md) | The whole system: the eleven modules, the rules they keep, and four walk-throughs |

An overview of one part of the system is a file of its own, named for the part.
Subfolders are allowed and follow the same contract.

## Conventions

- Files are named `<name>.md`, and start from [`_template.md`](_template.md).
- A statement that an ADR decides links to that ADR.
  What the ADRs leave open stays in the ADRs and is not listed here.
- If an overview and an ADR disagree, the ADR is right, and the overview is corrected.
- An overview holds no code; a fenced block is a Mermaid diagram or plain text.
- An overview is a living document, edited in place by the process in
  [the documentation guide](../README.md#living-documents).
  A pull request that makes a statement in it untrue updates it in the same change.
- The status values are defined in [the documentation guide](../README.md#status).
