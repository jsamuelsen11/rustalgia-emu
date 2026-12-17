# Documentation

## Purpose

This folder holds everything Rustalgia knows and has decided.
AI agents write the documents; the owner reviews and approves them.

## Layout

| Folder | Holds | Guide |
|---|---|---|
| `roadmap/` | What we plan to do, and in what order | [roadmap/README.md](roadmap/README.md) |
| `glossary/` | What the documents mean by their terms of art | [glossary/README.md](glossary/README.md) |
| `research/` | The conventions that every research note follows | [research/README.md](research/README.md) |
| `research/topics/<subject>/` | Topic studies, grouped by subject | [research/topics/README.md](research/topics/README.md) |
| `research/emulators/<maker>/` | Studies of existing emulators, grouped by maker | [research/emulators/README.md](research/emulators/README.md) |
| `research/spikes/` | Reports on throwaway experiments | [research/spikes/README.md](research/spikes/README.md) |
| `requirements/` | One requirement per file | |
| `adr/` | Architecture decision records | [adr/README.md](adr/README.md) |
| `architecture/` | The whole system in one place: an overview of the ADRs | [architecture/README.md](architecture/README.md) |
| `playbooks/` | The steps for tasks that are done more than once | |
| `designs/` | Designs for work on the repository itself: what to build and why | [designs/README.md](designs/README.md) |
| `plans/` | Implementation plans that carry out a design | [plans/README.md](plans/README.md) |
| `assets/` | Images used by the README and the documents | |

A folder gets a guide when its first document is added.
The guide is the way into the folder: it lists the documents or the subfolders that the folder holds.

Every document type has a `_template.md` in its folder; a research note's template is in its kind folder,
such as `research/topics/`.
Copy it to start a new document; it explains each field and section and gives an example of each.

### Where a research note goes

Research notes are grouped by what they cover, not by phase or by the order they were written.
The [research guide](research/README.md#placement) holds the full rule; in short:

- The kind of note fixes the top folder: `research/topics/`, `research/emulators/`, or `research/spikes/`.
- A topic study goes in the subject folder for the question it answers: `policy/`, `systems/<maker>/`, `techniques/`,
  `hosts/`, `rust-stack/`, or `synthesis/`.
  An emulator study goes in its maker's folder, or in `multi-system/`.
- A note that spans subjects has one home, and the other subject's guide links to it.
- The phase 6 notes, R6-01 to R6-05, go in `research/topics/synthesis/`.
- A new subject folder needs three or more notes, and a guide in the same change.
  It takes the structure contract of its kind folder.
- A folder is meant to hold at most 20 notes, and the limit never stops work: file the note,
  and open a task issue that proposes the split.
  Do not restructure folders during other work.

## Conventions

### Structure contracts

Every document under `docs/` must match the structure contract for its type.
A contract fixes the folder, the filename pattern, the frontmatter fields, and the order of the sections.
The contracts live in `.config/mdschema/`, and `mise run lint:contracts` checks them.
`docs/designs/` and `docs/plans/` are exempt, apart from their guides.

### Status

Every document type uses the same words for the same states.

| Status | Meaning | Who sets it |
|---|---|---|
| `draft` | Being written or awaiting review. Do not rely on it. | The author |
| `approved` | The owner has reviewed and accepted it. It is the current truth. | The owner, by merging |
| `provisional` | Accepted and safe to build on, but to be confirmed by named later work. | The owner, by merging |
| `rejected` | Considered and turned down. Kept so the question is not reopened blindly. | The owner |
| `completed` | The work it describes is finished. | The author, when the last item is done |
| `superseded` | Replaced by a newer document, which it links to. | The author of the replacement |
| `retired` | No longer applies, and nothing replaces it. | The owner |

Which statuses a type may use:

| Type | `draft` | `approved` | `provisional` | `rejected` | `completed` | `superseded` | `retired` |
|---|---|---|---|---|---|---|---|
| Research note | yes | yes | yes | | | yes | |
| Requirement | yes | yes | yes | yes | | yes | yes |
| ADR | yes | yes | yes | yes | | yes | yes |
| Roadmap | yes | yes | | | yes | yes | |
| Glossary | yes | yes | | | | | |
| Playbook | yes | yes | | | | yes | yes |
| Architecture overview | yes | yes | | | | | |

A document moves forward only: `draft` to `approved`, then to an end state.
A `provisional` document sits between the two: it names, in its own text, the later work that will confirm it,
and it becomes `approved` once that work confirms it, or `superseded` or `rejected` if that work changes it.
It may be relied on meanwhile, and a roadmap counts it as done.
An approved document that needs a material change is replaced by a new one, and the old one becomes `superseded`.
Small corrections to an approved document are made in place.
The glossary, the playbooks, and the architecture overviews are the exceptions: each is edited in place,
as terms are added, as a task's steps change, or as an ADR changes the picture,
and the owner approves each change by merging.

### Dates

The `date` field is the day the document was last given its current status, written as `YYYY-MM-DD`.
For the glossary, a playbook, and an architecture overview, which are edited in place, it is the day of the last change.
