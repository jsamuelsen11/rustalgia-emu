---
id: REQ-0000
title: Save the full machine state at any moment
category: features
subcategory: states-and-saves
seeds: [F-01]
level: high
priority: must
status: draft
date: 2026-11-17
---

# Save the full machine state at any moment

This file is the template for a requirement.
A requirement states one thing Rustalgia must do or be, in a way that can be tested.
It is a living document: it is edited in place, by the process under "Living documents" in `docs/README.md`,
and each change sets `date` and adds a line to "Change log".
The example below is illustrative; it is not an accepted requirement.

To use this template:

1. Copy this file to `docs/requirements/<category>/<subcategory>/REQ-NNNN-<slug>.md`.
   The folders are named for the file's category and sub-category.
   If the sub-category's folder does not exist yet, make it, with a guide, as `docs/requirements/README.md` says.
   Add the file's row to the folder's guide.
   `NNNN` is the next unused four-digit number on `main`.
   `docs/requirements/README.md` holds the rules for ids, homes, links, and changes; read it first.
   The slug is a short form of the title in lower case with hyphens, such as `REQ-0001-save-state-any-moment.md`.
2. Fill in the frontmatter.
   No other fields are allowed, and `id` must match the filename.
3. Replace the guidance in every section with your content.
   Keep the headings and their order.
4. Delete everything between the title and the "Contents" heading.
   Keep the "Contents" section.
   `mise run fmt` writes its list from the headings, so never edit the list by hand.
5. Run `mise run check`.

| Field | Rule |
|---|---|
| `id` | `REQ-NNNN`, the same as the start of the filename. Never reused, even if the requirement is retired. |
| `title` | What the system does, starting with a verb. The same text as the heading above. |
| `category` | One of the nine categories, as `docs/requirements/README.md` gives it. The same as the category folder. |
| `subcategory` | One sub-category of that category, as the category's guide gives it. The same as the file's folder. |
| `seeds` | Optional. The seeds of R6-04 the requirement comes from, such as `[F-01]`. Leave it out if none. |
| `level` | `high` for what a user or the project needs. `low` for a technical detail that serves a high one. |
| `priority` | `must`, `should`, or `could`, as defined below the table. |
| `status` | `draft` when you open the pull request. Only the owner sets any other value. |
| `date` | The day of the last change, as `YYYY-MM-DD`. |

The other status values, and who sets each one, are defined under "Status" in `docs/README.md`.

Priority values:

- `must`: the product fails without it.
- `should`: important, but a release can ship without it.
- `could`: wanted if it is cheap.

One requirement per file.
If the statement contains "and", it is probably two requirements.

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Dependencies](#dependencies)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

**Purpose:** say exactly what is required.

**Write:** one sentence in the form "Rustalgia must ...", "should ...", or "could ...", matching the priority.
State what happens, not how it is built.
Give a number wherever one applies.

**Leave out:** the reason, the design, and words that cannot be tested, such as `fast`, `robust`, or `user-friendly`.

**Length:** one sentence.
A second is allowed only to define a term.

**Example:**

> Rustalgia must be able to save the complete state of a running game within 50 milliseconds of a request,
> at any point during play, and restore it to continue with identical behaviour.

## Rationale

**Purpose:** let a later reader judge whether the requirement still holds.

**Write:**

- Who needs this, and what goes wrong without it.
- A last line that starts `Source:` and links what it rests on: research notes, roadmap items, other requirements,
  or the owner's decision, in words with its day, such as "the owner's decision of 2026-12-22".
  If no research note supports it, say so in the same line: "no research note; the project's judgement".
  Never an ADR, a guide, or a check: a requirement does not rest on them.

**Leave out:** how it will be built, and benefits that are not the reason for the requirement.

**Length:** two to four sentences, or a short list.

**Example:**

> A phone can suspend an app at any moment, and the player expects to resume where they stopped.
> Rewind and replaying recorded input for tests both depend on the same ability.
> Source: [R2-08](../research/topics/techniques/R2-08-save-states.md).

## Acceptance criteria

**Purpose:** define the tests that prove the requirement is met.

**Write:** a list where each item is one check with a pass or fail result.
Use the form "Given ..., when ..., then ...".
Cover the normal case, the limits, and at least one failure case.

**Leave out:** criteria that need judgement to assess, and steps that describe the implementation.

**Length:** three to seven items.
If you need more, the requirement is too large; split it.

**Example:**

> - Given a running game, when a save is requested, then a state is produced within 50 milliseconds.
> - Given a saved state, when it is restored and the same input is replayed, then every later frame is identical.
> - Given a state saved on one platform, when it is restored on another, then the game continues identically.
> - Given a damaged state file, when it is restored, then the game keeps running and the player is told why.

## Dependencies

**Purpose:** show what must exist first, and the `high` requirement this one serves.

**Write:** for a `low` requirement, first the one `high` requirement it serves.
Then the requirements this one depends on, each as a link with one line on why.
Never list the requirements that depend on this one, so that adding a requirement never edits another.
Where the `high` requirement has no file yet, name its seed instead.
Delete this section if there is nothing to list.

**Length:** one line for each link.

**Example:**

> - Needs `REQ-0003`, as a link to its file: emulation is deterministic for a given input.

## Notes

**Purpose:** hold what a reader needs that fits nowhere else.

**Write:** open questions, known limits, terms defined in the glossary, that a seed was rewritten as the need behind it,
and any ADR that also holds the rule.
Delete this section if it would be empty.

**Leave out:** design ideas.
They belong in an ADR.

**Length:** a few lines.

**Example:**

> - Open: whether the 50 millisecond limit can hold for systems with large memory.
> - "State" is defined in the glossary.

## Change log

**Purpose:** record what has already changed in the requirement, so a reader can see what it said before, and why.
It is a history, not a list of changes to come.

**Write:** one bullet for each merged change, newest first: the date, what changed, and what caused the change.
The last bullet records the first version.

**Leave out:** corrections of spelling and formatting.

**Length:** one line for each change.

**Example:**

> - 2027-03-02: the limit rose from 50 to 80 milliseconds, after the measurement on the first playable build.
> - 2026-12-21: first version.
