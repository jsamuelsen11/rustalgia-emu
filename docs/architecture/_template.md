---
title: Architecture overview
status: draft
date: 2026-12-17
---

# Architecture overview

This file is the template for an architecture overview.
An overview shows a system, or one part of it, in one place: a picture of how its parts fit together,
each part in plain words, the rules they keep, walk-throughs of common tasks, and the decisions it rests on.
It is for a reader who has not read the ADRs.
The examples below are illustrative.

An overview decides nothing.
Every statement links to the ADR or research note it comes from.
A choice that is hard to reverse is an ADR; the overview links to it.

To use this template:

1. Copy this file to `docs/architecture/<name>.md`.
   The overview of the whole system is `overview.md`; an overview of one part is named for that part.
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

An overview is a living document: it is edited in place, by the process under "Living documents" in `docs/README.md`.
It changes when an ADR it rests on is added, replaced, or changes status, in the same pull request as that ADR.
Each change sets `date` and adds a line to "Changes".

## Scope

**Purpose:** tell the reader what the overview covers, who it is for, and how far to trust it.

**Write:**

- What it shows, in one or two sentences.
  For an overview of one part, say where that part sits in the whole, and link to `overview.md`.
- That it decides nothing, and that the ADRs win where the two disagree.
- The few words the reader needs before the first diagram, each with the ADR that defines it.

**Leave out:** history, and the reasons for any decision.

**Length:** one to three short paragraphs, and a short list of terms.

**Example:**

> This is the whole of Rustalgia's architecture in one place, for a reader who has not read the ADRs.
> It decides nothing; every statement links to the ADR it comes from.
>
> - A **core** is one emulated console (ADR 0009).

## The picture

**Purpose:** give the one picture a reader keeps in their head.

**Write:**

- A Mermaid diagram of every part the overview covers and how the parts relate.
  Label each box with the part's job in a few plain words.
- A short list that says how to read the diagram: what an arrow means, and what the groups are.
- A further diagram, under a sub-heading of its own, where one picture cannot carry the topic:
  for example the parts at rest in one and the flow of data in another.

**Leave out:** anything the ADRs do not fix.
Draw the same arrows as the ADR that fixes them, and no others.

**Length:** one diagram where one is enough, each with three to six bullets.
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

## The parts

**Purpose:** say what each part is for, in words a newcomer can repeat, and where it stops.

**Write:** one third-level heading for each part, in the order of the diagram.
In the overview of the whole system the parts are the modules.
Each entry holds:

- The part's job, in one to three sentences.
- `**Example:**` one thing that lives there.
- `**Does not:**` one thing a reader might expect to find there that belongs to another part, as a rule an ADR states.
  It marks the part's edge: two neighbours are told apart by what each leaves to the other.
- `**Decided by:**` the ADRs that fix it.
- A diagram of the part's inside, where it helps.

**Leave out:** crate names, library picks, and detail for one console.

**Length:** five to twelve lines for each part.
The contract fails an entry that lacks any of the three labelled lines.
This section holds only the entries, so in a real overview nothing sits between its heading and the first part.

### Session

What a player can do with a running game on any console: save states, rewind, replays, and netplay (ADR 0008).
Each is written once, against the Contract.

**Example:** rewind, which keeps snapshots of the core (ADR 0011).

**Does not:** name a console; it reaches a core only through the Contract (ADR 0008).

**Decided by:** ADR 0008 and ADR 0011.

## Rules

**Purpose:** collect the rules that belong to no single part, so a reader meets them once.

**Write:** one bullet for each rule: the rule in bold, in plain words, then the ADR that holds it.

**Leave out:** the rule's reasons and its exceptions; the ADR holds those.

**Length:** one line for each rule, two at most.

**Example:**

> - **One thread owns a machine's state** (ADR 0010).

## Walk-throughs

**Purpose:** show the parts working together on tasks a reader already understands.

**Write:** one third-level heading for each task, each holding:

- A Mermaid diagram first: a sequence diagram for a task that happens at run time,
  a flowchart for a task that a person carries out.
  Add a second diagram where the task has two halves, such as saving and loading.
- Bullets that give the ADR behind each step.
- Only steps an ADR fixes.
  Where a diagram cannot avoid a step that no ADR covers, a closing line that starts "No ADR covers:" names it,
  so that the diagram is not read as a decision.

**Leave out:** exact calls and their order of arguments; those belong to an interface specification.
Steps a person follows belong in a playbook.

**Length:** diagrams of at most about fifteen messages each, and three to ten bullets, for each task.
The contract fails a walk-through with no Mermaid diagram.
As with the parts, nothing sits between this section's heading and the first walk-through in a real overview.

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
- The host owns the picture buffer, and the core fills it (ADR 0009).

## Decisions

**Purpose:** list the decisions the overview rests on, so a reader knows what can be built on.

**Write:** one table with a row for each ADR the overview draws on: the topic, the decision in a few words,
the ADR's status, and a link to the ADR.

**Leave out:** anything that is not decided.
Open questions, plans, and work to come stay in the ADRs and the roadmaps, which say what will settle each;
a list of them here would go stale between ADRs and could be read as a promise.

**Length:** one row for each ADR.
Keep cells short: a table row counts toward the line-length limit.

**Example:**

> | Topic | Decision | Status | ADR |
> |---|---|---|---|
> | Modules | Eleven, with listed dependencies | approved | 0008 |
> | Host layering | One library, thin phone shells, one desktop frontend | provisional | 0018 |

## Changes

**Purpose:** show how current the overview is, and what moved it.

**Write:** one bullet for each merged change, newest first: the date, what changed, and the ADR that caused it.
The first line records which ADRs the first version covers.

**Leave out:** corrections of wording, and anything a reader of the current text does not need.

**Length:** one line for each change.

**Example:**

> - 2026-12-20: Engines gained the lockstep test (ADR 0019).
> - 2026-12-17: first version, covering ADRs 0007 to 0018.
