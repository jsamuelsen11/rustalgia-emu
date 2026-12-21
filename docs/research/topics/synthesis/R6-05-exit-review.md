---
title: Exit review
roadmap_item: R6-05
status: approved
date: 2026-12-15
---

# Exit review

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the deferred items leave unknown](#what-the-deferred-items-leave-unknown)
  - [R6-02's floors that no run has checked](#r6-02s-floors-that-no-run-has-checked)
  - [Host layering on an iPhone](#host-layering-on-an-iphone)
  - [The notes' open questions, triaged](#the-notes-open-questions-triaged)
  - [The entries that block](#the-entries-that-block)
  - [What the triage changed](#what-the-triage-changed)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. ADRs lead, requirements beside them](#1-adrs-lead-requirements-beside-them)
  - [2. All ADRs first](#2-all-adrs-first)
  - [3. All requirements first](#3-all-requirements-first)
  - [4. Wait for the device runs](#4-wait-for-the-device-runs)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what the research still does not know,
and whether requirements and the nine candidate ADRs of [`R6-03`][r603-rec] can start.
It collects what the deferred items leave unknown, [`R6-02`][r602-rec]'s unmeasured floors,
R6-03's provisional host layering, and every "Open questions" entry left across the notes, 374 entries in 114 notes,
each checked against the later notes.

The answer is that both can start now.
No unknown would change the need a seed requirement of [`R6-04`][r604] states (inference):
four entries touch a check that R6-04 already marks as open, one of which could narrow A-01's "every host",
six touch only candidate 6, host layering, and one touches the dependency audits of candidate 9.
The other 363 entries are answered, matter only when a wave builds its system, or concern a system in no wave.

Three points matter most.
The owner decided on 2026-12-15 that the ADRs lead, in R6-03's order with host layering last and provisional,
while the requirements for features, quality, the interface, and legal limits are written beside them.
Every deferred run but R5-12 returns at a named milestone, with no hardware bought for the research.
And the phone and iPhone runs carry most of what blocks: candidate 6 and R6-04's phone floors and checks;
another 97 open entries matter in wave 1, answered by the pilot's own work or at a wave-1 milestone.
On this note's findings the owner also split I-10 by surface, made the Play Protect install a seed,
and set an emulator before a device for the television floors; R6-04 carries the changes.

## Scope

- Question: what does the research still not know, what would answer each unknown, and does it block requirements,
  the ADRs, or only a later wave?
- Covered: the deferred items of phase 5
  (the device runs of [`R5-01`][s501], [`R5-02`][s502], [`R5-07`][s507], and [`R5-09`][s509], and the items R5-06,
  R5-10, and R5-12); R6-02's floors; R6-03's candidate 6; R6-04's seeds whose checks need a machine the project lacks;
  and the "Open questions" section of every note under `docs/research/`.
  Writing the ADR and requirement files is left to the work this note recommends.
- Method: a synthesis of the repository's notes on `main` at commit `d239dc4`, on 2026-12-15.
  The open-question entries were extracted by script, 374 bullets in 114 notes,
  and triaged in four batches by independent gatherers,
  each of whom checked every entry against the later notes and named the section that answers it, the work that would,
  and what it blocks.
  The writer checked each entry marked as blocking against its source, and reclassified two (below).
  One verifier then checked this note against the cited notes.
  No outside source was opened, no repository was read, and nothing was built or run.
- A claim that restates one note has no marker; a count over the triage is marked "(counted)",
  and a judgement of what an answer would change is marked "(inference)".
- R6-04 is named by its seed identifiers, as this pull request amends it.

## Findings

### What the deferred items leave unknown

The owner deferred these on 2026-12-11 to 2026-12-13 ([roadmap, phase 5][ph5]).

| Item | What stays unknown | Steps written |
|---|---|---|
| R5-01 device runs | Compose on a phone; the SwiftUI app, never built; Rust frames in Apple's tools | [Yes][s501-hw] |
| R5-02 device runs | Each binding's cost on a phone and through Swift | [Yes][s502-hw] |
| R5-06 | Recorded input replayed on any host; identical frames across hosts | No report |
| R5-07 device runs | Engine speed and energy on phones; where the iPhone's interpreter line falls | [Yes][s507-hw] |
| R5-09 device runs | Both toolkits under TalkBack on a phone, and the whole iPhone build | [Yes][s509-hw] |
| R5-10 | Wall time and runner cost of a build of every target | No report |
| R5-12 | PS1 behaviour no clean source describes | No report |

- The laptop and emulator results of R5-01, R5-02, R5-07, and R5-09 stand in the meantime ([roadmap][ph5]).
- Each device report lists the steps for the owner's hardware: an arm64 Android phone for all four,
  and a Mac with an iPhone for R5-01, R5-07, and R5-09, and a Mac alone for R5-02's Swift side
  ([`R5-01`][s501-hw]; [`R5-02`][s502-hw]; [`R5-07`][s507-hw]; [`R5-09`][s509-hw]).
- R5-12's absence leaves the PS1 primer's questions on the processor, graphics, interrupts, sound,
  and memory cards open; [`R1-02`][p02-open] lists them,
  and the core is tested against ps1-tests' results meanwhile ([roadmap][ph5]).
- R6-03 puts the binding tools by the first playable build ([`R6-03`][r603-imp]),
  and R5-02's phone costs come only with a phone, so that choice rests on laptop costs until then (inference).

### R6-02's floors that no run has checked

[`R6-02`][r602-rec] sets floors whose checks need machines the project lacks; R6-04 carries them as seeds
(identifiers from its draft):

| Machine | Floors and checks | Milestone |
|---|---|---|
| Cortex-A76-class reference board | Speed for two classes (Q-04, Q-05); overlay (I-08) | For wave 1 |
| Low, mid, high phones | Phone speed (Q-06, Q-07), size (Q-15), battery (Q-16), startup (Q-17) | First phone build |
| Camera or photodiode rig | Added latency (Q-08) | First phone build |
| A 1 GB television | Memory (Q-12, Q-13) | Emulator first, then a device |

- R6-02's owner decisions name the board for wave 1, and phones
  and the rig with the first phone build ([`R6-02`][r602-rec]); no note names a television device to measure on
  (searched: R6-02, R3-12, and R4-11 for "television device", "1 GB device", and "Android TV device").
- R6-04 puts the overlay's cost on the board as its own inference;
  the web's memory floor (Q-14) needs no machine beyond the laptop's browser, so it is not listed.
- Until then, the instruction-count gate
  and the Game Boy core's laptop figures are the only targets checked ([`R6-02`][r602-rec]).

### Host layering on an iPhone

Six entries ask what candidate 6 needs from the phones; R5-01's device runs, Android and iPhone, answer four,
and CADisplayLink pacing and an overlay, which its written steps lack, are checked on Rustalgia's own first phone build,
as the owner decided on 2026-12-15 ([`R6-03`][r603-c6]; [`R5-01`][s501-open]):

- Whether a wgpu surface in SwiftUI and Compose presents at the display's rate without a copy ([`R3-09`][r309-open]).
- Whether an overlay can sit over a native shell without a frame copy or added latency ([`R3-10`][r310-open]).
- Whether SwiftUI or Compose can show a frame buffer the host owns without a copy ([`R2-10`][r210-open]).
- Whether the SwiftUI app draws, plays, and survives its life cycle,
  and Swift 6 accepts UniFFI's output ([`R5-01`][s501-open]).
- Whether CADisplayLink on the main thread paces better than the core's own timer ([`R5-01`][s501-open]).
- Whether the layering holds on an iPhone, and what the SwiftUI shell costs ([`R6-03`][r603-open]).

A "no" to any of the first four would move presentation from the shared library into the shell,
which changes candidate 6's split of services and nothing in candidates 1 to 5 (inference).

### The notes' open questions, triaged

Every entry was counted by what it blocks (counted):

| Blocks | Entries | What it means |
|---|---|---|
| Requirements | 4 | Touches a check R6-04 already marks as open |
| ADR, candidate 6 | 6 | Answered by R5-01's iPhone run, above |
| ADR, candidate 9 | 1 | The coverage of imported dependency audits |
| Wave 1 | 97 | Answered by the pilot's own work, or by a run at a wave-1 milestone |
| Waves 2 to 7 | 101 | Matters only when that wave's system is built |
| Out of plan | 53 | Concerns a system or feature in no wave |
| None | 112 | Answered (19), or about another project with no Rustalgia decision on it |

- Answered since: 19 entries: 8 by the phase 5 spikes, such as R5-04's measured hook and dispatch costs,
  R5-01's Android build checks, and R5-11's hour of fuzzing;
  3 by the emulator studies' scope notes on where projects keep keys; and the rest by surveys, technique notes,
  and this note's own count (counted).
- By wave, the later entries number 12 for wave 2, 41 for wave 3, 6 for wave 4, 21 for wave 5, 9 for wave 6,
  and 12 for wave 7 (counted).
  Wave 3 leads, as the wave that brings two processors on a bus, 3D, nesting, and MIPS
  ([`R6-01`][r601-rec]; the link to the count is an inference).
- By theme: performance on devices 76, legal and policy 71, tests and oracles 63, hardware behaviour 63,
  the Rust stack and tooling 35, hosts and stores 34, other 29, and project process 3 (counted).
- Hardware behaviour is the theme the project cannot close by reading: 63 entries,
  most needing tests on a console the project does not own,
  such as the N64 lock-out chip's answers to CIC-NUS-6105 games, the state an export Master System's BIOS leaves,
  and the PS2's vector-unit rounding ([`R2-12`][r212-open]; [`R1-19`][r119-open]); each waits for its wave,
  or for a system in no wave (inference).
- Many entries on other projects stay open because no reader session ran: R2-10,
  for one, used none ([`R2-10`][r210-scope]), and those entries feed no Rustalgia decision (inference).

### The entries that block

- **I-02, TalkBack:** how an Android touch overlay stays playable under TalkBack ([`R3-11`][r311-open]);
  R6-04 leaves I-02's Android route to be found, and R5-09's phone steps or an overlay test answer it.
- **I-03 and I-09, clipped text:** how CI finds clipped text in a drawn layer under a pseudolocale
  ([`R3-11`][r311-open]); a method chosen and tried on the first drawn interface answers it.
- **A-01, across hosts, twice:** whether a pure-Rust maths library gives the same bits on four hosts
  ([`R2-08`][r208-open]), and whether software-rendered frame hashes match across hosts ([`R2-15`][r215-open]).
  R2-15 pointed at R5-05, which ran on one host only, so R5-06's replay and R5-10's hosted runners now carry them.
  A mismatch would narrow A-01's "every host" for cores that use floating point (inference).
- **Candidate 6:** the six entries above.
- **Candidate 9:** how much of a likely dependency graph the nine imported audit sets cover ([`R4-13`][r413-open]).
  Low coverage would leave more crates for the owner to audit by hand,
  which weighs on cargo-vet's value but not on cargo-deny's (inference); a name count against the lock files answers it,
  once the eight audit repositories not yet in the [source register][register] are evaluated into it under ADR 0006.

None of these changes the need a seed states: each changes how or where a seed is checked,
or which shell owns presentation, and an A-01 mismatch would narrow its scope for floating-point cores (inference).
The I-10 conflict below may move one seed's milestone.

### What the triage changed

- **Reclassified as answered enough for R6-04's count rule:** R1-92 asks how many studied emulators offer slow motion
  and frame advance ([`R1-92`][r192-open]).
  Of the twelve popular emulators, the notes state slow motion and frame advance for one, RetroArch ([`R1-63`][r163]),
  and jgenesis, which is not among the twelve, records frame advance ([`R1-62`][r162]);
  Snes9x's 50 to 500 percent range is a Super FX clock modifier, not game speed ([`R1-51`][r151]),
  and the other studies are silent (searched: the twelve studies for "slow motion", "slowdown", "frame advance",
  "frame step", and "frame by frame").
  Silence cannot raise I-14 under R6-04's count rule, so I-14 stays `should` (inference).
- **Reclassified as not blocking:** R1-92 also asks
  which features users of the closed Android apps rely on ([`R1-92`][r192-open]).
  R6-04's count rule counts the twelve studied popular emulators,
  so an unstudied app cannot change a seed's priority (inference);
  the question stays open as product research before a release.
- **A conflict with I-10:** egui 0.38.0 has no bidirectional text ([`R5-09`][s509-res]),
  and R4-07 moves the overlay to Parley if egui's bidi work has not shipped
  when the first right-to-left translation arrives ([`R4-07`][r407-rec]).
  I-10 asked for right-to-left layout at the first playable build,
  which the drawn layer could not meet without that move (inference).
  The owner split it on 2026-12-15: the phone shells, which mirror natively, from the first phone build (I-10),
  and the drawn layer from the first right-to-left translation, R4-07's trigger (a new I-11).
- **A route with no item:** R3-06 proposed an install test of a sideloaded APK against Play Protect,
  and no roadmap item took it up ([`R3-06`][r306-open]).
  The owner made it a seed on 2026-12-15, Q-19, checked on a Play-certified phone before each Android release.
- **No television device:** no note named a machine for Q-12 and Q-13.
  The owner decided on 2026-12-15 to measure first on Android's television emulator at 1 GB,
  and to confirm on a real 1 GB device before a television build ships.

## Options and trade-offs

The options differ in when the requirement and ADR files are written, and in what order.

### 1. ADRs lead, requirements beside them

- **What:** write the ADRs in R6-03's order, with host layering last and provisional;
  write the requirement files for features, quality, the interface, and legal limits at the same time;
  write each architecture requirement after the ADR it restates.
- **Costs:** two streams of documents at once, and 32 seeds wait on their ADRs.
- **Gains:** the hard-to-reverse decisions come first, and the 74 seeds outside the architecture area do not wait
  (counted from R6-04's areas: 22 features, 19 quality, 16 interface, 17 legal;
  that they depend on no ADR is an inference, since some features rest on candidates 2 to 4).
- **Used by:** R6-03, for the order of the ADRs, which it writes once this note closes the research.

### 2. All ADRs first

- **What:** the nine ADRs, then all 106 requirement files.
- **Costs:** the feature and quality requirements wait on work they do not depend on.
- **Gains:** one stream at a time, and every requirement can cite a settled ADR.
- **Used by:** none of the notes.

### 3. All requirements first

- **What:** all 106 requirement files from the seeds, then the ADRs.
- **Costs:** the 32 architecture requirements come before the ADRs they restate, and may need rewording.
- **Gains:** the requirement set is complete before any architecture is fixed.
- **Used by:** none of the notes.

### 4. Wait for the device runs

- **What:** bring back the deferred runs, with a Mac and phones, before any file is written.
- **Costs:** hardware bought before any product code exists, and every file waits on it.
- **Gains:** candidate 6 and the phone floors are confirmed before they are written down.
- **Used by:** none of the notes.

### Recommendation

Option 1, because no unknown changes the need a seed states, only candidate 6 waits on a run,
and the ADRs are the decisions that are hardest to reverse.
The owner decided on 2026-12-15, one decision at a time:

- **Start order:** option 1, with the ADRs in R6-03's order: module map, core boundary, time base, state format,
  the engine's seam, protected content, firmware, engineering rules, then host layering as `provisional`.
- **Deferred runs:** each returns at a milestone, and no hardware is bought for the research:
  the Arm-board speeds of R5-04 and R5-07 when the board arrives for wave 1; the phone and iPhone runs of R5-01, R5-02,
  R5-06, R5-07, and R5-09 with the first phone build, with a Mac and test phones;
  R5-10 once the real workspace's CI is on GitHub; and R5-12 stays deferred, with ps1-tests' results in its place.
- **Triage depth:** themes with counts in the note, every blocking entry in full,
  and the whole triage table in the pull request.
- **The roadmap:** it becomes `completed` in the pull request that approves this note,
  with a line saying the deferred items return at the milestones above.

On the findings, the owner decided on 2026-12-15:

- **Right-to-left layout:** I-10 split by surface,
  the phone shells at the first phone build and the drawn layer at the first right-to-left translation.
- **The television device:** an emulator at 1 GB first, a real device before a television build ships.
- **Play Protect:** a seed, Q-19, checked before each Android release.
- **Candidate 6's extra checks:** CADisplayLink pacing and an overlay are checked on the first phone build,
  with R5-01's written steps run as they are; no spike code is written ahead of the hardware.

## Implications for Rustalgia

- **The ADRs** take R6-03's candidates as written,
  with candidate 6 provisional until R5-01's iPhone steps and the first phone build's pacing and overlay checks run,
  and candidate 9 stating cargo-vet with imported audits and a coverage count once the audit sets are registered
  (inference: R6-03 does not name the count).
- **The requirement files** follow R6-04 once the owner accepts it: 74 now,
  and the 32 architecture seeds after their ADRs, each citing it;
  R6-01's order is confirmed or changed once the module map and core boundary exist ([`R6-01`][r601-rec]).
- **The work list by milestone:**
  - wave 1: the reference board, and on it R5-04's bus rankings, R5-07's laptop engines, and Q-04, Q-05, and I-08;
    a clipped-text method for the first drawn interface;
  - first phone build: a Mac, low, mid, and high phones, and the latency rig; R5-01, R5-02, R5-07,
    and R5-09's device steps, R5-06's replay on four hosts, Q-06 to Q-08 and Q-15 to Q-17,
    candidate 6's pacing and overlay checks, and I-10's right-to-left pseudolocale on the shells;
  - host milestone: Android's television emulator at 1 GB for Q-12 and Q-13,
    and a real 1 GB device before a television build ships;
  - the real workspace's CI: R5-10, the cargo-vet coverage count, and the cross-host frame hashes of A-01;
  - the first right-to-left translation: I-11 on the drawn layer, and R4-07's check of egui's bidirectional text;
  - before the first release: Q-19's Play Protect install, and [`R0-03`][r003-open]'s trade-mark search,
    which the triage files under wave 1 since nothing ships before a release.
- **Each wave's own unknowns** go to the design of that wave's system,
  from the triage table in this note's pull request, so no later wave starts without its list (inference).
- **The research roadmap** closes as `completed` when this note is approved, as the owner decided.

## Open questions

- Does the host layering hold on an iPhone?
  R5-01's device runs, and the pacing and overlay checks on Rustalgia's first phone build.
- How does an Android touch overlay stay playable under TalkBack?
  R5-09's phone steps, with the first phone build.
- How does CI find clipped text in a drawn layer?
  A method tried on the first drawn interface, in wave 1.
- Do cores give the same bits and frames on every host?
  R5-06's replay and R5-10's hosted runners.
- How much of the dependency graph do the imported audits cover?
  A count against the lock files, once the audit repositories are in the register.

## Sources

Every source is a note of this repository, read on 2026-12-15 at commit `d239dc4` of `main`,
and R6-04 as this pull request amends it.

- Roadmap: [Research roadmap][roadmap], phases 5 and 6.
- Primers and family surveys: [32-bit and 64-bit primer][p02] (`R1-02`), [PlayStation 2][r119] (`R1-19`).
- Emulator studies: [Snes9x][r151] (`R1-51`), [jgenesis][r162] (`R1-62`), [RetroArch and the libretro API][r163]
  (`R1-63`).
- Policy: [Licence strategy][r003] (`R0-03`).
- Synthesis: [Feature baseline][r192] (`R1-92`), [System scope][r601] (`R6-01`), [Quality targets][r602] (`R6-02`),
  [Early decisions][r603] (`R6-03`), [Seed requirements][r604] (`R6-04`).
- Techniques: [Save states][r208] (`R2-08`), [Core and frontend][r210] (`R2-10`), [Firmware][r212] (`R2-12`),
  [Verifying accuracy][r215] (`R2-15`).
- Hosts: [Android distribution][r306] (`R3-06`), [Cross-platform layers][r309] (`R3-09`), [User interface][r310]
  (`R3-10`), [Accessibility, localisation, and privacy][r311] (`R3-11`).
- Rust stack: [User interface toolkits][r407] (`R4-07`), [Supply chain, MSRV, and unsafe code][r413] (`R4-13`).
- Spikes: [Mobile shells][s501] (`R5-01`), [Binding costs][s502] (`R5-02`), [Toy recompiler][s507] (`R5-07`),
  [Settings screen toolkits][s509] (`R5-09`).
- The "Open questions" sections of all 114 notes with entries under `docs/research/`, triaged as Scope describes.

[register]: ../../../../.claude/hooks/source-register.txt
[r003]: ../policy/R0-03-licence-strategy.md
[r003-open]: ../policy/R0-03-licence-strategy.md#open-questions
[roadmap]: ../../../roadmap/research.md
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[p02]: ../systems/overview/R1-02-primer-32-and-64-bit.md
[p02-open]: ../systems/overview/R1-02-primer-32-and-64-bit.md#open-questions
[r119]: ../systems/sony/R1-19-playstation-2-family.md
[r119-open]: ../systems/sony/R1-19-playstation-2-family.md#open-questions
[r151]: ../../emulators/nintendo/R1-51-snes9x.md
[r162]: ../../emulators/multi-system/R1-62-jgenesis.md
[r163]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md
[r192]: R1-92-feature-baseline.md
[r192-open]: R1-92-feature-baseline.md#open-questions
[r601]: R6-01-system-scope.md
[r604]: R6-04-seed-requirements.md
[r601-rec]: R6-01-system-scope.md#recommendation
[r602]: R6-02-quality-targets.md
[r602-rec]: R6-02-quality-targets.md#recommendation
[r603]: R6-03-early-decisions.md
[r603-rec]: R6-03-early-decisions.md#recommendation
[r603-imp]: R6-03-early-decisions.md#implications-for-rustalgia
[r603-c6]: R6-03-early-decisions.md#candidate-6-host-layering
[r603-open]: R6-03-early-decisions.md#open-questions
[r208]: ../techniques/R2-08-save-states.md
[r208-open]: ../techniques/R2-08-save-states.md#open-questions
[r210]: ../techniques/R2-10-core-and-frontend.md
[r210-scope]: ../techniques/R2-10-core-and-frontend.md#scope
[r210-open]: ../techniques/R2-10-core-and-frontend.md#open-questions
[r212]: ../techniques/R2-12-firmware.md
[r212-open]: ../techniques/R2-12-firmware.md#open-questions
[r215]: ../techniques/R2-15-verifying-accuracy.md
[r215-open]: ../techniques/R2-15-verifying-accuracy.md#open-questions
[r306]: ../hosts/R3-06-android-distribution.md
[r306-open]: ../hosts/R3-06-android-distribution.md#open-questions
[r309]: ../hosts/R3-09-cross-platform-layers.md
[r309-open]: ../hosts/R3-09-cross-platform-layers.md#open-questions
[r310]: ../hosts/R3-10-user-interface.md
[r310-open]: ../hosts/R3-10-user-interface.md#open-questions
[r311]: ../hosts/R3-11-accessibility-localisation-privacy.md
[r311-open]: ../hosts/R3-11-accessibility-localisation-privacy.md#open-questions
[r407]: ../rust-stack/R4-07-ui-toolkits.md
[r407-rec]: ../rust-stack/R4-07-ui-toolkits.md#recommendation
[r413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
[r413-open]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md#open-questions
[s501]: ../../spikes/R5-01-mobile-shells.md
[s501-hw]: ../../spikes/R5-01-mobile-shells.md#run-on-owner-hardware
[s501-open]: ../../spikes/R5-01-mobile-shells.md#open-questions
[s502]: ../../spikes/R5-02-binding-costs.md
[s502-hw]: ../../spikes/R5-02-binding-costs.md#run-on-owner-hardware
[s507]: ../../spikes/R5-07-toy-recompiler.md
[s507-hw]: ../../spikes/R5-07-toy-recompiler.md#run-on-owner-hardware
[s509]: ../../spikes/R5-09-settings-screen-toolkits.md
[s509-hw]: ../../spikes/R5-09-settings-screen-toolkits.md#run-on-owner-hardware
[s509-res]: ../../spikes/R5-09-settings-screen-toolkits.md#results
