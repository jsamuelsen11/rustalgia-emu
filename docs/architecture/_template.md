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
A statement that an ADR or research note decides links to it.
A statement that none covers needs no link, and must not read as a decision.
A choice that is hard to reverse is an ADR; the overview links to it.

Three rules hold in every section:

- **Every mention of an ADR is a link to it,** so a reader can open it without searching.
  The examples below show the form; the contract fails a mention that is not a link.
  Link where an ADR decides the point, and do not add links for their own sake.
- **No code.**
  An overview holds no listings, snippets, signatures, or names of types and functions.
  It says what a part is for; the code says how, and a document that repeats the code goes stale with every change.
  Where a reader needs that detail, link to the interface specification or to the folder that holds the code.
  A fenced block is a Mermaid diagram, or plain text marked `text`, such as a folder layout or a sample of output.
  The contract fails a block in any other language.
- **A diagram that needs a key has one, outside the diagram.**
  A diagram needs a key when it gives meaning to a colour, an arrow style, or a shape.
  Put the key straight after the diagram, as a small table or as a Mermaid block of its own,
  and never inside the diagram's own block, where it changes how the diagram is laid out.
  A diagram with one kind of box and one kind of arrow needs none.

To use this template:

1. Copy this file to `docs/architecture/<name>.md`.
   The overview of the whole system is `overview.md`; an overview of one part is named for that part.
2. Fill in the frontmatter.
   No other fields are allowed.
3. Replace the guidance in every section with your content.
   Keep the headings and their order.
4. Delete everything between the title and the "Contents" heading.
   Keep the "Contents" section.
   `mise run fmt` writes its list from the headings, so never edit the list by hand.
5. Run `mise run check`.

| Field | Rule |
|---|---|
| `title` | What the overview covers. The same text as the heading above. |
| `status` | `draft` until the owner first approves it; then `approved`, with each change approved by merging. |
| `date` | The day the overview last changed, as `YYYY-MM-DD`. |

The status values, and who sets each one, are defined under "Status" in `docs/README.md`.

An overview is a living document: it is edited in place, by the process under "Living documents" in `docs/README.md`.
A pull request that makes a statement in it untrue updates it in the same change;
most often that is an ADR that is added, replaced, or changes status.
Each change sets `date` and adds a line to "Change log".

## Contents

