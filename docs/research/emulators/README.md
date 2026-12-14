# Emulator studies

## Purpose

An emulator study records what one existing emulator does, why it works, and what Rustalgia should learn from it.
It never copies the emulator's code.

## Layout

Studies are grouped by the maker of the systems an emulator covers.
The [research guide](../README.md#placement) says how to choose the folder.
This folder itself holds only this guide and the template.

| Folder | Holds | Guide |
|---|---|---|
| `nintendo/` | Emulators of Nintendo's systems | [nintendo/README.md](nintendo/README.md) |
| `sony/` | Emulators of Sony's systems | [sony/README.md](sony/README.md) |
| `sega/` | Emulators of Sega's systems | [sega/README.md](sega/README.md) |
| `multi-system/` | Emulators of more than one maker's systems, and frontends | [multi-system/README.md](multi-system/README.md) |

Each study is one item of the [research roadmap](../../roadmap/research.md) that asks for an emulator study.
Each study builds on the family survey for its system, under [topic studies](../topics/systems/README.md),
which records the emulator's licence, tier, closed parts, and hazards.

## Conventions

- Files are named `R<phase>-<nn>-<slug>.md`, and start from [`_template.md`](_template.md).
  The template stays in this folder; a new study is copied into its group folder.
- A new study is added to the table in its group's guide, in the same change.
- Every claim says how it was checked.
  A claim from memory is marked "(from memory)".
- The [research guide](../README.md#conventions) sets the rules for sources, claim markers, quoting,
  constants and tables, notation, and descriptions of algorithms.
- A study describes architecture at the level of its parts, in sentences, tables, and diagrams.
  It holds no code, no listings, and no pseudo-code.
- Sources are opened only as [ADR 0006](../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md) allows.
  A replacement BIOS, boot ROM, or other system software inside an emulator is closed, whatever the emulator's tier.
- Terms of art are used as the [glossary](../../glossary/terms.md) defines them.
- The status values are defined in [the documentation guide](../../README.md#status).
