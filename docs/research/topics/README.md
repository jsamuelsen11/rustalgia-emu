# Topic studies

## Purpose

A topic study answers one research question about hardware, a technique, a platform, or policy.
It sets out the options and their trade-offs, and recommends one where a design choice remains.

## Layout

Notes are grouped by subject, one folder for each.
The [research guide](../README.md#placement) says how to choose the folder.
This folder itself holds only this guide and the template.

| Folder | Holds | Guide |
|---|---|---|
| `policy/` | Source rules, law, licensing, conventions, and provenance | [policy/README.md](policy/README.md) |
| `systems/` | Primers, catalogues, and family surveys, by maker | [systems/README.md](systems/README.md) |
| `techniques/` | How an emulator is built, whatever the system or host | [techniques/README.md](techniques/README.md) |
| `hosts/` | The platforms Rustalgia runs on, and what they share | [hosts/README.md](hosts/README.md) |
| `rust-stack/` | Rust, its libraries, and its tooling | [rust-stack/README.md](rust-stack/README.md) |
| `synthesis/` | Conclusions drawn across subjects, including phase 6 | [synthesis/README.md](synthesis/README.md) |

Each note is one item of the [research roadmap](../../roadmap/research.md) that asks for a topic study.
Each subject's guide lists its notes and the question each one answers.

## Conventions

- Files are named `R<phase>-<nn>-<slug>.md`, and start from [`_template.md`](_template.md).
  The template stays in this folder; a new note is copied into its subject folder.
- A new note is added to the table in its subject's guide, in the same change.
- Every claim says how it was checked.
  A claim from memory is marked "(from memory)".
- The [research guide](../README.md#conventions) sets the rules for sources, claim markers, quoting,
  constants and tables, notation, and descriptions of algorithms.
- Terms of art are used as the [glossary](../../glossary/terms.md) defines them.
- A note on law or policy says that it is not legal advice.
- Sources are opened only as [ADR 0001](../../adr/0001-restrict-reading-by-licence-tier.md) allows.
- The status values are defined in [the documentation guide](../../README.md#status).
