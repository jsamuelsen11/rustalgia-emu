---
title: Architecture overview
status: draft
date: 2026-12-17
---

# Architecture overview

This file is the template for an architecture overview.
An overview shows a whole system, or one whole part of it, in one place: its modules in plain words,
one diagram of how they fit together, walk-throughs of common tasks, and what is decided against what is still open.
It is for a reader who has not read the ADRs.
The examples below are illustrative, and are cut down from `overview.md`.

An overview decides nothing.
Every statement links to the ADR or research note it comes from, and where those are silent it says "not yet decided".
A choice that is hard to reverse is an ADR; the overview links to it.

To use this template:

1. Copy this file to `docs/architecture/<name>.md`.
   The first overview is `overview.md`; a second one covers one part of the system and is named for it.
2. Fill in the frontmatter.
   No other fields are allowed.
3. Replace the guidance in every section with your content.
   Keep the headings and their order.
4. Delete everything between the title and the first section heading.
5. Run `mise run check`.

| Field | Rule |
|---|---|
| `title` | What the overview covers. The same text as the heading above. |
| `status` | `draft` until the owner first approves it; then `approved`, with each change approved by merging. |
| `date` | The day the overview last changed, as `YYYY-MM-DD`. |

The status values, and who sets each one, are defined under "Status" in `docs/README.md`.

An overview is edited in place; it is not replaced by a new document.
A pull request that adds or replaces an ADR updates the overview in the same change, when the ADR changes the picture:
a module, an arrow, a rule, a walk-through, or a row of "Decided and open".

## Scope

**Purpose:** tell the reader what the overview covers, who it is for, and how far to trust it.

**Write:**

- What it shows, in one or two sentences.
- That it decides nothing, and that the ADRs win where the two disagree.
- The few words the reader needs before the first diagram, each with the ADR that defines it.

**Leave out:** history, and the reasons for any decision.

**Length:** one to three short paragraphs, and a short list of terms.

**Example:**

> This is the whole of Rustalgia's architecture in one place, for a reader who has not read the ADRs.
> It decides nothing; every statement links to the ADR it comes from.
>
> - A **core** is one emulated console (ADR 0009).

## The whole system

**Purpose:** give the one picture a reader keeps in their head.

**Write:**

- One Mermaid diagram of every module and how they relate.
  Label each box with the module's job in a few plain words.
- A short list that says how to read the diagram: what an arrow means, and what the groups are.

**Leave out:** a second diagram; anything the ADRs do not fix.
Draw the same arrows as the ADR that fixes them, and no others.

**Length:** one diagram and three to six bullets.
The contract fails a document with no Mermaid diagram in this section.

**Example:**

```mermaid
flowchart BT
  Systems["Systems: one core for each console"]
  Session["Session: states, rewind, replays, and netplay"]
  Contract["Contract: the shared vocabulary"]
  Systems -.-> Contract
  Session -.-> Contract
```

> - A dotted arrow is a dependency on the Contract (ADR 0008).
> - Session never names a console; it reaches a core only through the Contract (ADR 0008).

## The modules

**Purpose:** say what each module is for, in words a newcomer can repeat.

**Write:** one third-level heading for each module, in the order of the diagram, each holding:

- The module's job, in one to three sentences.
- `**Example:**` one thing that lives there.
- `**Never:**` one thing it never does, as a rule an ADR states.
- `**Decided by:**` the ADRs that fix it.

**Leave out:** crate names, library picks, and detail for one console.

**Length:** five to twelve lines for each module.
The contract fails an entry that lacks any of the three labelled lines.
This section holds only the entries, so in a real overview nothing sits between its heading and the first module.

### Session

What a player can do with a running game on any console: save states, rewind, replays, and netplay (ADR 0008).
Each is written once, against the Contract.

**Example:** rewind, which keeps snapshots of the core (ADR 0011).

**Never:** names a console (ADR 0008).

**Decided by:** ADR 0008 and ADR 0011.

## Rules for every module

**Purpose:** collect the rules that belong to no single module, so a reader meets them once.

**Write:** one bullet for each rule: the rule in bold, in plain words, then the ADR that holds it.

**Leave out:** the rule's reasons and its exceptions; the ADR holds those.

**Length:** one line for each rule, two at most.

**Example:**

> - **One thread owns a machine's state** (ADR 0010).

## Walk-throughs

**Purpose:** show the modules working together on tasks a reader already understands.

**Write:** one third-level heading for each task, each holding:

- A Mermaid diagram first: a sequence diagram for a task that happens at run time,
  a flowchart for a task that a person carries out.
- Bullets that give the ADR behind each step.
- A closing line that starts "Not yet decided:" for whatever the ADRs leave open in that task.

**Leave out:** exact calls and their order of arguments; those belong to an interface specification.
Steps a person follows belong in a playbook.

**Length:** one diagram of at most about fifteen messages, and three to ten bullets, for each task.
The contract fails a walk-through with no Mermaid diagram.
As with the modules, nothing sits between this section's heading and the first walk-through in a real overview.

### One frame, from a button press to the screen

```mermaid
sequenceDiagram
  participant Host as Host library
  participant Core
  Host->>Core: run until the frame ends
  Core->>Host: fills the picture buffer
  Core-->>Host: the time reached, and the events met
```

- The host runs a core until a target time (ADR 0009).

Not yet decided: which side opens the sound device on phones (ADR 0018).

## Decided and open

**Purpose:** let a reader see at a glance what can be built on and what cannot.

**Write:**

- A table of what is decided: the topic, the decision in a few words, the ADR's status, and a link to the ADR.
- A table of what is open: the question, what will settle it, and the ADR or note that says so.
- A closing paragraph for what the ADRs leave to design.

**Leave out:** a recommendation on anything open; the overview decides nothing.

**Length:** one row for each ADR, and one for each open question.
Keep cells short: a table row counts toward the line-length limit.

**Example:**

> | Topic | Decision | Status | ADR |
> |---|---|---|---|
> | Modules | Eleven, with listed dependencies | approved | 0008 |
>
> | Open | What settles it | Source |
> |---|---|---|
> | Two processors on one bus | The owner, by wave 3 | 0009 |
