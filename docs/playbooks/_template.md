---
title: Add a document type
status: draft
date: 2026-12-16
---

# Add a document type

This file is the template for a playbook.
A playbook gives the steps for a task that is done more than once, so that the next person, or agent,
does it the same way.
It says how to do the task; the reasons live in the ADRs and requirements it links to.
The examples below are illustrative and describe this repository's tooling.

To use this template:

1. Copy this file to `docs/playbooks/<slug>.md`.
   The slug is the title in lower case with hyphens, such as `add-a-document-type.md`.
2. Fill in the frontmatter.
   No other fields are allowed.
3. Replace the guidance in every section with your content.
   Keep the headings and their order.
   "Pitfalls" and "References" are optional; delete either if it would be empty.
4. Delete everything between the title and the "Contents" heading.
   Keep the "Contents" section.
   `mise run fmt` writes its list from the headings, so never edit the list by hand.
5. Run `mise run check`.

| Field | Rule |
|---|---|
| `title` | The task, as an instruction starting with a verb. The same text as the heading above. |
| `status` | `draft` until the owner first approves it; then `approved`, with each change approved by merging. |
| `date` | The day the playbook last changed, as `YYYY-MM-DD`. |

The other status values, and who sets each one, are defined under "Status" in `docs/README.md`.

A playbook is edited in place when the task changes; it is not replaced by a new document.
Write one only once the task has been done at least once: steps that nobody has followed are guesses.
If a step needs a decision that is hard to reverse, that decision is an ADR, and the step links to it.

## Contents

<!-- toc -->
- [When to use](#when-to-use)
- [Before you start](#before-you-start)
- [Steps](#steps)
- [Checks](#checks)
- [Pitfalls](#pitfalls)
- [References](#references)
<!-- tocstop -->

## When to use

**Purpose:** let a reader tell in a few seconds whether this is the playbook they need.

**Write:**

- The task, in one sentence.
- What triggers it.
- What the reader has at the end.
- The nearest task this playbook does not cover, and where that one is described.

**Leave out:** why the task is done this way; link to the ADR instead.

**Length:** two to four sentences.

**Example:**

> Use this when a document does not fit any existing type and more of its kind will follow.
> At the end, the new type has a folder, a template, and a structure contract that `mise run check` enforces.
> A second document of an existing type needs none of this: copy that type's `_template.md`.

## Before you start

**Purpose:** stop a reader from starting a task they cannot finish.

**Write:**

- What must already exist or be decided, each with a link.
- The access, tools, or files the steps need.
- The rules that bind the task, with the ADR or requirement that sets each.

**Leave out:** setup that every task in the repository needs, such as installing mise.

**Length:** two to six bullets.

**Example:**

> - The owner has agreed that the new type is needed.
> - You know the sections every document of the type will have, and which are optional.
> - A change under `.config/` is called out in the pull request, with its reason (`.claude/CLAUDE.md`, Rules).

## Steps

**Purpose:** take the reader from start to finish without a decision left to guess.

**Write:**

- Numbered steps, in the order they are done.
- One action for each step, starting with a verb, with the path or command it touches.
- How the reader can tell the step worked, where that is not obvious.
- A sub-heading for each stage when there are more than about ten steps.

**Leave out:** explanation longer than a line; alternatives that the reader has to choose between.

**Length:** as many steps as the task has.
If two readers could follow a step and end in different places, split it.

**Example:**

> 1. Write the contract as `.config/mdschema/<type>.yml`: the frontmatter fields, then the sections in order.
> 2. Add the folder to `contract_for` in `.config/mise/tasks/lint/contracts`,
>    once for the template and once for documents, and add the path to the message that lists valid locations.
> 3. Write `docs/<folder>/_template.md`, with guidance and an example for each section.
> 4. Add the type to the layout table and the status table in `docs/README.md`, and to the table in `README.md`.
> 5. Run `git add` on the new files, then `mise run check`.

## Checks

**Purpose:** let the reader prove the task is done, with something a reviewer can repeat.

**Write:**

- Each check as a command or an observation with a pass or fail result.
- What a failure most likely means.

**Leave out:** checks that `mise run check` already runs, unless one needs reading in a particular way.

**Length:** two to five bullets.

**Example:**

> - `mise run check` exits with 0.
> - A copy of the template with one section deleted fails `mise run lint:contracts`.
>   If it passes, the folder is missing from `contract_for`.
> - A file in the new folder with an unknown frontmatter field fails the same task.

## Pitfalls

**Purpose:** pass on the mistakes that have already been made once.

**Write:** each pitfall as what goes wrong, how it shows, and what to do instead.
Add one whenever the playbook is followed and something surprising happens.

**Leave out:** risks nobody has met.

**Length:** one to five bullets.
This section is optional.

**Example:**

> - A new file passes the line-length check until it is staged, because the check reads `git ls-files`.
>   Stage the file before running the checks.

## References

**Purpose:** point to the decisions and documents the steps rest on.

**Write:** a list of links, each with a few words on what it settles.

**Leave out:** anything already linked from a step.

**Length:** one to six bullets.
This section is optional.

**Example:**

> - `docs/README.md`, "Structure contracts": what a contract fixes.
> - `docs/designs/2026-11-16-docs-tooling-design.md`: why every check is a mise task.
