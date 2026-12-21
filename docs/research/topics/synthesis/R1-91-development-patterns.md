---
title: Development patterns
roadmap_item: R1-91
status: approved
date: 2026-12-02
---

# Development patterns

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [One person carries most projects](#one-person-carries-most-projects)
  - [Review, contribution rules, and AI policies differ widely](#review-contribution-rules-and-ai-policies-differ-widely)
  - [Tests rarely gate merges, and oracles are often other emulators](#tests-rarely-gate-merges-and-oracles-are-often-other-emulators)
  - [Accuracy against speed: the early timing grain sets the ceiling](#accuracy-against-speed-the-early-timing-grain-sets-the-ceiling)
  - [Rewrites follow the timing model, global state, and toolkits](#rewrites-follow-the-timing-model-global-state-and-toolkits)
  - [Save states break, and few projects promise otherwise](#save-states-break-and-few-projects-promise-otherwise)
  - [Licences harden, bundled material is common, and enforcement follows money and encryption](#licences-harden-bundled-material-is-common-and-enforcement-follows-money-and-encryption)
  - [Frontends and platforms: host-free cores aged well, tied frontends badly](#frontends-and-platforms-host-free-cores-aged-well-tied-frontends-badly)
  - [Knowledge lives in chat, code comments, and stale prose](#knowledge-lives-in-chat-code-comments-and-stale-prose)
  - [Releases slow while commits continue, and forks keep projects alive](#releases-slow-while-commits-continue-and-forks-keep-projects-alive)
  - [What the six Rust emulators add](#what-the-six-rust-emulators-add)
  - [Regrets and their lessons](#regrets-and-their-lessons)
- [Options and trade-offs](#options-and-trade-offs)
  - [Tests gate merges from the first core](#tests-gate-merges-from-the-first-core)
  - [Tests added after the cores mature](#tests-added-after-the-cores-mature)
  - [A written compatibility promise for states and formats](#a-written-compatibility-promise-for-states-and-formats)
  - [No promise: states tied to the build](#no-promise-states-tied-to-the-build)
  - [One maintainer's design](#one-maintainers-design)
  - [Written designs and review by more than one person](#written-designs-and-review-by-more-than-one-person)
  - [Ecosystem libraries](#ecosystem-libraries)
  - [House libraries](#house-libraries)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what emulator authors do, what went wrong for them, and what they regret,
drawing on 42 notes of the first research phase rather than on any outside source.

Most emulators are carried by one person, seldom gate changes on tests of emulated behaviour,
and fix their timing model, save-state layout, and licence early and by default, then find all three hard to change.
The regrets the authors state cluster on those three choices and, in the Rust projects, on the ownership of devices.

For Rustalgia the note recommends, for the owner to decide, a firmware-free test gate from the first core,
a versioned state format with a written promise,
the timing grain and the ownership of devices settled before the core grows, and the licence, a provenance record,
and review by more than one person in place before contributors arrive.

## Scope

- Question: what do emulator authors do, what went wrong, and what do they regret?
- Covered: project structure and bus factor; review and contribution rules; testing; accuracy against speed; rewrites;
  formats; licences, bundled material, and legal events; frontends and platforms; documentation; releases, forks,
  and funding; and what the six Rust emulators show.
  Left to other items: how to verify accuracy ([R2-15][ph2]), testing practice and CI
  ([R4-10 and R4-11][ph4]),
  release engineering and the supply chain ([R4-12 and R4-13][ph4]), and the early decisions ([R6-03][ph6]).
- Method: a synthesis of the repository's approved notes, researched on 2026-12-01; no external source was opened.
  It cites 42 notes: the 26 emulator studies [R1-30][sb] to [R1-37][pa], [R1-40][du] to [R1-44][pp],
  [R1-50][bs] to [R1-54][ma], and [R1-60][ar] to [R1-67][ru];
  the 15 family surveys [R1-10][r10] to [R1-21][r21] and [R1-23][r23] to [R1-25][r25]; and the primer [R1-01][p01].
  The gatherers also read R1-02 to R1-04, R1-22, R1-26, and R1-27, which support no claim here.
  [R1-67][ru] was read from its open pull request at commit `1d94d86` and is linked by the path it will have on `main`;
  the others were read on `main` at commit `0149d3e`.
- How claims were checked: six evidence gatherers read the notes and reported,
  each anchor checked against the note's headings;
  this writer worked from their reports alone and confirmed each quotation against the note's raw text;
  three independent verifiers who saw only this note tested it, and a fix pass reread each disputed passage.
  A claim that restates one note carries no marker; a note's own (inference), (lead), (secondary), and
  (from memory)
  are carried through as "(inference, R1-xx)" and so on;
  "(inference)" naming several notes is this note's generalisation;
  a count says how it was counted and names its members.
- Closed paths not examined: none, because no external file was opened,
  and no line range was skipped under the hazard rule; the notes record closed parts, firmware,
  and keys only by existence, which is how this note mentions them.
  The licence and enforcement findings are not legal advice.

## Findings

### One person carries most projects

**Pattern:** one person writes or merges most of the code in 20 of the 26 studies
(inference, counted from each study's history section).

**Shown by:** the handheld studies of SameBoy ([R1-30][sb-poor]), Gambatte ([R1-31][gb-poor]), mGBA ([R1-32][mg-proj]),
SkyEmu ([R1-33][sk-poor]), melonDS ([R1-34][md-poor]), and Panda3DS ([R1-37][pa-proj]); DuckStation ([R1-40][du-hist]),
PCSX-Redux ([R1-41][pr-hist]), Play!
([R1-43][pl-hist]), PPSSPP ([R1-44][pp-hist]),
and Flycast ([R1-52][fc-hist]); bsnes ([R1-50][bs-gov]), Snes9x ([R1-51][s9-hist]), ares ([R1-60][ar-proj]), Mesen
([R1-61][me-proj]), and RetroArch ([R1-63][ra-proj]); and jgenesis ([R1-62][jg-proj]), Delta ([R1-65][de-hist]),
Provenance ([R1-66][pv-hist]); and in [R1-67][ru] dust, gopher64, rustboyadvance-ng, and TetaNES ([dust][ru-proj],
[gopher64][ru-proj1], [rustboyadvance-ng][ru-proj2], [TetaNES][ru-proj3]), while for MartyPC the note gives no
contributor count and speaks only of "the author" (inference, R1-67; [MartyPC][ru-proj4]). mGBA's author calls it a
project with "a bus factor of one" ([R1-11][r11-open]), and the RetroArch note concludes "The bus factor is one"
(inference, R1-63).

**Counter-examples:** DeSmuME has been run by a team since 2006 ([R1-35][dsm-hist]);
Azahar is a continuation project with no concentration figure ([R1-36][az-content]);
PCSX2's five busiest people wrote 57.7 per cent of six months' commits ([R1-42][p2-gov]);
Dolphin's last 300 commits include 136 merges by eight people, two of whom made 101 ([R1-53][do-hist]);
MAME has a group of about eight leading committers ([R1-54][ma-hist]); and BizHawk is a team,
two of whom wrote 83 of its latest 100 commits ([R1-64][bh-hist]).

**Mechanism:** the notes tie slow releases, unanswered issues,
and stalled ports to the one person's time. mGBA's last feature release was over four years ago ([R1-32][mg-poor]);
SkyEmu has 244 open issues against 200 closed ([R1-33][sk-poor]);
melonDS has 918 open issues and 172 open pull requests ([R1-34][md-poor]).
When the person leaves, a fork continues the work or the work stops (see "Releases, forks, and continuity").

### Review, contribution rules, and AI policies differ widely

**Pattern:** review rules are seldom written, and policies on AI-written contributions run from a ban to agent-led work
(inference, from the studies and surveys named below).

**Review:** Dolphin is the clearest case of review being introduced:
after 2008 known developers committed without review,
and by 2010 development builds "would often break for days at a time";
now every change is reviewed and checked before it is merged, which the move to GitHub made possible
(inference, R1-53; [R1-53][do-hist]).
MAME's team members also commit directly; no page read states who reviews or who may merge ([R1-54][ma-status]),
or how a disputed change is decided ([R1-54][ma-hist]). ares answers design questions by relaying chat messages into
issues ([R1-60][ar-poor], [R1-60][ar-proj]), and Mesen had no issue tracker and closed a 1,900-line Android pull request
whose author had not asked first ([R1-61][me-proj]).
DuckStation restricts pull requests to prior contributors ([R1-40][du-hist]).

**AI policies, in the studies:** Dolphin accepts "contributions from humans,
not from AI agents" and bars language models for console behaviour
because they may contain leaked information ([R1-53][do-hist]).
MesenCE prohibits AI-generated code ([R1-61][me-proj]), SkyEmu requires code written by hand ([R1-33][sk-proj]),
mGBA closes AI-generated pull requests ([R1-32][mg-proj]), and BizHawk forbids generative-AI content ([R1-64][bh-hist]).
PCSX2 has six rules ([R1-42][p2-gov]) and closed an 84,693-line declared AI pull request the same day ([R1-42][p2-arm]);
Azahar allows disclosed snippets of about five lines ([R1-36][az-content]);
MAME requires the model and version to be declared ([R1-54][ma-status]).
PPSSPP allows AI if contributors "fully own and understand all code they submit" ([R1-44][pp-hist]).
PCSX-Redux's main committer has been an AI agent since September 2026 ([R1-41][pr-hist]),
and in Provenance's CI another workflow reviews an agent's fixes ([R1-66][pv-tests]).

**AI policies, in the surveys:** the older and most-used projects either ban AI code or require disclosure,
while the projects built largely with AI are new and mostly walled, closed in part, or a provenance risk
(inference, the survey gatherer's count across R1-10 to R1-21; members in [R1-12][r12-melon], [R1-17][r17-dol],
[R1-21][r21-ps3], [R1-15][r15-nes], and [R1-18][r18-rust]).
Dolphin alone ties its ban to provenance, not quality (inference; [R1-53][do-hist], [R1-17][r17-dol]).

### Tests rarely gate merges, and oracles are often other emulators

**Pattern:** few projects run tests of emulated behaviour on each change,
and many of the oracles they use are their own earlier output or another emulator
(inference, from the test sections of the 26 studies).

**Shown by:** test programs written for a console run in CI in five of the 30 projects the studies cover:
SameBoy runs five test ROMs on two models ([R1-30][sb-poor]), mGBA a 272-test frame comparison on its own server
([R1-32][mg-tests]), PPSSPP 536 console-recorded tests on four systems ([R1-44][pp-tests]), MesenCE recorded frame-hash
tests since 2026-05-30 ([R1-61][me-tests]), and TetaNES its per-ROM harness ([R1-67][ru-tests3]).
Azahar, PCSX2, Play!, and jgenesis run unit tests of parts
([R1-36][az-tests], [R1-42][p2-tests], [R1-43][pl-ci], [R1-62][jg-tests]).
Most others build only, or the notes could not establish more (counted from the same sections).

**Suites that exist but do not run:** PCSX2 keeps a console-derived suite off its bot
because "we need the bios" ([R1-42][p2-tests]); Mesen's CI skips every test that needs a BIOS
or boot ROM ([R1-61][me-poor]); Gambatte's tests need the user's boot ROMs (inference, R1-31; [R1-31][gb-poor]).
Play!'s runner has no test registration ([R1-43][pl-ci]), Panda3DS keeps its shader tests out of CI ([R1-37][pa-proj]),
and the harnesses of jgenesis, rustboyadvance-ng, and MartyPC are run by hand ([R1-62][jg-poor], [R1-67][ru-poor]).
Firmware is the cause named most often (inference; [R1-42][p2-tests], [R1-61][me-poor], [R1-31][gb-poor]).

**Oracles:** DuckStation and PCSX2 (inference, R1-40 and R1-42), PPSSPP's frame tests, Dolphin's FifoCI, Mesen,
and TetaNES compare with the emulator's own earlier output, which catches change and not error
([R1-40][du-tests], [R1-42][p2-tests], [R1-44][pp-tests], [R1-53][do-tests], [R1-61][me-tests], [R1-67][ru-tests3]);
PPSSPP says so of its own renders.
SingleStepTests sets generated from ares, Mesen, MAME, and NanoBoyAdvance measure agreement with their generator
([R1-60][ar-tests], [R1-01][p01-tests], [R1-11][r11-tests]),
and the ares note infers that the open emulators "check each other in a ring" (inference, R1-60).
Tanuki3DS names Panda3DS, Citra, and 3dmoo as references
(inference, R1-37; [R1-37][pa-tanuki]),
and SkyEmu's GBA core was brought up against NanoBoyAdvance's output ([R1-33][sk-good]),
so agreement with them is weak evidence.

**Counter-examples:** projects that own a hardware oracle are among the leaders of their families' published results,
among them SameBoy with SameSuite and PPSSPP with pspautotests and frame dumps replayed on a console
([R1-10][r10-tests], [R1-20][r20-tests]);
MartyPC drives a physical 8088 as its oracle and publishes the captures ([R1-67][ru-tests4]).
MAME finds regressions through volunteers working to written evidence rules ([R1-54][ma-tests]).

**Published results:** none of the six projects of R1-50, R1-51, R1-54, R1-60, R1-61, and R1-63
(bsnes, Snes9x, MAME, ares, Mesen, RetroArch)
and none of the nine of R1-62 and R1-64 to R1-67
(jgenesis, BizHawk, Delta, Provenance, and the five Rust emulators)
keeps a table of results by suite and version
(the gatherers' counts); PPSSPP's pass and fail lists come closest ([R1-44][pp-good]).
Published scores come mostly from third parties and age, as with the TASVideos SNES table of 2014 ([R1-51][s9-tests]).
Shipped regressions follow: SameBoy, Azahar, SkyEmu, and DeSmuME each record regressions that reached users
([R1-30][sb-poor], [R1-36][az-poor], [R1-33][sk-poor], [R1-35][dsm-poor]),
and three Snes9x releases shipped faults a round-trip test would catch (inference, R1-51; [R1-51][s9-tests]).

### Accuracy against speed: the early timing grain sets the ceiling

**Pattern:** the timing grain chosen for speed at the start becomes the limit on accuracy later,
and raising it costs a rewrite or speed (inference, from the notes named below).

**Shown by:** mGBA's author says cycle accuracy "would require a major rewrite of some of the foundational elements of
mGBA" ([R1-11][r11-open]; [R1-32][mg-poor]). melonDS "is not cycle-accurate, and was never built for that" (lead;
[R1-34][md-sum]), and an open accuracy draft says of itself that it would "slaughter performance" ([R1-34][md-poor]).
Panda3DS's high-level design sets a ceiling ([R1-37][pa-poor]);
Xenia's roadmap says exact output "is not possible with its approach" ([R1-24][r24-xenia]);
Vita3K's high-level libc "failed miserably" ([R1-20][r20-vita]).
In Snes9x each accuracy step cost speed, so four older snapshot cores stayed in use: "One emulator became five"
(inference, R1-51; [R1-51][s9-hist]).

**Per-game hacks fill the gap:** six of the seven Sony and home-console studies record per-game data
(the gatherer's count; members [R1-42][p2-db], [R1-43][pl-poor], [R1-44][pp-hist], [R1-40][du-poor], [R1-52][fc-poor],
and [R1-53][do-parts]); Dolphin's 1,887 settings files exist
because its defaults favour speed. bsnes ships three fast modes on and keeps 14 per-game rules
([R1-50][bs-poor], [R1-50][bs-games]).
gopher64 added per-game patches while its store text says it uses none ([R1-67][ru-hind1]).
MAME's FAQ states the argument against them from upkeep:
"Hack-based emulators typically have a short life because it quickly becomes impossible to debug
or extend them" ([R1-54][ma-policy]).

**Counter-examples:** SameBoy synchronises before every bus access and its author reports
that speed rose ([R1-30][sb-good]); DuckStation deleted named workarounds when its timing improved ([R1-40][du-good]).
A hack-free reference path keeps the fast paths honest:
melonDS's software renderer and Azahar's serve as the measure for the hardware renderers
([R1-34][md-good], [R1-36][az-good]),
and six of the seven Sony and home studies recommend a reference path that faster paths are tested against
(the gatherer's count of their implications: DuckStation, PCSX2, Play!, PPSSPP, Flycast, and Dolphin, [R1-40][du-impl],
[R1-42][p2-impl], [R1-43][pl-impl], [R1-44][pp-impl], [R1-52][fc-impl], [R1-53][do-impl];
PCSX-Redux asks instead for debug hooks in every core).
Dolphin's dual-core mode shows the reverse:
a speed option whose faults a member said cannot be fixed ([R1-53][do-poor]).

### Rewrites follow the timing model, global state, and toolkits

**Pattern:** the rewrites the notes record were forced by a timing model that could not grow, by global state,
by a plug-in or toolkit generation that aged, or by the ownership of devices (inference, from the notes below).

**Shown by:** ares left higan because higan's timing model could not carry newer systems,
and its Nintendo 64 core left the shared scheduler, so two timing models live in one tree
([R1-60][ar-sum], [R1-60][ar-poor]).
Dolphin began removing global state in 2020, and a process-wide accessor remains ([R1-53][do-parts]);
melonDS's instance refactor "required a major overhaul"
(lead; [R1-34][md-poor]); Azahar's attempt of 2019 is unfinished seven years on ([R1-36][az-poor]).
PCSX2 removed its plug-ins at 2.0 ([R1-42][p2-gov]);
Mesen rewrote its view-model layer when a reactive library was deprecated ([R1-61][me-proj]);
Provenance rewrote its interface at 3.0.0 ([R1-66][pv-hist]) and ships both interface generations ([R1-66][pv-parts]).
TetaNES's 0.15.0 redesign undid an earlier split ([R1-67][ru-hind3]).

**What worked:** replacement beside the old, then deletion.
DuckStation adopted an event scheduler four months in and never reversed it,
and developed its second recompiler beside the first for thirteen months ([R1-40][du-good]).
PPSSPP kept two compiler generations for three years ([R1-44][pp-impl]) before deleting 19,314 lines ([R1-44][pp-good]).
Snes9x deleted assembly cores that had drifted from the C++ core ([R1-51][s9-poor]).

### Save states break, and few projects promise otherwise

**Pattern:** every study whose emulator has save states records a break, a format tied to memory layout,
or no stated rule, and three projects of the 30 make a written promise
(inference, counted from the state sections of the studies).

**Shown by:** all seven handheld emulators with states
(SameBoy, Gambatte, mGBA, SkyEmu, melonDS, DeSmuME, and Azahar; Panda3DS has none),
and seven of the nine projects in [R1-62][jg-state] and [R1-64][bh-poor] to [R1-67][ru-state2]
(jgenesis, BizHawk, Delta, Provenance, rustboyadvance-ng, gopher64, and TetaNES before 0.19.0;
dust's format could not be read and MartyPC has no states)
(the gatherers' counts);
DeSmuME invalidated states at four versions,
and TASVideos keeps eleven old versions because movies replay only on their own ([R1-35][dsm-poor]).
Delta's move to a newer melonDS made every DS state unloadable, and a second app keeps the old core ([R1-65][de-poor]).
Provenance tells users "Do not rely on save states as long-term backups" ([R1-66][pv-saves]).

**Mechanism:** the state mirrors the build: raw structures under one version number
(PCSX2, Dolphin),
hand-kept field lists (mGBA, ares), host structure images (Play!), or execution held on native stacks, as in bsnes,
whose fork's author remarked "Ah yes, the wonders of coroutines."
([R1-42][p2-poor], [R1-53][do-poor], [R1-32][mg-poor], [R1-60][ar-poor], [R1-43][pl-poor], [R1-50][bs-poor]).
A day of fuzzing found six state-load bugs in mGBA's then-new Game Boy core ([R1-32][mg-good]).

**Counter-examples:** SameBoy pairs its exact state with the portable BESS format and a promise
since 0.14.3 ([R1-30][sb-good]); TetaNES moved to named fields at 0.19.0 ([R1-67][ru-hind3]),
with a reader for the old format, old-format fixtures, and a written promise ([R1-67][ru-state3]);
SkyEmu's v2 notes promise that states persist across versions,
though a state from another build loads only through a best-effort restore of listed fields ([R1-33][sk-state]).
Ymir advertises forward-compatible states ([R1-23][r23-ymir]),
and its code keeps one format version raised per release and a loader that branches on it ([R2-08][r208-formats]).
Mesen's keyed format tolerates added and removed fields without a written policy ([R1-61][me-state]),
and PPSSPP versions each section ([R1-44][pp-good]).

**Other interfaces:** an embedding interface is undocumented or unstable in Gambatte, mGBA, and Panda3DS,
and was documented late in SameBoy ([R1-31][gb-poor], [R1-32][mg-poor], [R1-37][pa-poor], [R1-30][sb-poor]). libretro
kept its API version at 1 by design and grew 100 untyped requests ([R1-63][ra-ver], [R1-63][ra-poor]).
Snes9x 1.60 added settings so that fan-modified games written against its faults still run
(inference, R1-51; [R1-51][s9-hacks]).

### Licences harden, bundled material is common, and enforcement follows money and encryption

**Pattern:** a licence is easy to set with one author and hard to change with many;
firmware and data of unstated origin sit in many open trees;
and the legal events the surveys record land on encrypted families and on distribution
(inference, from the notes below).

**Licence changes:** bsnes's author relicensed it to GPL-3.0-or-later in one commit
when he made it a group project ([R1-50][bs-gov]), a step one author could take alone (inference).
MAME's relicensing of 2016 took ten months of contacting contributors, and its texts still disagree on "or later";
"There is no central copyright authority you can license the code from" ([R1-54][ma-lic]).
Dolphin's relicensing of 2015 asked 202 contributors: one refused and that code was rewritten,
and ten could not be reached ([R1-53][do-hist]).
Mesen's maintainers want a permissive licence that bundled libraries block
(inference, R1-61; [R1-61][me-proj]);
Snes9x's non-commercial term is permanent in practice
(inference, R1-51; [R1-51][s9-hist]);
DuckStation moved from the GPL to a non-commercial no-derivatives licence in 2024 (secondary; [R1-40][du-hist]).

**Unreadable licences:** a bare GPL text with no version grant walls DeSmuME, PCSX-Redux, and Flycast
([R1-35][dsm-poor], [R1-41][pr-lic], [R1-52][fc-lic])
and many projects in the surveys ([R1-16][r16-std], [R1-15][r15-nes]);
Gambatte's notice grants version 2 with no "or later" clause ([R1-31][gb-poor]).
BizHawk's licence file calls the repository "an illegal combination of several incompatible GPL licenses"
([R1-64][bh-lic]).
All nine projects of [R1-62][jg-prov] and [R1-64][bh-lic] to [R1-67][ru-poor] record a licence or provenance risk
(the gatherer's count), and Provenance's generated inventory has "TBD" in every store-safety cell ([R1-66][pv-lic]).

**Bundled material:** the open trees of bsnes, ares, and Mesen hold console boot or firmware images,
with no stated origin in a licence file or README
([R1-50][bs-fw], [R1-60][ar-games], [R1-61][me-legal]);
such parts also exist in SameBoy, mGBA, SkyEmu, melonDS, DeSmuME, Azahar, jgenesis, rustboyadvance-ng, and MartyPC
(each note's Scope or provenance section records them by existence).
The bsnes maintainer says the boot ROM images were included on the assumption
that they were too small to be copyrighted, and keeps them until firm evidence settles it ([R1-50][bs-fw]).

**Legal and security events:** Citra ended in 2024 with the yuzu settlement, and yuzu and Ryujinx ended that year
(secondary for the last two; [R1-13][r13-citra], [R1-14][r14-glance]);
two GitHub notices of February 2025 reached 4,351 Switch repositories ([R1-14][r14-legal]);
Dolphin abandoned its Steam release in 2023
after a letter, the causal link being the note's inference ([R1-53][do-hist]); Atlus's notice reached RPCS3's Patreon
([R1-21][r21-legal]).
FinalBurn Neo's developers left FB Alpha over "a controversy", in which FB Alpha was licensed for the Capcom Home Arcade
(secondary; [R1-25][r25-fbn]).
Dolphin's build machine was compromised in 2026 with no build found affected ([R1-53][do-tests]),
and an Azahar file flaw allowed arbitrary host code until fixed ([R1-36][az-content]).
Enforcement lands on encrypted families and on money and hosting, not on the code of emulators of unencrypted systems
(inference, R1-10 to R1-21, the survey gatherer's reading; [R1-21][r21-legal]).

### Frontends and platforms: host-free cores aged well, tied frontends badly

**Pattern:** cores built as host-free libraries outlived their frontends, while frontends tied to one toolkit, runtime,
or architecture aged badly (inference, from the notes below).

**Aged well:** all eight handheld cores (R1-30 to R1-37) serve several hosts; Gambatte outlived its own frontends
(inference, counted from each handheld study's "What works well"; [R1-31][gb-good]).
RetroArch's C89 with no hard dependencies reached 49 listed hosts ([R1-63][ra-hosts]);
Dolphin treats its core as a library ([R1-53][do-parts]); Provenance's shared packages let one fix reach three apps
([R1-66][pv-good]).
PPSSPP's interpreter for its intermediate code was fast enough without JIT to reach the App Store ([R1-20][r20-front]).
Cores kept in the author's own tree are the ones not described as lagging, apart from SameBoy's mirror
(inference, R1-63; [R1-63][ra-rec]):
Snes9x's libretro port has lived in its tree since 1.54 ([R1-51][s9-good]), while the libretro copies of SameBoy, mGBA,
and DeSmuME drift behind upstream ([R1-30][sb-poor], [R1-32][mg-proj], [R1-35][dsm-hist]).

**Aged badly:** Gambatte's Qt 4 frontend ([R1-31][gb-poor]); bsnes's house toolkit,
which dropped Qt 4 and GTK 2 only in 2025 ([R1-50][bs-gov]); Mesen's old UI toolkit,
with which a macOS port "was impossible" ([R1-61][me-proj]); BizHawk's legacy .NET targets,
which keep it a Windows-centric project (inference, R1-64; [R1-64][bh-poor]).
DeSmuME keeps features in its frontends by policy,
and a developer saw "the feature disparity between frontends is becoming greater"
(lead; [R1-35][dsm-front], [R1-35][dsm-poor]).
Recompilers for x86 only hold back DeSmuME, PCSX2, and Dolphin's sound processor, and Play!
has no interpreter for stock iOS ([R1-35][dsm-poor], [R1-42][p2-poor], [R1-53][do-poor], [R1-43][pl-poor]).

**Withdrawals:** platforms were withdrawn for personal reasons
(inference, R1-52):
DuckStation's Android app for a time, rewritten and back in 2026
(lead for the author's words),
and Flycast's iOS build after harassment
([R1-40][du-hist], [R1-52][fc-hist]);
jgenesis declines macOS because "I prefer not to publish builds that I can't test" ([R1-62][jg-proj]).
Delta and Provenance are shaped by store rules ([R1-65][de-store], [R1-66][pv-poor]).

### Knowledge lives in chat, code comments, and stale prose

**Pattern:** design knowledge is seldom written down in the repository, and the prose that exists goes stale
(inference, from the notes below).

**Shown by:** stale documentation in six of the nine projects of [R1-62][jg-poor]
and [R1-64][bh-hist] to [R1-67][ru-proj3]: jgenesis, BizHawk, Delta, Provenance, rustboyadvance-ng, and TetaNES
(the gatherer's count);
MAME's only scheduler descriptions are wiki articles of 2008, Mesen's manual describes a version of 2020,
and RetroArch's sample configuration contradicts its defaults ([R1-54][ma-poor], [R1-61][me-poor], [R1-63][ra-poor]).
Play!
has three version records that disagree ([R1-43][pl-hist]);
Azahar removed its Doxyfile and keeps knowledge in pull-request descriptions and chat
([R1-36][az-content], [R1-36][az-poor]);
DuckStation and Flycast record their design in no prose, and PCSX2 has no design note for its scheduler
([R1-40][du-sum], [R1-52][fc-poor], [R1-42][p2-poor]).
Gambatte's author warns that "the source code is not intended to serve as documentation
for the hardware being emulated" ([R1-31][gb-poor]).

**Counter-examples:** Dolphin records console results as comments beside the code they justify ([R1-53][do-tests]);
Xenia Canary's guide requires each comment to say how a fact was found ([R1-24][r24-xenia]);
SameBoy publishes its discoveries as tests ([R1-30][sb-good]);
MartyPC publishes its hardware captures as data with their method ([R1-67][ru-tests4]).
None of the seven Sony and home studies records a project that keeps the origin of each fact as data;
Dolphin's comments and PPSSPP's rule that a hardware claim names a recorded test come closest
(the gatherer's reading; [R1-44][pp-hist]).

### Releases slow while commits continue, and forks keep projects alive

**Pattern:** numbered releases slow or stop while commits go on, and when an author leaves, a fork, not a rewrite,
carries the work (inference, from the notes below).

**Shown by:** bsnes has one numbered release since 2020 ([R1-50][bs-gov]);
RetroArch went 376 days and 11,972 commits without one ([R1-63][ra-proj]); Dolphin had none from 5.0 in 2016 until 2024,
almost 22,000 commits later ([R1-53][do-hist]); mGBA, DeSmuME, Panda3DS, MAME, and Provenance show the same
([R1-32][mg-poor], [R1-35][dsm-hist], [R1-37][pa-proj], [R1-54][ma-status], [R1-66][pv-hist]).
**Counter-examples:** PCSX2 makes every merge a numbered, bisectable build ([R1-42][p2-tests]);
Dolphin publishes date-coded rolling releases ([R1-53][do-hist]),
and Azahar releases through alphas and release candidates with an attestation per asset ([R1-36][az-tests]);
jgenesis made 39 releases in 39 months ([R1-62][jg-proj]).

**Forks:** MesenCE was forked "so it can continue whenever Sour is away" ([R1-61][me-proj]); ares from higan,
and bsnes-jg beside bsnes ([R1-50][bs-gov]); SwanStation before DuckStation's licence change ([R1-40][du-swan]);
Flycast from Reicast ([R1-52][fc-hist]); Azahar, Eden, and Ryubing after Citra, yuzu, and Ryujinx
([R1-13][r13-citra], [R1-14][r14-yuzu], [R1-14][r14-ryu]).
Gambatte's original was taken private and lives only in forks ([R1-31][gb-sum]).
Every survey records the end of at least one central project
(inference, the survey gatherer's reading of R1-10 to R1-21).

**Funding:** most studies record none (searched by the gatherers for sponsorship and donation terms).
DuckStation names "a project which brings in zero revenue" as the cause of one refusal ([R1-40][du-poor]);
Mikage paused for lack of funding ([R1-13][r13-other]); Delta and Provenance sell subscriptions
([R1-65][de-store], [R1-66][pv-hist]).

### What the six Rust emulators add

**Pattern:** the six Rust emulators (jgenesis and the five of [R1-67][ru-cmp]) repeat the process failures of the C
and C++ projects, and add regrets about ownership, toolchains, and GUI crates
(inference, from [R1-62][jg-rust] and [R1-67][ru-cmp]).

**The same as C and C++:** five of the six are one author's
([R1-62][jg-proj]; [dust][ru-proj], [gopher64][ru-proj1], [rustboyadvance-ng][ru-proj2], [TetaNES][ru-proj3]),
and the MartyPC section speaks only of "the author"
(inference, R1-67; [R1-67][ru-proj4]);
jgenesis's release notes say old states do not load at 0.7.2 and at least six later releases ([R1-62][jg-state]),
with no migration (inference, R1-62), and states also break in rustboyadvance-ng,
whose author's issue "Savestates break on minor changes" is open since 2020 ([R1-67][ru-state2]);
every one records a licence or provenance risk (the gatherer's count; [R1-67][ru-poor], [R1-62][jg-prov]).
Only TetaNES runs test ROMs in CI ([R1-67][ru-tests3]).

**Different:** the regrets cluster on ownership of shared devices and on timing grain fixed too coarse
(inference, R1-62 and R1-67):
rustboyadvance-ng's "my ownership design sucks" ([R1-67][ru-bus2]);
jgenesis's two processors on one bus needed raw pointers ([R1-62][jg-poor]); MartyPC's "I hate lifetime annotations."
([R1-67][ru-hind4]); jgenesis's 68000 has no sub-instruction timing ([R1-62][jg-rust]).
GUI and GPU crate churn led to forks or rewrites in MartyPC, gopher64, and jgenesis,
and dust carries a forked GUI binding with no stated reason ([R1-67][ru-poor], [R1-67][ru-cmp]).
An unpinned nightly toolchain, unpinned git crates, and updates in CI left dust's last year as mostly build repairs
([R1-67][ru-poor], [R1-67][ru-proj]).

**What worked:** a single owner of devices removed shared mutable state with no unsafe code in TetaNES, dust,
and MartyPC ([R1-67][ru-good]); jgenesis names its unsafe code and runs it under Miri ([R1-62][jg-good]);
TetaNES uses crates.io only with a weekly licence and advisory check ([R1-67][ru-deps3]).
Where C++ projects built a second copy of a processor for suspension and prediction
(MAME, Mesen),
the Mesen note infers a generic bus parameter would serve in Rust
(inference, R1-61; [R1-61][me-impl]);
jgenesis's author says his debugger hooks compile twice,
and long-lived pointers would have made them easier in C or C++ ([R1-62][jg-rust]).
Lazuli shows Dolphin's scheduler shape is small in Rust ([R1-53][do-impl]),
but needed its own executable-memory and unwinding support for Cranelift ([R1-53][do-laz]).

### Regrets and their lessons

The table gathers what authors said, or what a note found, about choices they would undo.
Each row cites its note; the lesson is this note's (inference).

| Project | Said or found | Cause | Lesson |
|---|---|---|---|
| mGBA [R1-32](../../emulators/nintendo/R1-32-mgba.md#what-works-poorly) | Cycle accuracy needs new foundations | Whole-instruction timing | Fix the grain first |
| melonDS [R1-34](../../emulators/nintendo/R1-34-melonds.md#summary) | "was never built for that" (lead) | Timing charged after each instruction | Fix the grain first |
| bsnes [R1-50](../../emulators/nintendo/R1-50-bsnes.md#games-options-and-per-game-rules) | "unsatisfying per-game hacks", too many games to retest | Guessed timings | Automatic tests |
| bsnes [R1-50](../../emulators/nintendo/R1-50-bsnes.md#what-works-poorly) | "Ah yes, the wonders of coroutines." | State on native stacks | State as designed data |
| ares [R1-60](../../emulators/multi-system/R1-60-ares.md#summary) | higan's model could not carry new systems | One timing model | Plan the scheduler to grow |
| Snes9x [R1-51](../../emulators/nintendo/R1-51-snes9x.md#history-and-maintenance) | Old versions kept for speed (inference, R1-51) | Accuracy cost speed | Speed as a setting |
| MAME [R1-54](../../emulators/multi-system/R1-54-mame.md#licence-and-provenance) | "no central copyright authority" | Many holders | Licence before contributors |
| BizHawk [R1-64](../../emulators/multi-system/R1-64-bizhawk.md#licence-and-provenance) | Licence file calls the tree an illegal GPL mix | Bundled cores | No bundled foreign cores |
| libretro [R1-63](../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-works-poorly) | 100 untyped requests, none removed | Version frozen at 1 | Version the interface |
| Mesen [R1-61](../../emulators/multi-system/R1-61-mesen.md#project-history-and-practice) | macOS "impossible" with old toolkit | Toolkit lock-in | Keep the UI replaceable |
| SameBoy [R1-30](../../emulators/nintendo/R1-30-sameboy.md#what-works-poorly) | Public state layout is historical | Memory-image state | Promise from the start |
| Gambatte [R1-31](../../emulators/nintendo/R1-31-gambatte.md#what-works-poorly) | Code not meant as documentation | One custodian | Write findings down |
| DeSmuME [R1-35](../../emulators/nintendo/R1-35-desmume.md#what-works-poorly) | Many parts need heavy refactors (lead) | Features in frontends | One core for all hosts |
| Dolphin [R1-53](../../emulators/nintendo/R1-53-dolphin.md#project-history-and-practice) | Builds broke for days in 2010 | No review | Review every change |
| Dolphin [R1-53](../../emulators/nintendo/R1-53-dolphin.md#what-works-poorly) | Dual-core faults cannot be fixed | Nondeterminism by design | Determinism from the start |
| PCSX2 [R1-42][p2-arm] | "Maintainability is more important" | Duplicated recompilers | One design per part |
| Play! [R1-43](../../emulators/sony/R1-43-play.md#what-works-poorly) | The HLE kernel "brings its share of problems" | High-level only | Keep a low-level path |
| Vita3K [R1-20](../systems/sony/R1-20-psp-and-vita-family.md#vita3k-and-its-forks) | High-level libc "failed miserably" | Wrong boundary | Choose HLE edges by test |
| Azahar [R1-36](../../emulators/nintendo/R1-36-azahar.md#what-works-poorly) | Global state work unfinished after seven years | Globals from the start | No globals |
| rustboyadvance-ng [R1-67](../../emulators/multi-system/R1-67-rust-emulators.md#buses-and-devices-2) | "my ownership design sucks" | Shared devices | Settle ownership first |
| MartyPC [R1-67](../../emulators/multi-system/R1-67-rust-emulators.md#hindsight-and-gaps-4) | Bus unit written three times | Device model | Settle ownership first |
| gopher64 [R1-67](../../emulators/multi-system/R1-67-rust-emulators.md#hindsight-and-gaps-1) | Netplay released "a little prematurely" | No gate | Release on a gate |
| jgenesis [R1-62](../../emulators/multi-system/R1-62-jgenesis.md#rust-design-choices-in-summary) | No sub-instruction timing in the 68000 | Coarse grain | Fix the grain first |
| TetaNES [R1-67](../../emulators/multi-system/R1-67-rust-emulators.md#buses-and-devices-3) | Six hand-kept lists "each fail differently" | Duplicated tables | One table, generated |
| Delta [R1-65](../../emulators/multi-system/R1-65-delta.md#what-works-poorly) | A core update made all DS states unloadable | States tied to core | Version states apart |

Across the rows, timing grain (mGBA, melonDS, ares, jgenesis), state layout (bsnes, SameBoy, Delta), ownership
(rustboyadvance-ng, MartyPC),
and licence (MAME, BizHawk) are the largest group of regrets, 11 of 25 rows, and each was set early and by default
(inference, counted from the table).
Ownership appears only in the Rust rows, and timing grain in both C++ and Rust.

## Options and trade-offs

The patterns bear on four practice choices a new project faces.
Each is set out as two options with the same parts.

### Tests gate merges from the first core

- **What:** every core arrives with a headless runner, test programs whose oracle is recorded,
  and expected failures pinned, and CI refuses a change that regresses them; the CI needs no firmware.
- **Costs:** a runner and firmware-free tests before the first visible game; slower first progress; CI time.
- **Gains:** regressions caught before users meet them; accuracy claims backed by counts; a ratchet,
  as PPSSPP's two lists make one ([R1-44][pp-good]).
- **Who does it:** in part, PPSSPP, which runs its passing list in CI on every change, and SameBoy, mGBA, MesenCE,
  and TetaNES ([R1-44][pp-good], [R1-30][sb-poor], [R1-32][mg-tests], [R1-61][me-tests], [R1-67][ru-tests3]).
  Only PPSSPP's jobs are required checks, so only there do tests block a merge by rule ([R2-15][r215-gate]).

### Tests added after the cores mature

- **What:** build in CI and test by hand, by players, or by volunteers, adding automation later.
- **Costs:** shipped regressions; suites that exist but never run; claims that cannot be checked
  ([R1-33][sk-poor], [R1-35][dsm-poor], [R1-42][p2-tests]).
- **Gains:** fast early progress and less infrastructure for one person.
- **Who does it:** most of the projects studied, by the count under "Tests rarely gate merges".

### A written compatibility promise for states and formats

- **What:** a versioned, keyed state format separate from memory layout, with migrations,
  old-format fixtures in the tests, and a written promise of what loads across versions.
- **Costs:** a schema to design and keep; migration code; a cost per load that the Mesen note infers ([R1-61][me-poor]).
- **Gains:** states, movies, and netplay survive releases; users trust rewinds and backups.
- **Who does it:** SameBoy and TetaNES ([R1-30][sb-good], [R1-67][ru-state3]).

### No promise: states tied to the build

- **What:** serialise the running structures and refuse any state from another version.
- **Costs:** breaks at many releases, second apps or kept old versions, and states unfit for long-term backup
  ([R1-35][dsm-poor], [R1-65][de-poor], [R1-66][pv-saves]).
- **Gains:** little code and no schema work.
- **Who does it:** most projects with states, by the count under "Save states break".

### One maintainer's design

- **What:** one person decides, merges, and keeps the design in their head and in chat.
- **Costs:** a bus factor of one, slow releases, unanswered issues, and forks when the person leaves.
- **Gains:** a coherent design and fast decisions.
- **Who does it:** 20 of the 26 studies, by the count under "One person carries most projects".

### Written designs and review by more than one person

- **What:** design notes in the repository, review of every change, and more than one person able to merge.
- **Costs:** time spent writing and reviewing; it needs more than one person.
- **Gains:** builds that do not break for days ([R1-53][do-hist]);
  design knowledge that does not depend on one person's memory (inference).
- **Who does it:** Dolphin reviews every change, and eight people made its last 136 merges, two of them 101
  ([R1-53][do-hist], [R1-53][do-poor]);
  PCSX2 and BizHawk spread the work over several people ([R1-42][p2-gov], [R1-64][bh-hist]).

### Ecosystem libraries

- **What:** take libraries from the ecosystem, checked for licences and advisories, on a stable toolchain;
  pinning them is Rustalgia's proposal (inference).
- **Costs:** churn in GUI and GPU crates; dependence on others' release cycles ([R1-67][ru-poor]).
- **Gains:** less code to own; libraries that others keep current.
- **Who does it:** TetaNES, which takes crates.io dependencies only and runs a weekly licence
  and advisory check ([R1-67][ru-deps3]).

### House libraries

- **What:** write and keep a private toolkit, container library, or hardware layer.
- **Costs:** 1,071 house-library files in ares beside 2,174 for its cores ([R1-60][ar-proj]);
  921 in bsnes against 262 for its console and processor cores
  (summed from the bsnes note's counts, [R1-50][bs-gov]);
  toolkits that age; and no README on design for Play!'s libraries ([R1-43][pl-parts]).
- **Gains:** full control and no outside licence questions.
- **Who does it:** bsnes, ares, and Play!; ares has begun to migrate away ([R1-60][ar-proj]).

### Recommendation

The evidence favours tests as a merge gate from the first core,
a written compatibility promise from the first state format, written designs with review by more than one person,
and ecosystem libraries on a stable toolchain.
The reasons are that the regretted choices in the table were set early by default,
and that each of these four choices is made by at least one project that avoided the matching regret
(inference, from the options above).
Ecosystem libraries are favoured over house libraries because of the costs recorded for ares, bsnes, and Play!,
despite the crate churn recorded in [R1-67][ru-poor].
The owner decides; the pull request lists each recommendation.

## Implications for Rustalgia

- A firmware-free test gate from the first core, with each suite's oracle recorded and expected failures pinned,
  answers "Tests rarely gate merges"; it feeds [R2-15][ph2], [R4-10 and R4-11][ph4], and the spike [R5-05][ph5].
- A versioned state format with a written promise, fixtures, and migrations answers "Save states break";
  it feeds [R2-08][ph2] and a candidate ADR under [R6-03][ph6].
- The timing grain and the ownership of devices should be settled before the first core grows,
  because the timing grain is among the most regretted choices in C++ and Rust alike,
  and the ownership of devices is the Rust projects' most frequent regret
  (inference, from the regrets table); this feeds [R2-03][ph2] and [R4-01][ph4].
- One licence, no bundled firmware or foreign cores,
  and a provenance record checked in CI follow from the licence findings; they feed [R4-13][ph4], [R2-12][ph2],
  and the controls of [R0-06][r006].
- Review by more than one person, design notes in the repository,
  and a written policy on AI-assisted outside contributions follow from the review and AI findings;
  they feed [R6-03][ph6].
  Reports to BizHawk are written by the owner, since it forbids generated text ([R1-64][bh-impl]),
  and findings for SkyEmu, which refuses AI-written code, go as written explanations ([R1-33][sk-impl]).
- Releases on a gate, numbered from the start, and ecosystem libraries on a stable,
  pinned toolchain feed [R4-12 and R4-13][ph4].

## Open questions

- How much CI time a firmware-free test gate costs on each change, across the target hosts:
  spikes [R5-05 and R5-10][ph5] can measure it.
- What a keyed, versioned state format costs per load in a Rust core: a benchmark planned under [R4-09][ph4],
  against the format [R2-08][ph2] sets, and run in a phase 5 spike ([R5-01 to R5-10][ph5]) can answer it.

## Sources

All are approved notes of this repository, read on 2026-12-01 on `main` at commit `0149d3e`, except R1-67,
read from its open pull request at commit `1d94d86`.

- Emulator studies: [R1-30 SameBoy][sb], [R1-31 Gambatte][gb], [R1-32 mGBA][mg], [R1-33 SkyEmu][sk],
  [R1-34 melonDS][md], [R1-35 DeSmuME][dsm], [R1-36 Azahar][az], [R1-37 Panda3DS][pa].
- Emulator studies: [R1-40 DuckStation][du], [R1-41 PCSX-Redux][pr], [R1-42 PCSX2][p2], [R1-43 Play!][pl],
  [R1-44 PPSSPP][pp], [R1-52 Flycast][fc], [R1-53 Dolphin][do].
- Emulator studies: [R1-50 bsnes][bs], [R1-51 Snes9x][s9], [R1-54 MAME][ma], [R1-60 ares][ar], [R1-61 Mesen][me],
  [R1-63 RetroArch and libretro][ra].
- Emulator studies: [R1-62 jgenesis][jg], [R1-64 BizHawk][bh], [R1-65 Delta][de], [R1-66 Provenance][pv],
  [R1-67 Single-system emulators written in Rust][ru].
- Family surveys: [R1-10][r10], [R1-11][r11], [R1-12][r12], [R1-13][r13], [R1-14][r14], [R1-15][r15], [R1-16][r16],
  [R1-17][r17], [R1-18][r18], [R1-19][r19], [R1-20][r20], [R1-21][r21].
- Family surveys: [R1-23][r23], [R1-24][r24], [R1-25][r25].
- Primer: [R1-01][p01].
  Other note: [R0-06][r006].
- Phase 2 studies, read on 2026-12-04 for the corrections of that day: [R2-08][r208-formats], [R2-15][r215-gate].

[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph4]: ../../../roadmap/research.md#phase-4-technology-stack
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r006]: ../policy/R0-06-provenance-controls.md
[p01]: ../systems/overview/R1-01-primer-8-and-16-bit.md
[p01-tests]: ../systems/overview/R1-01-primer-8-and-16-bit.md#tests-and-their-oracles
[r10]: ../systems/nintendo/R1-10-game-boy-family.md
[r10-tests]: ../systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[r11]: ../systems/nintendo/R1-11-game-boy-advance-family.md
[r11-open]: ../systems/nintendo/R1-11-game-boy-advance-family.md#dedicated-emulators-open-tier
[r11-tests]: ../systems/nintendo/R1-11-game-boy-advance-family.md#tests-oracles-and-published-results
[r12]: ../systems/nintendo/R1-12-nintendo-ds-family.md
[r12-melon]: ../systems/nintendo/R1-12-nintendo-ds-family.md#dedicated-emulators
[r13]: ../systems/nintendo/R1-13-nintendo-3ds-family.md
[r13-citra]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#citra-and-the-projects-that-continue-it
[r13-other]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#other-high-level-emulators
[r14]: ../systems/nintendo/R1-14-nintendo-switch-family.md
[r14-yuzu]: ../systems/nintendo/R1-14-nintendo-switch-family.md#yuzus-successors
[r14-ryu]: ../systems/nintendo/R1-14-nintendo-switch-family.md#ryujinxs-successors
[r14-legal]: ../systems/nintendo/R1-14-nintendo-switch-family.md#legal-exposure
[r15]: ../systems/nintendo/R1-15-nes-and-snes-family.md
[r15-nes]: ../systems/nintendo/R1-15-nes-and-snes-family.md#nes-and-famicom-emulators
[r16]: ../systems/nintendo/R1-16-nintendo-64-family.md
[r16-std]: ../systems/nintendo/R1-16-nintendo-64-family.md#standalone-emulators
[r17]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md
[r17-dol]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphin
[r18]: ../systems/sony/R1-18-playstation-1-family.md
[r18-rust]: ../systems/sony/R1-18-playstation-1-family.md#newer-and-rust-emulators
[r19]: ../systems/sony/R1-19-playstation-2-family.md
[r20]: ../systems/sony/R1-20-psp-and-vita-family.md
[r20-tests]: ../systems/sony/R1-20-psp-and-vita-family.md#tests-and-published-results
[r20-vita]: ../systems/sony/R1-20-psp-and-vita-family.md#vita3k-and-its-forks
[r20-front]: ../systems/sony/R1-20-psp-and-vita-family.md#frontends-and-stores
[r21]: ../systems/sony/R1-21-playstation-3-4-5-family.md
[r21-ps3]: ../systems/sony/R1-21-playstation-3-4-5-family.md#playstation-3-emulators
[r21-legal]: ../systems/sony/R1-21-playstation-3-4-5-family.md#legal-exposure
[r23]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md
[r23-ymir]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#saturn-ymir
[r24]: ../systems/microsoft/R1-24-xbox-family.md
[r24-xenia]: ../systems/microsoft/R1-24-xbox-family.md#xbox-360-xenia-and-its-forks
[r25]: ../systems/other/R1-25-arcade-family.md
[r25-fbn]: ../systems/other/R1-25-arcade-family.md#finalburn-neo-and-its-line
[sb]: ../../emulators/nintendo/R1-30-sameboy.md
[sb-good]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-well
[sb-poor]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-poorly
[gb]: ../../emulators/nintendo/R1-31-gambatte.md
[gb-sum]: ../../emulators/nintendo/R1-31-gambatte.md#summary
[gb-good]: ../../emulators/nintendo/R1-31-gambatte.md#what-works-well
[gb-poor]: ../../emulators/nintendo/R1-31-gambatte.md#what-works-poorly
[mg]: ../../emulators/nintendo/R1-32-mgba.md
[mg-proj]: ../../emulators/nintendo/R1-32-mgba.md#project-and-embedding
[mg-tests]: ../../emulators/nintendo/R1-32-mgba.md#tests-and-continuous-integration
[mg-poor]: ../../emulators/nintendo/R1-32-mgba.md#what-works-poorly
[sk]: ../../emulators/nintendo/R1-33-skyemu.md
[sk-proj]: ../../emulators/nintendo/R1-33-skyemu.md#project-and-goals
[sk-poor]: ../../emulators/nintendo/R1-33-skyemu.md#what-works-poorly
[sk-impl]: ../../emulators/nintendo/R1-33-skyemu.md#implications-for-rustalgia
[md]: ../../emulators/nintendo/R1-34-melonds.md
[md-good]: ../../emulators/nintendo/R1-34-melonds.md#what-works-well
[md-poor]: ../../emulators/nintendo/R1-34-melonds.md#what-works-poorly
[dsm]: ../../emulators/nintendo/R1-35-desmume.md
[dsm-hist]: ../../emulators/nintendo/R1-35-desmume.md#history-and-maintenance
[dsm-front]: ../../emulators/nintendo/R1-35-desmume.md#parts-and-frontends
[dsm-poor]: ../../emulators/nintendo/R1-35-desmume.md#what-works-poorly
[az]: ../../emulators/nintendo/R1-36-azahar.md
[az-tests]: ../../emulators/nintendo/R1-36-azahar.md#tests-and-releases
[az-content]: ../../emulators/nintendo/R1-36-azahar.md#content-keys-and-project
[az-good]: ../../emulators/nintendo/R1-36-azahar.md#what-works-well
[az-poor]: ../../emulators/nintendo/R1-36-azahar.md#what-works-poorly
[pa]: ../../emulators/nintendo/R1-37-panda3ds.md
[pa-proj]: ../../emulators/nintendo/R1-37-panda3ds.md#project-build-and-tests
[pa-poor]: ../../emulators/nintendo/R1-37-panda3ds.md#what-works-poorly
[du]: ../../emulators/sony/R1-40-duckstation.md
[du-sum]: ../../emulators/sony/R1-40-duckstation.md#summary
[du-hist]: ../../emulators/sony/R1-40-duckstation.md#history-and-maintenance
[du-tests]: ../../emulators/sony/R1-40-duckstation.md#tests-and-published-results
[du-swan]: ../../emulators/sony/R1-40-duckstation.md#comparison-swanstation-the-older-structure
[du-good]: ../../emulators/sony/R1-40-duckstation.md#what-works-well
[du-poor]: ../../emulators/sony/R1-40-duckstation.md#what-works-poorly
[pr]: ../../emulators/sony/R1-41-pcsx-redux.md
[pr-hist]: ../../emulators/sony/R1-41-pcsx-redux.md#history-and-maintenance
[pr-lic]: ../../emulators/sony/R1-41-pcsx-redux.md#licence-and-provenance
[p2]: ../../emulators/sony/R1-42-pcsx2.md
[p2-gov]: ../../emulators/sony/R1-42-pcsx2.md#project-history-and-governance
[p2-tests]: ../../emulators/sony/R1-42-pcsx2.md#tests-and-published-results
[p2-db]: ../../emulators/sony/R1-42-pcsx2.md#the-game-database
[p2-poor]: ../../emulators/sony/R1-42-pcsx2.md#what-works-poorly
[pl]: ../../emulators/sony/R1-43-play.md
[pl-hist]: ../../emulators/sony/R1-43-play.md#project-history-and-practice
[pl-ci]: ../../emulators/sony/R1-43-play.md#tests-and-continuous-integration
[pl-parts]: ../../emulators/sony/R1-43-play.md#parts-and-ownership
[pl-poor]: ../../emulators/sony/R1-43-play.md#what-works-poorly
[pp]: ../../emulators/sony/R1-44-ppsspp.md
[pp-hist]: ../../emulators/sony/R1-44-ppsspp.md#project-history-and-practice
[pp-tests]: ../../emulators/sony/R1-44-ppsspp.md#tests-and-published-results
[pp-good]: ../../emulators/sony/R1-44-ppsspp.md#what-works-well
[bs]: ../../emulators/nintendo/R1-50-bsnes.md
[bs-gov]: ../../emulators/nintendo/R1-50-bsnes.md#project-history-and-governance
[bs-games]: ../../emulators/nintendo/R1-50-bsnes.md#games-options-and-per-game-rules
[bs-fw]: ../../emulators/nintendo/R1-50-bsnes.md#coprocessors-hle-and-built-in-firmware
[bs-poor]: ../../emulators/nintendo/R1-50-bsnes.md#what-works-poorly
[s9]: ../../emulators/nintendo/R1-51-snes9x.md
[s9-hist]: ../../emulators/nintendo/R1-51-snes9x.md#history-and-maintenance
[s9-tests]: ../../emulators/nintendo/R1-51-snes9x.md#tests-and-published-results
[s9-hacks]: ../../emulators/nintendo/R1-51-snes9x.md#per-game-hacks-and-options-labelled-as-hacks
[s9-good]: ../../emulators/nintendo/R1-51-snes9x.md#what-works-well
[s9-poor]: ../../emulators/nintendo/R1-51-snes9x.md#what-works-poorly
[fc]: ../../emulators/sega/R1-52-flycast.md
[fc-hist]: ../../emulators/sega/R1-52-flycast.md#history-and-maintenance
[fc-lic]: ../../emulators/sega/R1-52-flycast.md#licence-and-provenance
[fc-poor]: ../../emulators/sega/R1-52-flycast.md#what-works-poorly
[do]: ../../emulators/nintendo/R1-53-dolphin.md
[do-hist]: ../../emulators/nintendo/R1-53-dolphin.md#project-history-and-practice
[do-parts]: ../../emulators/nintendo/R1-53-dolphin.md#parts-and-ownership
[do-tests]: ../../emulators/nintendo/R1-53-dolphin.md#tests-and-published-results
[do-laz]: ../../emulators/nintendo/R1-53-dolphin.md#comparison-lazuli
[do-poor]: ../../emulators/nintendo/R1-53-dolphin.md#what-works-poorly
[do-impl]: ../../emulators/nintendo/R1-53-dolphin.md#implications-for-rustalgia
[ma]: ../../emulators/multi-system/R1-54-mame.md
[ma-policy]: ../../emulators/multi-system/R1-54-mame.md#stated-policy-on-accuracy-and-preservation
[ma-status]: ../../emulators/multi-system/R1-54-mame.md#status-review-and-releases
[ma-tests]: ../../emulators/multi-system/R1-54-mame.md#tests-and-published-results
[ma-hist]: ../../emulators/multi-system/R1-54-mame.md#history-and-maintenance
[ma-lic]: ../../emulators/multi-system/R1-54-mame.md#licence-and-provenance
[ma-poor]: ../../emulators/multi-system/R1-54-mame.md#what-works-poorly
[ar]: ../../emulators/multi-system/R1-60-ares.md
[ar-sum]: ../../emulators/multi-system/R1-60-ares.md#summary
[ar-games]: ../../emulators/multi-system/R1-60-ares.md#games-firmware-and-storage
[ar-tests]: ../../emulators/multi-system/R1-60-ares.md#tests-and-published-results
[ar-proj]: ../../emulators/multi-system/R1-60-ares.md#project-history-and-practice
[ar-poor]: ../../emulators/multi-system/R1-60-ares.md#what-works-poorly
[me]: ../../emulators/multi-system/R1-61-mesen.md
[me-state]: ../../emulators/multi-system/R1-61-mesen.md#save-states-rewind-movies-and-netplay
[me-tests]: ../../emulators/multi-system/R1-61-mesen.md#tests-and-published-results
[me-proj]: ../../emulators/multi-system/R1-61-mesen.md#project-history-and-practice
[me-legal]: ../../emulators/multi-system/R1-61-mesen.md#legal-findings
[me-poor]: ../../emulators/multi-system/R1-61-mesen.md#what-works-poorly
[me-impl]: ../../emulators/multi-system/R1-61-mesen.md#implications-for-rustalgia
[jg]: ../../emulators/multi-system/R1-62-jgenesis.md
[jg-proj]: ../../emulators/multi-system/R1-62-jgenesis.md#project-and-history
[jg-state]: ../../emulators/multi-system/R1-62-jgenesis.md#state-rewind-and-saves
[jg-tests]: ../../emulators/multi-system/R1-62-jgenesis.md#tests-and-published-results
[jg-prov]: ../../emulators/multi-system/R1-62-jgenesis.md#corrections-to-the-family-survey-and-provenance-findings
[jg-rust]: ../../emulators/multi-system/R1-62-jgenesis.md#rust-design-choices-in-summary
[jg-good]: ../../emulators/multi-system/R1-62-jgenesis.md#what-works-well
[jg-poor]: ../../emulators/multi-system/R1-62-jgenesis.md#what-works-poorly
[ra]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md
[ra-ver]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-versioning-and-the-environment-channel
[ra-hosts]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-drivers-hosts-and-builds
[ra-proj]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#project-history-and-practice
[ra-rec]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-emulator-authors-record
[ra-poor]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-works-poorly
[bh]: ../../emulators/multi-system/R1-64-bizhawk.md
[bh-hist]: ../../emulators/multi-system/R1-64-bizhawk.md#history-hosts-and-maintenance
[bh-lic]: ../../emulators/multi-system/R1-64-bizhawk.md#licence-and-provenance
[bh-poor]: ../../emulators/multi-system/R1-64-bizhawk.md#what-works-poorly
[bh-impl]: ../../emulators/multi-system/R1-64-bizhawk.md#implications-for-rustalgia
[de]: ../../emulators/multi-system/R1-65-delta.md
[de-hist]: ../../emulators/multi-system/R1-65-delta.md#history-and-maintenance
[de-store]: ../../emulators/multi-system/R1-65-delta.md#store-rules-as-a-design-constraint
[de-poor]: ../../emulators/multi-system/R1-65-delta.md#what-works-poorly
[pv]: ../../emulators/multi-system/R1-66-provenance.md
[pv-saves]: ../../emulators/multi-system/R1-66-provenance.md#saves-states-and-sync
[pv-tests]: ../../emulators/multi-system/R1-66-provenance.md#tests-and-published-results
[pv-hist]: ../../emulators/multi-system/R1-66-provenance.md#history-and-maintenance
[pv-lic]: ../../emulators/multi-system/R1-66-provenance.md#licence-position
[pv-good]: ../../emulators/multi-system/R1-66-provenance.md#what-works-well
[pv-poor]: ../../emulators/multi-system/R1-66-provenance.md#what-works-poorly
[ru]: ../../emulators/multi-system/R1-67-rust-emulators.md
[ru-proj]: ../../emulators/multi-system/R1-67-rust-emulators.md#project-and-licence
[ru-bus2]: ../../emulators/multi-system/R1-67-rust-emulators.md#buses-and-devices-2
[ru-state2]: ../../emulators/multi-system/R1-67-rust-emulators.md#state-2
[ru-tests3]: ../../emulators/multi-system/R1-67-rust-emulators.md#tests-and-ci-3
[ru-tests4]: ../../emulators/multi-system/R1-67-rust-emulators.md#tests-and-ci-4
[ru-deps3]: ../../emulators/multi-system/R1-67-rust-emulators.md#dependencies-3
[ru-hind1]: ../../emulators/multi-system/R1-67-rust-emulators.md#hindsight-and-gaps-1
[ru-hind3]: ../../emulators/multi-system/R1-67-rust-emulators.md#hindsight-and-gaps-3
[ru-hind4]: ../../emulators/multi-system/R1-67-rust-emulators.md#hindsight-and-gaps-4
[ru-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[ru-good]: ../../emulators/multi-system/R1-67-rust-emulators.md#what-works-well
[ru-poor]: ../../emulators/multi-system/R1-67-rust-emulators.md#what-works-poorly
[ru-proj1]: ../../emulators/multi-system/R1-67-rust-emulators.md#project-and-licence-1
[ru-proj2]: ../../emulators/multi-system/R1-67-rust-emulators.md#project-and-licence-2
[ru-proj3]: ../../emulators/multi-system/R1-67-rust-emulators.md#project-and-licence-3
[ru-proj4]: ../../emulators/multi-system/R1-67-rust-emulators.md#project-and-licence-4
[ru-state3]: ../../emulators/multi-system/R1-67-rust-emulators.md#state-3
[p2-arm]: ../../emulators/sony/R1-42-pcsx2.md#comparison-the-arm64-recompilers-of-armsx2-and-lrps2
[p2-impl]: ../../emulators/sony/R1-42-pcsx2.md#implications-for-rustalgia
[pa-tanuki]: ../../emulators/nintendo/R1-37-panda3ds.md#comparison-with-tanuki3ds
[sk-good]: ../../emulators/nintendo/R1-33-skyemu.md#what-works-well
[md-sum]: ../../emulators/nintendo/R1-34-melonds.md#summary
[du-impl]: ../../emulators/sony/R1-40-duckstation.md#implications-for-rustalgia
[pl-impl]: ../../emulators/sony/R1-43-play.md#implications-for-rustalgia
[pp-impl]: ../../emulators/sony/R1-44-ppsspp.md#implications-for-rustalgia
[fc-impl]: ../../emulators/sega/R1-52-flycast.md#implications-for-rustalgia
[pv-parts]: ../../emulators/multi-system/R1-66-provenance.md#parts-and-shared-packages
[mg-good]: ../../emulators/nintendo/R1-32-mgba.md#what-works-well
[r14-glance]: ../systems/nintendo/R1-14-nintendo-switch-family.md#the-emulators-at-a-glance
[r208-formats]: ../techniques/R2-08-save-states.md#formats-and-how-long-their-states-last
[r215-gate]: ../techniques/R2-15-verifying-accuracy.md#harnesses-in-the-studied-projects-and-which-ones-gate-a-merge
[sk-state]: ../../emulators/nintendo/R1-33-skyemu.md#state-rewind-and-saves