<!-- toc -->
- [Scope](#scope)
- [Overview diagram](#overview-diagram)
- [Diagram parts](#diagram-parts)
  - [Session](#session)
- [Rules](#rules)
- [Walk-throughs](#walk-throughs)
  - [One frame, from a button press to the screen](#one-frame-from-a-button-press-to-the-screen)
- [Decisions](#decisions)
- [Change log](#change-log)
<!-- tocstop -->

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
> - A **core** is one emulated console ([ADR 0009][adr9]).

## Overview diagram

**Purpose:** give the one picture a reader keeps in their head.

**Write:**

- A Mermaid diagram of every part the overview covers and how the parts relate.
  Label each box with the part's job in a few plain words.
- A key, where the diagram needs one, as the rule above describes.
- Bullets that help the reader read the diagram: what it shows at a high level, anything important,
  and anything that is not obvious.
  Do not explain what the diagram already makes plain.
- A further diagram, under a sub-heading of its own, where one picture cannot carry the topic:
  for example the parts at rest in one and the flow of data in another.

**Leave out:** anything the ADRs do not fix.
Draw the same arrows as the ADR that fixes them, and no others.

**Length:** one diagram where one is enough, each with one to fifteen bullets.
A simple diagram may need one; use more only when the diagram is complex.
The contract fails a document with no Mermaid diagram in this section.

**Example:**

```mermaid
flowchart BT
  Systems["Systems: one core for each console"]
  Processors["Processors: the chips that run a game's code"]
  Session["Session: states, rewind, replays, and netplay"]
  Contract["Contract: the shared vocabulary"]
  Systems --> Processors
  Systems -.-> Contract
  Processors -.-> Contract
  Session -.-> Contract
```

| Arrow | Means |
|---|---|
| Solid | May depend on |
| Dotted | Depends on the Contract |

> - Session never names a console; it reaches a core only through the Contract ([ADR 0021][adr21]).

## Diagram parts

**Purpose:** say what each part is for, in words a newcomer can repeat, and where it stops.

**Write:** one third-level heading for each part, in the order of the diagram.
In the overview of the whole system the parts are the modules.
Each entry holds:

- The part's job, in one to three sentences.
- `**Example:**` one thing that lives there.
- `**Does not:**` one thing a reader might expect to find there that belongs to another part, as a rule an ADR states.
  It marks the part's edge: two neighbours are told apart by what each leaves to the other.
- `**Decided by:**` the ADRs that fix it, each as a link.
  Leave the line out for a part that no ADR covers.
- A diagram of the part's inside, where it helps.

**Leave out:** crate names, library picks, and detail for one console.

**Length:** five to twelve lines for each part.
The contract fails an entry that lacks an "Example" or a "Does not" line, and a "Decided by" line that holds no link.
This section holds only the entries, so in a real overview nothing sits between its heading and the first part.

### Session

What a player can do with a running game on any console: save states, rewind, replays, and netplay ([ADR 0021][adr21]).
Each is written once, against the Contract.

**Example:** rewind, which keeps snapshots of the core ([ADR 0011][adr11]).

**Does not:** name a console; it reaches a core only through the Contract ([ADR 0021][adr21]).

**Decided by:** [ADR 0021][adr21] and [ADR 0011][adr11].

## Rules

**Purpose:** collect the rules that belong to no single part, so a reader meets them once.

**Write:** one bullet for each rule: the rule in bold, in plain words, then the ADR that holds it.

**Leave out:** the rule's reasons and its exceptions; the ADR holds those.

**Length:** one line for each rule, two at most.

**Example:**

> - **One thread owns a machine's state** ([ADR 0010][adr10]).

## Walk-throughs

**Purpose:** show the parts working together on tasks a reader already understands.

**Write:** one third-level heading for each task, each holding:

- A Mermaid diagram first: a sequence diagram for a task that happens at run time,
  a flowchart for a task that a person carries out.
  Add a second diagram where the task has two halves, such as saving and loading, and a key where one is needed.
- Bullets that explain the steps, each with its ADR where one fixes the step.
  A step that no ADR covers needs no link.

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

- The host runs a core until a target time ([ADR 0009][adr9]).
- The host owns the picture buffer, and the core fills it ([ADR 0009][adr9]).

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
> | Modules | Eleven, with listed dependencies | approved | [0021][adr21] |
> | Host layering | One library, thin phone shells, one desktop frontend | provisional | [0018][adr18] |

## Change log

**Purpose:** record what has already changed in the overview, so a reader can see how current it is.
It is a history, not a list of changes to come.

**Write:** one bullet for each merged change, newest first: the date, what changed,
and the ADR or other change that caused it.
The first line records which ADRs the first version covers.

**Leave out:** corrections of wording, and anything a reader of the current text does not need.

**Length:** one line for each change.

**Example:**

> - 2026-12-18: host layering became approved ([ADR 0018][adr18]).
> - 2026-12-17: first version, covering ADRs 0007 to 0018.

[adr21]: ../adr/0021-divide-rustalgia-into-eleven-modules-with-a-shared-system-runtime-in-components.md
[adr9]: ../adr/0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr10]: ../adr/0010-count-each-machines-time-in-master-clock-ticks.md
[adr11]: ../adr/0011-capture-state-as-a-clone-in-memory-and-a-keyed-format-on-disk.md
[adr18]: ../adr/0018-put-one-rust-library-under-thin-phone-shells-and-one-desktop-frontend.md
