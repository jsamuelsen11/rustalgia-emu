---
title: Enforce the engineering rules with required checks
status: approved
date: 2026-12-16
---

# Enforce the engineering rules with required checks

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [Rely on review, with the newest toolchain](#rely-on-review-with-the-newest-toolchain)
  - [Gates on code and advisories, without audits](#gates-on-code-and-advisories-without-audits)
  - [Gates on code, and a named reader for every new dependency](#gates-on-code-and-a-named-reader-for-every-new-dependency)
- [Decision](#decision)
  - [The gates](#the-gates)
  - [Unsafe code](#unsafe-code)
  - [Dependencies](#dependencies)
  - [Toolchain](#toolchain)
  - [The test gate](#the-test-gate)
  - [Two points handed here](#two-points-handed-here)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

Some rules cannot belong to one module: where unsafe code may sit, which dependencies may enter,
which compiler builds the project, and which tests must pass before a change merges.
They bind the first `Cargo.toml`, so they are decided before any code exists ([`R6-03`][r603-c9]).
Agents write most of this project's code ([`R4-13`][r413-agent]),
and the lint gate is the one check that does not depend on a reviewer noticing ([`R4-13`][r413-rec]).

[`R6-03`][r603-c9]'s ninth candidate says the one-decision rule may split it into three ADRs:
dependencies and unsafe code, the test gate, and panics.
This ADR keeps the first two together, because one decision covers both, that a rule is held by a check;
panics have options of their own and are the next ADR.
The panic items that [ADR 0009][adr9] and [ADR 0011][adr11] left to the engineering rules pass to it.

Constraints:

- None of the supply-chain tools read catches malicious build-time code,
  and agents invent crate names ([`R4-13`][r413-rec]).
- Miri checks one execution and lacks most foreign interfaces, so it never reaches the iOS, Android, JNI,
  or libretro boundaries (inference, in [`R4-13`][r413-tools]).
- The Linux builders that matter trail stable Rust by one or two releases ([`R4-13`][r413-rec]).
- [ADR 0007][adr7]'s safe decoder drops the raw-pointer bus from the list of crates that need unsafe code,
  unless a core's benchmark brings it back.
- In R5-05's run, timeouts took 80% of the run time at a budget of ten emulated seconds ([`R5-05`][s505-imp]).
- GitHub counts a skipped required check as passed (inference, in [`R4-10`][r410-gate]).
- [`R6-04`][r604-imp] gives seeds A-25 to A-32 to the engineering rules ([`R6-04`][r604-arch]).
  A-25 to A-30 are this ADR's, with Q-01 and Q-02 on the test manifest ([`R6-04`][r604-qual]);
  A-31 and A-32 are the panic ADR's.

The owner settled four points and restated them on 2026-12-14 ([`R6-03`][r603-scope]).
This ADR records three ([`R6-03`][r603-c9]): Miri runs on every crate with raw pointers;
the test manifest gives each ROM a time budget; and cargo-deny is added with the first `Cargo.toml`.
The fourth, panics, goes to the next ADR.

Already decided, and not reopened here: the four core modules build without the standard library,
and CI checks the module map's dependencies
([ADR 0008][adr8]; [ADR 0009][adr9]);
the executable-memory crate is the only crate with unsafe code on code pages
([ADR 0013][adr13]);
no dependency may bring in decryption code
([ADR 0014][adr14]);
every firmware service ships with a test that runs without firmware
([ADR 0015][adr15]); and the licence is GPL-3.0-or-later ([ADR 0002][adr2]).

Handed to this ADR: the policy on unsafe code, and whether the no-std crates may allocate
([ADR 0013][adr13]); and what may be chosen at build time ([ADR 0012][adr12]).

Left to design: each tool's settings, the lint lists, the version numbers, the manifest's fields, the CI jobs,
and what nightly is used for.

## Options considered

[`R4-13`][r413-opt] weighed two options under each of three headings.
They are grouped here into three policies; the grouping is this ADR's.

### Rely on review, with the newest toolchain

- **What:** unsafe code allowed wherever a reviewer accepts it; advisory and licence checks only;
  the newest stable compiler, with no separate minimum.
- **For:** the least friction, one toolchain, and no exception crates.
- **Against:** the only gate on unsafe code is review, in a project where agents write the code;
  no one is recorded as having read a new crate; and today Flathub's extension and Debian sid cannot build at all
  (calculated, in R4-13).
- **Evidence:** dust and rustboyadvance-ng have no stated rule for unsafe code,
  and jgenesis follows the newest stable ([`R4-13`][r413-opt]).

### Gates on code and advisories, without audits

- **What:** unsafe code forbidden outside named crates; a pinned compiler and a declared minimum;
  cargo-deny on every pull request; no record of who read a crate.
- **For:** the advisory and licence checks are cheap and mature.
- **Against:** they catch only reported advisories,
  and nothing stops an invented or look-alike crate name that is not yet reported.
- **Evidence:** TetaNES runs cargo-deny weekly and on each pull request ([`R4-13`][r413-opt]).

### Gates on code, and a named reader for every new dependency

- **What:** the option above, plus cargo-vet with imported audits; a crate no import covers needs the owner's audit.
- **For:** every new crate has a named reader, which answers invented names and dependencies an agent adds.
- **Against:** audit work for each uncovered crate, and one more tool.
- **Evidence:** Firefox audits every vendored crate ([`R4-13`][r413-opt]).

## Decision

We will hold these rules by checks that a pull request must pass, never by review alone:
unsafe code only in named crates, every dependency locked and every new one read by a named person,
one pinned compiler with a declared minimum, and a test gate that needs no firmware.
The unsafe-code, dependency, and toolchain rules are [`R4-13`][r413-rec]'s recommendation;
the test gate is [`R2-15`][r215-rec]'s; and both come with the owner's three points, as [`R6-03`][r603-c9] carries them.

### The gates

```mermaid
flowchart LR
  pr[A pull request] --> code[Code: no unsafe outside the named crates; Miri and sanitisers on those]
  pr --> deps[Dependencies: locked, from an allowed source, checked by cargo-deny, each new crate read]
  pr --> tool[Toolchain: builds at the pinned compiler and at the minimum]
  pr --> tests[Tests: the firmware-free gate passes]
  pr --> adr[Every other check an ADR created]
  code --> merge[May merge]
  deps --> merge
  tool --> merge
  tests --> merge
  adr --> merge
```

- **Each is a required check: a failure blocks the merge.**
- **A check that was skipped counts as failed,** which needs a job that fails when its inputs did not run
  (inference, in [`R4-10`][r410-gate]).
- **Every check an ADR creates is a required check** (this ADR's line).
  So far these include the module map's dependency check ([ADR 0008][adr8]), the no-std build and the ban on host crates
  ([ADR 0009][adr9]), and the determinism tests ([ADR 0011][adr11]).

### Unsafe code

- **The workspace forbids unsafe code** outside named exception crates (A-25; [`R4-13`][r413-rec]).
- **The exception crates are:**
  - the C and libretro exports and the phone bridges, in Adapters ([`R4-13`][r413-imp]);
  - the crates of Engines, where only the executable-memory crate touches code pages
    ([ADR 0013][adr13]; that a recompiler crate is itself an exception is this ADR's reading of R4-08);
  - the safe wrapper around each C library that is bound, in the module that uses it ([`R4-13`][r413-imp]).
- **None sits in Contract, Processors, Components, or Systems.**
  Three candidates would: SIMD kernels, a raw-pointer bus that a core's benchmark brings back
  ([ADR 0007][adr7]), and a C library inside a core.
  Adding any exception crate is the owner's decision, named in its pull request (this ADR's line).
- **Each unsafe block carries its obligation in a comment beside it,**
  and each exception crate keeps its invariants in one module ([`R4-13`][r413-opt]).
- **Every crate with raw pointers runs under Miri** (the owner's point; A-26).
  Where Miri cannot reach a foreign interface, sanitisers carry the required check,
  and device tests add to it ([`R4-13`][r413-tools]).

### Dependencies

- **The lock file is committed, and every build uses it** ([`R4-13`][r413-imp]).
- **A dependency comes from crates.io, or from a git source pinned to a commit** (A-27).
  A patched crate is pinned so ([`R6-03`][r603-c9]).
- **cargo-deny runs on every pull request from the first `Cargo.toml`,** and on a schedule,
  so that a new advisory against an unchanged tree is seen (the owner's point; A-28; [`R4-13`][r413-imp]).
  It also carries [ADR 0009][adr9]'s ban on host crates and [ADR 0014][adr14]'s ban on ciphers.
- **Every new crate has a named reader:** cargo-vet with imported audits,
  and the owner audits what no import covers ([`R4-13`][r413-rec]).
  Each new crate name is confirmed by hand ([`R4-13`][r413-imp]).
- **An update waits out a cooldown before it is taken** ([`R4-13`][r413-rec]).
- **A C library is bound only where no Rust crate has the quality needed, and is reached from a frontend, not a core**
  ([`R4-04`][r404-rec]).
  An exception, such as a chip library inside a core, is the owner's decision.

### Toolchain

- **The workspace pins one exact stable compiler and declares one minimum Rust version,** and a job builds at
  that minimum (A-29).
- **The minimum follows a written rule:** the lowest of stable minus three, Debian sid, and the Flathub extension,
  never below what dependencies need ([`R4-13`][r413-opt]).
- **Nightly is used only by date** ([`R4-13`][r413-imp]).

### The test gate

- **A required test gate exists from the first core, and it needs no firmware** (A-30; [`R2-15`][r215-rec]).
- **No pull request may pass fewer tests of a suite than its pinned expected result** (Q-01).
- **A manifest records each suite,** with its oracle and its expected failures
  ([`R6-03`][r603-eng]; Q-02), and holds no unlicensed or closed suite ([`R4-10`][r410-rec]).
- **The manifest gives each ROM a budget of emulated time**
  (the owner's point), a little above the longest finishing test (inference, in [`R5-05`][s505-imp]).

### Two points handed here

- **The no-std crates may allocate.**
  They build with the allocation crate and nothing else of the standard library ([`R4-01`][r401-rec]).
  The allocator is the build's; it is not a host service a core calls (this ADR's reading).
  [ADR 0010][adr10]'s event queue still does not allocate,
  and a failed allocation aborts with no hook ([`R6-03`][r603-c9]).
- **A build feature chooses what a build contains, never how a core behaves.**
  Features select optional integrations
  and hardware ([`R4-01`][r401-rec]), systems, in each adapter ([`R4-12`][r412-rec]), and engines ([ADR 0013][adr13]).
  Accuracy levels and debug hooks are settings at run time
  or constant parameters, never features ([`R4-01`][r401-crates]).
  Cargo merges the features of everything built together, so a feature may only add (inference, there).

### Why

- The lint gate fails a build; a rule kept by review depends on someone noticing ([`R4-13`][r413-rec]).
  This ADR extends that reasoning to the other gates.
- A named reader is the one control that answers both malicious build-time code
  and invented crate names ([`R4-13`][r413-rec]).
- A pinned compiler gives the same build on every machine,
  and a declared minimum keeps the Linux builders able to build from source ([`R4-13`][r413-opt]).

Revisit this if the audit backlog stops a needed dependency for longer than the work it would save,
or if a core needs unsafe code that no exception crate can hold.

## Consequences

- Easier: a core crate's freedom from unsafe code is checked on every build, though not its dependencies'.
- Easier: a new crate cannot enter without a named reader, and a new exception crate cannot enter without the owner.
- Harder: a hot path that wants a raw pointer has to live in its own crate, with the owner's approval.
- Harder: each new dependency costs an audit or an import, so the dependency list grows slowly.
- Given up: features newer than the declared minimum, until it rises.
- Work created: the requirement files for A-25 to A-30, Q-01, and Q-02, and new requirements for the rules with no seed:
  the named reader, the C-library rule, the minimum's rule, allocation, and build features.
- Work created: the tools' configuration under `.config/` and the jobs under `.github/`,
  each called out in its pull request; pull request fields for new unsafe code and new crates;
  and sanitiser jobs for the crates Miri cannot reach.
- Risk: imported audits cover too few crates, and the owner's audits become the bottleneck.
  Sign: a pull request waits on an audit for more than a week.
- Risk: a new unsafe block inside an exception crate passes the lint, since the crate is already excepted.
  Sign: an unsafe block that no pull request named.

[adr2]: 0002-license-under-gpl-3-0-or-later.md
[adr7]: 0007-decode-fixed-memory-maps-with-a-matched-decoder.md
[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr9]: 0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr10]: 0010-count-each-machines-time-in-master-clock-ticks.md
[adr11]: 0011-capture-state-as-a-clone-in-memory-and-a-keyed-format-on-disk.md
[adr12]: 0012-declare-settings-in-each-module-and-store-them-in-the-host-library.md
[adr13]: 0013-give-every-processor-an-interpreter-and-one-seam-for-other-engines.md
[adr14]: 0014-accept-only-unencrypted-or-decrypted-games-and-hold-no-keys.md
[adr15]: 0015-boot-every-system-through-one-firmware-interface-and-ship-no-makers-firmware.md
[r215-rec]: ../research/topics/techniques/R2-15-verifying-accuracy.md#recommendation
[r401-crates]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md#crates-features-and-targets
[r401-rec]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md#recommendation
[r404-rec]: ../research/topics/rust-stack/R4-04-rust-with-c-and-cpp.md#recommendation
[r410-gate]: ../research/topics/rust-stack/R4-10-testing.md#what-gates-a-merge
[r410-rec]: ../research/topics/rust-stack/R4-10-testing.md#recommendation
[r412-rec]: ../research/topics/rust-stack/R4-12-workspace-and-releases.md#recommendation
[r413-tools]: ../research/topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md#tools-that-check-unsafe-code
[r413-agent]: ../research/topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md#agent-written-code
[r413-opt]: ../research/topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md#options-and-trade-offs
[r413-rec]: ../research/topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md#recommendation
[r413-imp]: ../research/topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md#implications-for-rustalgia
[r603-scope]: ../research/topics/synthesis/R6-03-early-decisions.md#scope
[r603-eng]: ../research/topics/synthesis/R6-03-early-decisions.md#engineering-rules
[r603-c9]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-9-engineering-rules
[r604-qual]: ../research/topics/synthesis/R6-04-seed-requirements.md#quality
[r604-arch]: ../research/topics/synthesis/R6-04-seed-requirements.md#architecture-rules
[r604-imp]: ../research/topics/synthesis/R6-04-seed-requirements.md#implications-for-rustalgia
[s505-imp]: ../research/spikes/R5-05-headless-test-rom-runner.md#implications-for-rustalgia
