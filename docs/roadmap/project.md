---
title: Project roadmap
status: approved
date: 2026-12-20
---

# Project roadmap

## Contents

<!-- toc -->
- [Goal](#goal)
- [Scope](#scope)
  - [How items work](#how-items-work)
- [Milestones](#milestones)
  - [Stage 0: research](#stage-0-research)
  - [Stage 1: requirements](#stage-1-requirements)
  - [Stage 2: architecture](#stage-2-architecture)
  - [Stage 3: planning](#stage-3-planning)
  - [Stage 4: foundation](#stage-4-foundation)
  - [Stage 5: build waves](#stage-5-build-waves)
  - [Stage 6: release](#stage-6-release)
- [Out of scope](#out-of-scope)
- [Risks and open questions](#risks-and-open-questions)
<!-- tocstop -->

## Goal

Rustalgia goes from an idea to a released emulator by seven stages, each started only when what it depends on is done.
This roadmap is finished when the first public release has shipped
and every build wave of the development roadmap is done.
It matters because work done out of order is guesswork: a design with no requirement behind it,
or a plan for code whose architecture is not settled.

## Scope

- The stages of the whole project, in order: research, requirements, architecture, planning, foundation, build waves,
  and release.
- What each stage produces, and what must be true before the next one starts.
- Where work that is already done belongs.

Three words are kept apart.
A **stage** is a step of this roadmap.
A **phase** is a step inside one stage's own roadmap, such as phase 6 of the research roadmap.
A **wave** is a group of consoles built together, in the order [R6-01][r601] gives,
which is a target until the development roadmap confirms it.

### How items work

- Each stage has a roadmap of its own, which holds the detailed work.
  This roadmap holds only what opens and closes each stage.
- An item produces a document or a milestone: a stage's roadmap, an approved set of documents, a build that runs,
  or a release.
- An item is done when its output is merged with the status its type requires, or when the build or release exists.
  The same pull request ticks the item here.
- An item starts only when the items it depends on are done.
- Work found to belong to a later stage is recorded as an issue and waits for that stage.
- Stages 0 to 4 happen once.
  Stage 5 repeats for each wave, and stage 6 for each release.

## Milestones

### Stage 0: research

Done when the research roadmap is completed.

- [x] **P0-01** The [research roadmap](research.md) is `completed`:
      what it takes to build Rustalgia is known well enough to write requirements without guessing.

### Stage 1: requirements

Done when the owner has approved the set of requirements, and has decided what the first public release must include.

- [x] **P1-01** A requirements roadmap, `docs/roadmap/requirements.md`, is approved:
      it orders the seed requirements of [R6-04][r604] and anything they lack.
      Depends on P0-01.
- [ ] **P1-02** The requirements roadmap is `completed`:
      every requirement that can be written now is a file in `docs/requirements/`, approved or provisional,
      and each one left for later is listed there with what brings it back.
      Depends on P1-01.
- [ ] **P1-03** The owner has decided what the first public release must include: its consoles, platforms, and features,
      in an ADR that names the requirements the release must meet.
      Depends on P1-02.

### Stage 2: architecture

Done when every requirement is covered by a decision that applies to the whole system, or is marked as left to a wave.

- [ ] **P2-01** [ADRs 0007 to 0020](../adr/README.md)
      and the [architecture overview](../architecture/overview.md) are checked against the approved requirements,
      and any that does not fit is replaced or corrected.
      Depends on P1-02.
- [ ] **P2-02** An architecture roadmap, `docs/roadmap/architecture.md`, is approved:
      it orders the decisions and interface specifications still to write.
      Depends on P2-01.
- [ ] **P2-03** The architecture roadmap is `completed`.
      Depends on P2-02.

### Stage 3: planning

Done when the owner has approved a plan that says what is built, and in what order.

- [ ] **P3-01** A development roadmap, `docs/roadmap/development.md`, is approved: the foundation work,
      the waves and what each contains, and what each must pass.
      Depends on P1-03 and P2-03.

### Stage 4: foundation

Done when one console is playable from end to end on one platform.

- [ ] **P4-01** The workspace exists, with the required checks of [ADR 0016][adr16] running on every pull request.
      Depends on P3-01.
- [ ] **P4-02** The first playable build runs: one console, on one platform, through every module.
      Depends on P4-01.

### Stage 5: build waves

Done when every wave of the development roadmap is done.
For each wave the work is the same: design its consoles, build them, and verify them against the requirements.

- [ ] **P5-01** Every wave of the development roadmap is designed, built, and verified against its requirements.
      Depends on P4-02.

### Stage 6: release

Done when the first public release has shipped.
A release does not wait for every wave: the first one needs only the waves that P1-03 names.

- [ ] **P6-01** A release roadmap, `docs/roadmap/release.md`, is approved: the stores, the packaging,
      and the checks before a release.
      Depends on P1-03 and P4-02.
- [ ] **P6-02** The first public release ships.
      Depends on P6-01, and on the waves of P5-01 that P1-03 names.

## Out of scope

- The detailed work of any stage.
  Each stage's own roadmap holds it.
- Decisions.
  Requirements, ADRs, and designs record them; this roadmap only orders the work that produces them.
- The order of the consoles and what each wave contains.
  [R6-01][r601] proposes it, and the development roadmap confirms it.
- Dates and estimates.
  Order and dependencies carry the plan.
- Releases after the first.
  The release roadmap covers them.

## Risks and open questions

- **Architecture was written before requirements.**
  ADRs 0007 to 0020 and the overview exist already,
  by the owner's choice of 2026-12-15 to decide the hardest things to reverse first.
  P2-01 checks them against the requirements.
- **Work drifts ahead of its stage.**
  Three decisions and one document type were raised during architecture work and wait as issues: the graphics stack,
  the interface toolkit, touch layouts, and interface specifications.
  The rule under "How items work" sends such work to an issue.
- **A later stage shows an earlier one was wrong.**
  A requirement or an ADR is then changed by its own rules, and this roadmap's order stands.
- **The wave order is a target, not a commitment.**
  P3-01 confirms it once the requirements and the architecture show what a wave involves.
- **The project has one owner and no deadline, so a stage may never end.**
  Each stage has a "done when" line that the owner can check.
- Which stage holds the first phone build?
  [ADR 0018][adr18] stays provisional until it runs.
  P3-01 places it, in the foundation or in a wave.
- Does the foundation's console come from wave 1, and does the foundation count as part of that wave?
  P3-01 decides.

[adr16]: ../adr/0016-enforce-the-engineering-rules-with-required-checks.md
[adr18]: ../adr/0018-put-one-rust-library-under-thin-phone-shells-and-one-desktop-frontend.md
[r601]: ../research/topics/synthesis/R6-01-system-scope.md
[r604]: ../research/topics/synthesis/R6-04-seed-requirements.md
