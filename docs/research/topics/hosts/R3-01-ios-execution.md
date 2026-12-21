---
title: "iOS: the execution model, and what is possible without dynamic recompilation"
roadmap_item: R3-01
status: approved
date: 2026-12-04
---

# iOS: the execution model, and what is possible without dynamic recompilation

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Apple's rules on code: guidelines and agreement](#apples-rules-on-code-guidelines-and-agreement)
  - [Who may hold executable memory on Apple systems](#who-may-hold-executable-memory-on-apple-systems)
  - [Enforcement below the kernel, and the iOS 26 break](#enforcement-below-the-kernel-and-the-ios-26-break)
  - [Routes to a recompiler outside the store](#routes-to-a-recompiler-outside-the-store)
  - [Alternative distribution in the EU and Japan](#alternative-distribution-in-the-eu-and-japan)
  - [What ships without JIT, and how fast](#what-ships-without-jit-and-how-fast)
  - [Which systems fit an interpreter's budget](#which-systems-fit-an-interpreters-budget)
  - [Rust on iOS: targets and packaging](#rust-on-ios-targets-and-packaging)
  - [Designs that need no executable memory](#designs-that-need-no-executable-memory)
  - [Legal and policy risks](#legal-and-policy-risks)
  - [Corrections to approved notes](#corrections-to-approved-notes)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. App Store build with interpreters only](#1-app-store-build-with-interpreters-only)
  - [2. A JIT build for sideloading, beside the store build](#2-a-jit-build-for-sideloading-beside-the-store-build)
  - [3. EU, Japanese, and Brazilian alternative distribution](#3-eu-japanese-and-brazilian-alternative-distribution)
  - [4. Ahead-of-time translation linked into the app](#4-ahead-of-time-translation-linked-into-the-app)
  - [5. Leaving systems that need a recompiler off iOS](#5-leaving-systems-that-need-a-recompiler-off-ios)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks whether Rustalgia can use dynamic recompilation on iOS, and if not,
which systems it can run there and how its cores should be designed.

No build that Apple signs, for the App Store, the alternative channels of the EU, Japan, and Brazil,
or web distribution, can recompile: Apple's documents read on 2026-12-04 grant writable-then-executable memory on iOS
only to browser engines in the EU and Japan, and signing is enforced below the kernel (inference from those documents).
On iOS 17.0.1 and later without a jailbreak, a recompiler runs only in a development-signed,
sideloaded build with a debugger attached, which on iOS 26 means StikDebug and an app that cooperates with it.

Three points matter most to Rustalgia:
a clock budget puts every system up to the Dreamcast and 3DS within an interpreter's reach on a current iPhone
and GameCube, Wii, PS2, and later beyond it (inference);
Guideline 2.5.19 against dormant features means a store build leaves the recompiler out, not hidden (inference);
and a JIT build would be a separate sideloaded variant on a route that broke at iOS 17 and again at iOS 26.

The note recommends a store build of interpreters, the recompiler as a separate crate that store builds leave out,
and a sideloaded JIT variant as optional and later; the owner decides, and this note is not legal advice.

## Scope

- Question: on iOS, can Rustalgia use dynamic recompilation, and if not,
  what can it run and how should the core be designed?
- Covered: Apple's rules on executable memory and downloaded code for iOS and iPadOS, with tvOS, visionOS, macOS,
  and Mac Catalyst where they bear on one core; the routes to a recompiler outside the store;
  published interpreter speeds on Apple chips; Rust's iOS targets and packaging; designs that need no executable memory.
  Left to other items: store policy as a whole and the reading of 4.7 ([`R3-03`][ph3]); graphics, audio,
  and app lifecycle ([`R3-02`][ph3]); macOS as a host ([`R3-12`][ph3]); recompiler design in Rust ([`R4-08`][n408]);
  the Swift bridge ([`R4-02`][n402]); every measurement ([`R5-07`][ph5]).
- Versions and date: every source was read on 2026-12-04, against the App Review Guidelines of 16 October 2026,
  the Apple Developer Program License Agreement of 29 October 2026, Apple Platform Security of 28 January 2026,
  iOS 26.x and the iOS 27 named by StikDebug's list, StikDebug 3.2.2
  (8 November 2026), and Rust 1.100.1; where a page shows no version, the note says so.
- Sources and checks: the approved notes are built on by link, not repeated: [`R2-01`][r201-host] above all,
  [`R2-02`][r202-host], [`R2-10`][r210-cross], [`R1-92`][r192-host], [`R0-03`][r003-apple],
  the studies of [Delta][r065-proc], [Provenance][r066-jit], [PPSSPP][r044-proc], [Azahar][r036-proc],
  [Panda3DS][r037-proc], [Play][r043-proc], and [melonDS][r034-proc], the surveys [`R1-14`][r014-ryu],
  [`R1-17`][r017-forks], [`R1-19`][r019-hosts], [`R1-20`][r020-stores], [`R1-21`][r021-ps3], and [`R1-24`][r024-xenia],
  and the primers [`R1-01`][r101], [`R1-02`][r102], and [`R1-03`][r103]; each gives its own sources, tiers,
  and closed parts.
  Outside sources are read by tier under [ADR 0006][adr6] and the [register][reg]:
  Apple's and the Rust project's documents; open-tier prose and pull-request prose of PPSSPP, Azahar, Play, DolphiniOS,
  and ARMSX2, and the sites of Provenance and Delta; StikDebug, Wasmtime, wasm3,
  and AltStore's guide as pinned files or pages;
  and only the READMEs of repositories the pull request proposes for the register
  (UTM and its documentation, iSH, StikJIT, idevice, SideJITServer, JitStreamer EB, LiveContainer, TrollStore,
  Flycast-iOS, rust-components-swift, and a QEMU fork),
  on the default branch because the guard refused commit look-ups for them (research log).
  Wikipedia supplies chip clocks (secondary); no reader session was used.
  Four evidence gatherers read the sources; this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims;
  a fix pass fetched each disputed source again and corrected the note.
  A claim that restates a note carries that note's markers; nothing was built or run.
- Not examined: no code of PPSSPP, Azahar, Play, or DolphiniOS was read,
  so none of the paths the register closes in them was opened, among them PPSSPP's `Core/HLE`, Azahar's `src/core/hle`,
  `src/core/hw/aes`, and `src/core/hw/rsa`, Play's `source/iop`, and DolphiniOS's `docs/dsp/free_dsp_rom`;
  nor were the dumping guides of `armsx2.net` and `ppsspp.org`, Provenance's wiki pages on cheats, ROMs, and 3DS keys,
  StikDebug's pairing guide and scripts, StikJIT's integration guide, TrollStore's install guide, or any download.
  Skipped as code: the code listings of Apple's [BrowserEngineKit page on protecting JIT code][bek-jit]
  and [porting guide][port], dropped in extraction and never read; the IR examples in [PPSSPP issue 19143][pp-19143],
  whose prose alone was used; the internal function names in PPSSPP pull requests [22587][pp-22587], [23165][pp-23165],
  and 23035, none recorded; and, by the prose filter's count,
  lines 11 to 785 of `ktemkin/qemu` `tcg/aarch64-tcti/README.md` on branch `with_tcti`,
  an operation-level listing in a walled repository, not read past line 9 (research log).
  No firmware, key, or system-software section was met.

## Findings

### What the approved notes already settle

[`R2-01`][r201-host] records the macOS JIT entitlement,
Apple silicon's rule that a thread may write or run a region but not both, and that iOS store builds get no JIT,
and hands the question to this note.
Its [table of systems][r201-sys] puts the PSP and 3DS within reach of interpreters, GameCube, Wii, and PS2 beyond them,
and the N64, PS1, Saturn, and Dreamcast unmeasured on phones; its [Recommendation][r201-rec] is an interpreter first,
a cached or IR interpreter second, and a shared-IR recompiler only if needed,
and its [Implications][r201-impl] have each core declare JIT as required, optional, or not needed.
[`R1-92`][r192-host] counts eight of twelve Nintendo and Sony surveys recording no JIT for App Store apps.

The iOS apps already studied show the pattern.
Delta's public builds appear interpreted, its melonDS recompiler hidden outside beta builds since February 2023
([`R1-65`][r065-proc], an inference there).
Provenance ships a PS2 core in its store build that is playable only with JIT, hides Apple II, Wii, and CD-i there, and,
in an unreleased change, moves the JIT entitlement out of its store variants into a sideload variant
([`R1-66`][r066-jit]).
DolphiniOS cannot ship through the App Store or AltStore PAL ([`R1-17`][r017-forks]);
MeloNX "REQUIRES JIT and CANNOT run without it" ([`R1-14`][r014-ryu]);
Play has no interpreter and crashes at launch without JIT
([`R1-43`][r043-poor]; [Play README][play-readme], "Running on iOS");
Panda3DS has no interpreter at all ([`R1-37`][r037-proc]).
[`R2-02`][r202-host] adds that PPSSPP and melonDS run without fast memory on iOS.
The findings below add Apple's own texts, the routes as they stand on iOS 26, published speeds, and the Rust side.

### Apple's rules on code: guidelines and agreement

The [App Review Guidelines][guide] (last updated 16 October 2026) do not name JIT or recompilation anywhere
(observed; the raw text was searched for both terms).
The bar is general.
Guideline 2.5.2 says apps may not "download, install,
or execute code which introduces or changes features or functionality of the app, including other apps".
In the raw page 2.5.2 carries the marker of the Notarization Review Guidelines, as do 2.5.1, 2.5.19, 4.7, 4.7.2, 4.7.3,
and 4.7.5, so they bind notarized apps outside the store too; 4.7.1 and 4.7.4 do not carry it (observed).

Guideline 4.7 lets "retro game console and PC emulator apps" offer to download games,
with the developer answerable for that software under 4.7.1 to 4.7.5
(privacy, filtering and reporting, payments, an index, and age limits).
4.7.2 bars extending or exposing native platform APIs to that software "without prior permission from Apple";
for an emulator that touches any scripting or API bridge offered to games (inference).
Apple's news post of [13 November 2025][news-2025] records that 4.7.2's wording
and 4.7.5's age mechanism were clarified then.
The 2024 change that first let emulators offer games is older than the earliest post found in Apple's news feed,
of 6 December 2024 (research log: older posts load by script and were not reached); its date, 5 April 2024, is
(from memory), and Delta has been on the App Store since 17 April 2024 ([`R1-65`][r065-sum]).

Guideline 2.5.19, added on 16 October 2026, says: "Don't include any hidden, dormant,
or undocumented features in your app",
and makes hiding them by obfuscation or other methods grounds for removal from the App Store and
for ending the developer account; Apple's [news post][news-2026] calls it a clarification of policy formerly under
2.3.1.
A recompiler compiled into a store build and switched off is such a feature (inference);
Delta's hidden recompiler and Provenance's split variants fit that reading (inference).

The [Apple Developer Program License Agreement][dpla]
(agreement and Schedule 1 last updated 29 October 2026)
is a contract binding through the developer account, beside the guidelines.
Section 3.3.1 B begins: "Except as set forth in the next paragraph,
an Application may not download or install executable code."
Interpreted code may be downloaded only if it keeps the app's primary purpose, does not create a store on the App Store,
and "does not bypass signing, sandbox, or other security features of the OS".
A game run by an interpreter is data within that allowance;
a recompiler's unsigned output is where condition (b) would bite
(inference; the agreement does not mention emulators, searched for "emulat").
Section 3.2 forbids code that would "disable,
hack or otherwise interfere with" the systems' signing or security mechanisms, "or enable others to do so",
and limits iOS, iPadOS, tvOS, visionOS, and watchOS apps to the App Store, TestFlight, and Ad Hoc distribution,
with Custom App Distribution for iOS, iPadOS, macOS, and tvOS (observed).
Separate attachments add alternative distribution: one for the EU, and one for iOS apps in Japan, from iOS 26.2,
and Brazil, from iOS 26.5 (observed).

### Who may hold executable memory on Apple systems

Apple documents one route to JIT for third-party iOS apps: alternative browser engines.
Its [EU page][be-eu] (no date shown) offers authorised browser developers "technologies within the system" including JIT
compilation and multiprocess support, on iOS 17.4 or iPadOS 18 and later, for apps "distributed solely on iOS and/or
iPadOS in the European Union".
The [Japan page][be-jp] gives the same from iOS 26.2 for apps distributed solely in Japan (iPadOS not named).
Both require the engine to pass its web test suite with JIT unavailable too, as under Lockdown Mode,
and set security duties: memory-safe code for web content, pointer authentication, and timely fixes to exploited flaws,
with 30 days given as the example for the simplest classes.
Even the embedded variant must make web browsing the app's primary focus while in use (observed);
an emulator fits neither entitlement (inference).
The search for any other iOS route covered the guidelines, the agreement, the EU and Japan distribution pages,
BrowserEngineKit, and the entitlement pages; none was found.
DolphiniOS's developer reports that a request for JIT under the Digital Markets Act was refused
([`R1-17`][r017-forks]; a lead there).

The browser route shows what a sanctioned iOS JIT looks like ([BrowserEngineKit][bek], iOS 17.4 and iPadOS 18.0 only).
JIT runs only in the engine's web-content extension process, which needs the extended-addressing and JIT entitlements;
hardware keeps each page writable or executable, never both;
the engine flips a region between the two states with calls inlined into the compiler's critical section,
keeps no stack-held values across a flip,
and on arm64e signs the region pointer with pointer authentication and checks it before jumping in
([BrowserEngineKit's page on protecting JIT code][bek-jit]; [Designing your browser architecture][bek-arch]; observed,
paraphrased, listings not read).

The other Apple systems differ as follows.

| System | Executable memory for an emulator | Source |
|---|---|---|
| iOS, iPadOS | None outside browser engines in the EU and Japan | pages above |
| tvOS | No JIT entitlement or BrowserEngineKit found; extended addressing from 14.0 | [entitlement][eva] |
| visionOS | None found; same signing enforcement as iOS | [platform security][sec] |
| macOS | JIT entitlement from 10.7; one JIT region; write or execute per thread | [porting guide][port] |
| Mac Catalyst | Not listed on the JIT entitlement page | [entitlement][ent-jit] metadata |

On macOS the [Hardened Runtime][hardened] disallows JIT unless the entitlement is set,
and entitlements belong to the executable, with libraries and plug-ins inheriting them.
The [porting guide][port] says Apple silicon enables memory protection for every app, Hardened Runtime or not,
that only one JIT region is allowed under the Hardened Runtime,
and that the instruction cache must be invalidated before new code runs.
The looser entitlements for [unsigned executable memory][ent-unsigned]
and [disabling executable-page protection][ent-disable] are not needed by a JIT that uses the JIT flag (inference).
A Catalyst app runs as a macOS process, so the macOS rule would apply
(inference; no Catalyst page confirms it, and [`R3-12`][ph3] owns macOS).
The [extended virtual addressing entitlement][eva]
(iOS, iPadOS, and tvOS 14.0)
enlarges the address space only; it grants no executable memory (observed: the page names none).
The JIT entitlement page itself says that without the entitlement,
frameworks that rely on JIT "may fall back to an interpreter" ([entitlement][ent-jit]).

### Enforcement below the kernel, and the iOS 26 break

[Apple Platform Security, "Operating system integrity"][sec]
(published 28 January 2026)
says the Page Protection Layer and the Secure Page Table Monitor "enforce the execution of signed
and trusted code on all platforms with the exception of macOS".
On A15 and later and M2 and later chips the monitor runs above the kernel
and uses a lower-privileged Trusted Execution Monitor to enforce the code-execution policies; the protections cover iOS,
iPadOS, tvOS, visionOS, and watchOS (observed).
So unsigned executable pages are refused beneath the kernel, and no app-level technique stands in
for an entitlement (inference).
The page does not mention debuggers;
it mentions JIT only where it presents per-thread permission registers as a defence
for code compiled at run time (searched).

Apple has published nothing found on iOS 26 and JIT
(searched the pages above, the developer news feed from December 2024, and the guidelines).
The projects that depend on it say what changed.
DolphiniOS's developer wrote on 11 October 2025
that "Apple made changes in iOS 26 to block existing JIT enablers from working";
DolphiniOS 5.0.0 beta 1 moved to StikDebug 2.3.0 or later and dropped every other enabler
([blog][dios-blog]; a lead as to cause, the project's own statement as to the switch).
[StikDebug's README][sd-readme] marks iOS 26.0 and later "Supported" with "Limited App Availability
(Developers need to update their apps to work.)",
and its [supported-apps list][sd-apps] gives each app a script for iOS and iPadOS 26 and later;
release 3.1.12 of 27 September 2026 mentions fixes for "TXM scripts" ([releases][sd-rel]).
That the change sits in the Trusted Execution Monitor on newer chips is an inference from those words and Apple's page.

### Routes to a recompiler outside the store

On iOS 17.0.1 and later, without a jailbreak, every live route rests on one mechanism:
a sideloaded app signed for development carries the entitlement that lets a debugger attach (`get-task-allow`),
and an attached debugger lets it run memory it wrote
(from memory; the [StikDebug README][sd-readme] states only the precondition).
Developer Mode gates every development-signed install; turning it on needs a restart and the passcode,
and the device warns about "the risks of installing development-signed software" ([Enabling Developer Mode][devmode]).
UTM's documentation adds that many cloud signing services fail for UTM because they use the wrong kind of certificate,
while UTM SE, which has no JIT, works with all of them ([UTM iOS installation][utm-docs]).
Once enabled, JIT lasts until the app is force-quit or purged in the background ([AltJIT][altjit]).

| Route | How it works | iOS versions | State on 2026-12-04 |
|---|---|---|---|
| StikDebug | Debugger on the device over a loopback VPN | 17.4 to 18.x; 26 on per app | 3.2.2; off the App Store |
| StikJIT | StikDebug's framework inside the app | 17.4 on; in-app pairing from 27 | In Manic EMU, a DolphiniOS fork |
| AltJIT | AltServer on a computer on the same network | Page states iOS 17, with limits | No iOS 18 or 26 statement |
| SideJITServer | Server on a computer | iOS 17 and later | Dormant |
| JitStreamer EB | Remote server | Not stated | Archived |
| TrollStore | Entitlements by a signing bug, bar three (below) | 14.0 beta 2 to 16.6.1, 16.7 RC, 17.0 | None later |

Sources by row: [StikDebug README][sd-readme] lines 7, 31, and 41 to 70; [supported apps][sd-apps] lines 9 to 52;
[StikJIT README][sjit] (MPL-2.0); [AltJIT][altjit], which on iOS 17 needs a Mac, USB, and an old pymobiledevice3;
[SideJITServer][sidejit] (GPL-3.0, last push 2025-01-21); [JitStreamer EB][jseb]
(archived, last push 2025-03-22),
rewritten because Apple changed the debugging protocol; and TrollStore's README,
which says it works through a bug in which iOS "does not correctly verify code signatures of binaries in
which there are multiple signers", that iOS 15 on A12 and later bans three entitlements for unsigned code,
and that it can enable JIT from an app from version 2.0.12
(`github.com/opa334/TrollStore`, not linked because the repository holds the exploit; README only).
The tools speak the device services Xcode uses: [idevice][idevice], an MIT-licensed Rust library behind StikDebug,
says it does on the device what a Mac normally would.

StikDebug's list names DolphiniOS, ARMSX2, Flycast-iOS, MeloNX, an RPCS3 port, UTM, Manic EMU, and XeniOS for iOS 26,
and not PPSSPP, Play, Delta, Provenance, or RetroArch
(searched the [list][sd-apps]); [Flycast-iOS's README][flycast-ios] names StikDebug as required.
On iOS 26 an app cooperates in one of two ways: StikDebug runs a script for it,
one of two shared scripts for most listed apps, or the app links StikJIT and enables JIT itself,
with in-app pairing from iOS 27 ([supported apps][sd-apps]; [StikJIT README][sjit]).
What the scripts and the framework need from the app is in their code and in StikJIT's integration guide,
not read here because StikJIT is not yet in the register; this note proposes it as other (MPL-2.0),
under which nothing is restricted (research log).
The user's cost, added up (inference from the sources cited): a computer once for pairing
([AltStore JIT page][alt-jit]; [ARMSX2 iOS installation][armsx2-ios]),
Developer Mode, an Apple account, a VPN profile, and a fresh enable after each cold start ([AltJIT][altjit]).
Under AltStore Classic apps expire after 7 days and at most 3 are installed
([AltStore comparison][alt-cmp]); that the 7 days come from a free account's signing is (from memory).
[LiveContainer][livec] (AGPL-3.0) runs apps inside one signed app to escape a free developer account's limit of 3 apps
and 10 app IDs, and hands JIT to StikDebug.
Apple changed the debugging protocol, which forced JitStreamer EB's rewrite
([JitStreamer EB][jseb]);
SideJITServer gives iOS 17 as its floor, and StikDebug says versions before 17.4 use different connection protocols
([SideJITServer][sidejit]; [StikDebug README][sd-readme]),
so the change is placed at iOS 17 (inference). iOS 26 then broke all but StikDebug
([blog][dios-blog]; a lead); iOS 18 broke none, by StikDebug's table.

### Alternative distribution in the EU and Japan

AltStore PAL installs notarized apps that do not expire, in the EU, Japan, and Brazil
([AltStore comparison][alt-cmp]),
and its [developer rules][alt-guide]
(last updated 10 April 2025)
require Apple's notarization guidelines, 2.5.2 among them (inference from the markers above for 2.5.2).
Brazil's alternative distribution starts with iOS 26.5 under the agreement's attachment for Japan
and Brazil ([agreement][dpla]).
Apple's [EU][dma-eu] and [Japan][dist-jp] distribution pages state the notarization check in the same words:
"They cannot download executable code, read outside of the container,
or direct users to lower the security on their system or device."
Japan's marketplaces start with iOS 26.2 under the Mobile Software Competition Act ([Apple news][news-jp]).
A notarized app is signed by Apple and is not development-signed, so no debugger can grant it JIT (inference).
DolphiniOS states on its [beta page][dios-beta] (5.0.0b6 of 16 June 2026) that AltStore PAL is not compatible with it.
AltStore's comparison lists "Supports JIT" under PAL and not under Classic,
while its [JIT page][alt-jit] describes JIT only for apps sideloaded with AltStore Classic;
the row is read here as PAL distributing StikDebug, a tool, not as JIT for PAL apps (inference; unexplained there).

### What ships without JIT, and how fast

| App | On the App Store (lookup, 2026-12-04) | Engine without JIT | Stated loss |
|---|---|---|---|
| PPSSPP | Yes, 1.20.4 | IR interpreter | Slower processor emulation; JIT would save battery |
| Delta | Yes, 2.0.2, iOS 17.4 minimum | Interpreted cores ([`R1-65`][r065-proc]) | DS fast-forward capped |
| Provenance | Yes, 3.3.0 | Per core; 3DS falls back to an interpreter | PS2 unplayable; systems hidden |
| RetroArch | Yes, 1.22.2 | JIT cores off ([`R1-19`][r019-hosts]) | Not stated |
| UTM SE | Yes, 5.0.9, iOS 15.0 minimum | Threaded interpreter of QEMU's IR | "much slower"; four guest families |
| DolphiniOS | No | A no-JIT mode in betas | "unplayably slow frame rates" |
| Play, MeloNX | No | None | Cannot run |

Listings are from the [App Store lookup service][itunes];
DolphiniOS's cells from its [JIT help][dios-help] and [beta page][dios-beta];
the other cells from the sources below and the notes linked.
PPSSPP's [App Store launch post][pp-store]
(15 May 2024)
says iOS devices are "generally fast enough to run nearly all PSP games at full speed anyway,
as the PSP CPU is not that expensive to emulate, thanks to our efficient IR-based caching interpreter";
its [iOS page][pp-ios] (undated) adds that sideloading for JIT is "not that critical for PSP emulation performance".
[Release 1.18][pp-118] (3 November 2024) lists iOS-specific interpreter work,
and [issue 19143][pp-19143] says the IR interpreter mattered more once iOS joined the primary platforms.
[Pull request 19262][pp-19262] reports 5 to 7 % from interpreter-only IR instructions, a per-block downcount,
and a load-elimination pass, possibly mostly from the downcount change.
[Pull request 22587][pp-22587] (merged 15 October 2026) is the one Apple-hardware measurement found:
on an M1 the branch, which chains IR blocks and makes two smaller changes,
cut wall time by 1.5 to 8.4 % across ten games, with no figure for chaining alone; profiling, on hardware not named,
showed the IR interpreter at 47 to 78 % of the emulation thread; it also found Clang keeps threaded dispatch
(about 190 indirect jumps) only while the shared tail stays small, and that one merged jump was 10 to 15 % slower.
That description says it was written with an AI tool (observed).

Azahar's [release 2127.0][az-2127] (23 November 2026) says its rewritten interpreter lets "devices as old
as the iPhone XS" run "with playback speeds of over 200%", naming no game or method;
review comments on [pull request 2376][az-2376] record single-digit frame rates with one low-level system module on,
and ask that the old interpreter stay for Apple users for a release or two (observed).
UTM's [README][utm] says UTM SE "uses a threaded interpreter which performs better than a traditional interpreter
but still slower than JIT"; its [documentation][utm-docs] aims it at small systems such as DOS. iSH,
an x86 Linux shell on the App Store,
chains small handlers by tail calls and reports "a speedup of roughly 3-5x compared to emulation using a simpler switch
dispatch" ([iSH README][ish]; no method).
Provenance's [performance page][prov-perf] claims 60 of 60 frames on an iPhone 12 for NES, SNES, GBA, Genesis, PS1,
and N64 Ocarina of Time, 55 to 60 for Dreamcast, 25 to 45 for GoldenEye 007, and 30 to 50 for PSP,
"with default settings" but with no app version, OS, JIT state, or test date
(the page shows only that it was last updated 9 months ago),
so it is a claim and not a result (observed); it names a JIT-less Flycast core for the Dreamcast.
Delta 2.0.2 (23 November 2026) allows fast-forward up to 8 times, systems unstated ([release notes][delta-notes]).

No source read gives a measured ratio between an interpreter and a JIT on an Apple chip
(searched PPSSPP's news posts from 1.18 to 1.20, its iOS page and issues, Azahar's pull request, UTM's pages,
and Delta's notes).

### Which systems fit an interpreter's budget

A recent iPhone has two performance cores: the A19's run at up to 4.26 GHz and the A18's at 4.04 GHz,
with four efficiency cores, and the A12 of the iPhone XS at 2.49 GHz
([A19][wp-a19], [A18][wp-a18], [A12][wp-a12]; secondary; the A18 figure is tagged "citation needed").
The table divides one A19 performance core by each system's summed main-processor clock, with clocks from the primers
([`R1-01`][r101], [`R1-02`][r102], [`R1-03`][r103]) and [`R1-20`][r020-stores] for the PSP.

| Guest | Summed main-processor clock | A19 cycles per guest cycle | Against the PSP |
|---|---|---|---|
| PS1 | 33.9 MHz | about 126 | 9.8 times |
| Saturn (two SH-2 and a 68000) | about 68.5 MHz | about 62 | 4.9 times |
| DS (ARM9 and ARM7) | 99 MHz | about 43 | 3.4 times |
| N64 (CPU and RSP) | 156 MHz | about 27 | 2.1 times |
| Dreamcast (SH-4) | 200 MHz | about 21 | 1.7 times |
| 3DS (one of two ARM11 cores) | 268 MHz | about 16 | 1.2 times |
| PSP | 333 MHz | about 12.8 | anchor |
| GameCube | 486 MHz | about 8.8 | 0.69 times |
| Wii | 729 MHz | about 5.8 | 0.46 times |
| PS2 (main CPU only) | 295 MHz, plus vector units and I/O processor | under 14.4 | below, once the rest counts |

(Calculated: 4.26 GHz divided by the summed clock; the last column divides each budget by the PSP's.)
The 3DS row counts one ARM11 core because the other runs system software that high-level emulation replaces (inference);
counting both, 536 MHz, gives about 7.9 cycles, 0.62 times the PSP.
Every system up to the Dreamcast has at least the budget of the PSP, which PPSSPP runs interpreted,
so an interpreter as efficient as PPSSPP's would reach full speed for them on an A18- or A19-class iPhone; GameCube,
Wii, and PS2 fall below, matching Dolphin's and Play's statements (inference).
The estimate has limits.
Clocks are not instruction rates, and games leave processors idle:
Azahar's 200 % on an A12 would leave under 4.7 host cycles per ARM11 cycle at full load
(calculated: 2.49 GHz over twice 268 MHz),
too few for an interpreter, so the guest must be idle much of the time and the anchors flatter interpreters (inference).
PSP and 3DS emulators replace system software at a high level, which cuts guest work (inference),
and cycle-level accuracy, as in Saturn emulation, multiplies cost (inference).
A third guest thread lands on an efficiency core (inference from the core counts).
Provenance's device classes agree in direction: PS1 and N64 from the iPhone 8, Dreamcast and PSP from the iPhone 11
([performance page][prov-perf]; a claim).
The approved notes record interpreters for later systems,
such as RPCS3's for the Cell ([`R1-21`][r021-ps3]) and Cemu's forced-interpreter option ([`R1-17`][r017-hard]),
but none that reaches playable speed for the Xbox, Xbox 360, PS3, Wii U, or Switch
(searched; [`R1-14`][r014-ryu], [`R1-24`][r024-xenia]).

### Rust on iOS: targets and packaging

In the [rustc book][rustc-ios] for Rust 1.100.1, aarch64-apple-ios, aarch64-apple-ios-sim,
and x86_64-apple-ios are Tier 2 without host tools, with the full standard library;
the [Mac Catalyst targets][rustc-macabi] are too.
Tier 2 is "guaranteed to build", but "Automated tests are not always run
so it's not guaranteed to produce a working build" ([platform support][rustc-plat]); device testing falls to Rustalgia
(inference, for [`R4-11`][n411]).
The targets need Xcode's SDKs, and the minimum is iOS 10.0, raised per binary by the deployment target.

[The Rust Reference][linkage] recommends the staticlib crate type for linking Rust into a non-Rust app,
warns that "Multiple Rust staticlib files are likely to conflict",
and requires the unwind panic strategy throughout an artifact that may unwind.
So every core and the glue for iOS go into one static library (inference).
Apple's [XCFramework guide][xcf] tells builds outside Xcode to make one static library per platform,
keep device and simulator libraries separate, and combine them with xcodebuild;
dynamic linking on iOS needs framework bundles, so a cdylib is not the route (inference);
Apple's bundle table allows dynamic libraries there, so this is a project choice ([`R4-04`][r404-link]).
The XCFramework step runs only on macOS (inference; see [`R4-12`][r412-ios]).
Bitcode is no constraint: the App Store stopped accepting it from Xcode 14 ([release notes][xcode14]).
Mozilla shipped its Rust components to Firefox for iOS as one XCFramework library behind a Swift package
([rust-components-swift][mozilla-rcs], now deprecated; Firefox for iOS now uses a local Swift package:
[`R4-02`][r402-ship]); [UniFFI's Xcode guide][uniffi-xcode] leaves the staticlib build to the project.
[`R2-10`][r210-bind] has the binding tools.

### Designs that need no executable memory

Wasmtime's [platform document][wt-plat]
(commit `26f6ca5`)
says its compilers need a host "which supports creating executable memory pages on-the-fly",
in ahead-of-time and JIT modes alike, and that one precompiled module cannot yet be linked in statically
(lines 26 to 32); so its ahead-of-time path also maps code at load time (inference).
Where native code is not available it uses Pulley, an interpreter fed by a Cranelift back end
(lines 10 to 13 and 39 to 60), which "will never be as fast as native Cranelift backends".
One IR and one front end feed a native and an interpretable back end, so the choice is configuration,
not a second translator (inference); that is [`R2-01`][r201-rec]'s shared IR made real in Rust.
[Pulley's README][pulley] gives portability as its primary goal and fast interpretation as its second,
and describes cheap variable-length decoding, operands decoded inside each handler, fused instructions,
and one definition from which decoder, encoder, and disassembler come (lines 26 to 104; observed).
Wasmtime's [workspace manifest][wt-cargo] declares build settings for Pulley tail calls among its custom settings
(lines 248 to 251; observed; Wasmi's tail-call dispatch is in [`R4-08`][r408-interp]);
that they are opt-in and gate tail-call dispatch is an inference from their names,
and Rust's explicit tail calls are still experimental ([tracking issue 112788][rust-112788], updated 2026-11-03).

[wasm3's design note][wasm3-interp] chains operations, each calling the next, relying on the C compiler's tail calls,
and reports code "around 4-15X slower than compiled code" on x86 (lines 41 and 86 to 88).
The threaded back end UTM SE uses describes itself as chaining short native routines already in the binary,
for hosts without writable-and-executable mappings
(`ktemkin/qemu`, branch `with_tcti`, first nine lines;
not linked because the rest is an operation-level listing in a walled repository);
the run-time translation is then a list of addresses, which is data (inference).
QEMU's own portable interpreter is, in its documentation's words, slow and "not recommended for normal use"
([QEMU build platforms][qemu-plat]), so threading, not interpretation as such, made QEMU usable on iOS (inference).

Ahead-of-time translation linked into the signed binary is app code, reviewed with the app,
so 2.5.2 and 3.3.1 B do not reach it (inference);
[cranelift-object][cl-object] 0.138.1 writes native object files that could be linked in.
But the developer does not have the user's games, translating on the device is run-time code generation,
and game-specific translation needs game code and symbol data the project may not obtain
([`R2-01`][r201-aot]; inference).

### Legal and policy risks

- A store build carrying a recompiler, entitlement, or core it cannot use risks removal from the App Store under 2.5.19,
  and the account under the same rule
  ([guide][guide]; inference, since the guideline names hidden, dormant,
  or undocumented features and not entitlements or cores); rejection at review is part of the inference;
  Provenance's split is the visible response ([`R1-66`][r066-jit]).
- Rustalgia code that drove a JIT enabler, or a build that told users how to defeat signing,
  could be read as enabling others to interfere with signing under the agreement's section 3.2 ([agreement][dpla]);
  the risk is contractual, to the developer account, and arises only if the project holds one (inference).
- A sideload-only build is outside review but inside Apple's account terms,
  since users sign it with their own accounts (inference);
  whether a free account may run third-party apps was not checked against the agreement.
- Pointing users to LiveContainer inherits its purpose of escaping the free account's limits,
  and to TrollStore or old iOS versions, signature-verification bugs (inference from their READMEs).
- Translating games ahead of time would embed the game's expression in Rustalgia's binary
  (inference; [`R2-01`][r201-aot] records the decompilation dependency).

### Corrections to approved notes

- [`R2-01`][r201-host] says Apple offers JIT "to alternative browser engines in the EU only";
  since iOS 26.2 Japan is covered too ([Japan page][be-jp]), and Guideline 2.5.6 names "the EU and Japan".
- [`R2-01`][r201-rustgen] gives Rust's iOS targets as Tier 2 without host tools;
  the simulator and Mac Catalyst targets share that tier ([rustc book][rustc-ios]).

## Options and trade-offs

The options are not exclusive: the store build is the base, and the others add to it or bound it.

### 1. App Store build with interpreters only

- **What:** one store build for iPhone, iPad, and Apple TV with plain and cached or IR interpreters,
  no recompiler compiled in, and only systems that reach full speed that way.
- **Costs:** no system above the PSP-and-3DS class; more battery than a JIT, as PPSSPP says
  ([iOS page][pp-ios]);
  dispatch speed rests on compiler behaviour stable Rust does not guarantee ([tracking issue][rust-112788]).
- **Gains:** the widest reach and an install anyone can do; one engine set for iOS and the web
  ([`R2-01`][r201-host], citing wasm3's README),
  and for tvOS and visionOS too (inference from the table of Apple systems); no conflict with 2.5.2, 2.5.19, or 3.3.1 B.
- **Used by:** PPSSPP, Delta, UTM SE, and RetroArch run interpreters in their store builds
  (table above);
  none is shown to leave its recompiler out of the binary,
  and Provenance's store build still ships a core that needs JIT ([`R1-66`][r066-jit]).

### 2. A JIT build for sideloading, beside the store build

- **What:** a separate development-signed variant with the recompiler and the debugging entitlement,
  sideloaded by the user, who gets JIT from StikDebug or a successor.
- **Costs:** the user needs a computer once ([AltStore JIT page][alt-jit]), Developer Mode
  ([Developer Mode][devmode]),
  a VPN, 7-day expiry under AltStore Classic
  ([AltStore comparison][alt-cmp]),
  and a re-enable after each cold start ([AltJIT][altjit]);
  iOS 26 needs app-side cooperation and a script or framework from StikDebug
  ([StikDebug README][sd-readme]);
  iOS 17 and iOS 26 each broke a generation of these tools ([JitStreamer EB][jseb]; [blog][dios-blog], a lead).
- **Gains:** the only route to a recompiler on iOS 17.0.1 and later without a jailbreak; it opens GameCube, Wii,
  and PS2-class systems that interpreters are not expected to reach
  (inference from the [budget table](#which-systems-fit-an-interpreters-budget)).
- **Used by:** Provenance (unreleased split), UTM beside UTM SE, PPSSPP's sideloaded builds, DolphiniOS, ARMSX2, MeloNX,
  and XeniOS ([`R1-66`][r066-jit]; [UTM iOS installation][utm-docs]; [PPSSPP iOS page][pp-ios];
  [supported apps][sd-apps]).

### 3. EU, Japanese, and Brazilian alternative distribution

- **What:** ship through AltStore PAL or a Japanese marketplace, or by web distribution, instead of or beside the store.
- **Costs:** the notarization check still bars downloaded executable code, 2.5.2, 2.5.19,
  and most of 4.7 still apply ([guidelines][guide]), and the build is Apple-signed, so it gets no JIT
  ([EU page][dma-eu]; [Japan page][dist-jp]; inference);
  reach is limited to the EU, Japan, and Brazil ([AltStore comparison][alt-cmp]; [agreement][dpla]).
- **Gains:** escapes 4.7.1 and 4.7.4, which apply only to the store
  (inference from the markers); a home for the store build where the App Store refuses it.
- **Used by:** Delta on AltStore PAL and UTM SE on alternative marketplaces
  ([`R1-65`][r065-dist]; [UTM iOS installation][utm-docs]); DolphiniOS cannot use it ([beta page][dios-beta]).

### 4. Ahead-of-time translation linked into the app

- **What:** translate guest code before release and link the output into the signed binary.
- **Costs:** needs the game at build time, which the project may not obtain,
  and symbol data from decompilations that [ADR 0006][adr6] closes;
  code that appears at run time still needs an engine ([`R2-01`][r201-aot]); each new game is a new submission
  (inference); the legal risk above.
- **Gains:** native speed without executable memory, for a fixed program (inference).
- **Used by:** N64: Recompiled and Play's sound-file player on other hosts ([`R2-01`][r201-aot]);
  no iOS emulator found doing it for user-supplied games.

### 5. Leaving systems that need a recompiler off iOS

- **What:** offer on iOS only the systems that run interpreted, and say so; GameCube, Wii, PS2,
  and later stay on hosts with JIT.
- **Costs:** iOS users lose those systems; the line has to be measured, not guessed
  ([`R5-07`][ph5]; [table](#which-systems-fit-an-interpreters-budget)).
- **Gains:** no sideload variant to maintain against each iOS release; no review risk from cores that cannot run.
- **Used by:** Provenance hides Apple II, Wii, and CD-i from its store build ([`R1-66`][r066-jit]); DolphiniOS, Play,
  and the Switch emulators have no store build at all
  ([`R1-17`][r017-forks]; [`R1-43`][r043-poor] and the [App Store lookup](#what-ships-without-jit-and-how-fast);
  [`R1-14`][r014-ryu]).

### Recommendation

Plan the iOS store build on options 1 and 5, for the systems up to the Dreamcast, PSP, and 3DS, with GameCube, Wii, PS2,
and later left off and [`R5-07`][ph5] confirming the line;
keep the recompiler in a separate crate behind a build feature that store builds never enable,
with each core declaring and detecting JIT as [`R2-01`'s Implications][r201-impl] propose,
and make any JIT build an option 2 variant, sideloaded and development-signed, whose enabler the user installs.
The reasons: on iOS Apple grants executable memory to no emulator on any distribution channel,
2.5.19 makes a dormant recompiler a review risk, the interpreter budget covers most of the roadmap's systems,
and the sideload route broke at iOS 17 and again at iOS 26; option 3 adds reach without JIT, option 4 is left out,
and the owner decides.

## Implications for Rustalgia

- **The engine contract** ([`R2-01`][r201-impl], an ADR on the engine) takes from
  [Designs](#designs-that-need-no-executable-memory) and the Recommendation: the recompiler is a separate crate behind a
  build feature, the store build compiles without it, and each core declares and detects JIT.
  [`R4-08`][n408] decides whether one IR lowers to both native code and an interpretable form.
- **[`R5-07`][ph5]** measures a cached interpreter for the PS1 or N64 and a toy recompiler on a named iPhone,
  with games, method, and energy recorded, since no source read gives an interpreter-to-JIT ratio on Apple chips
  ([What ships without JIT](#what-ships-without-jit-and-how-fast)); Rust dispatch forms belong in the same run.
- **Store policy ([`R3-03`][ph3])** inherits 2.5.19 against dormant features, 2.5.2 as a notarization rule,
  4.7.2 on exposing native APIs to games, the agreement's sections 3.2 and 3.3.1 B,
  and the finding that no alternative channel carries JIT
  ([Apple's rules](#apples-rules-on-code-guidelines-and-agreement)).
- **System scope ([`R6-01`][ph6])** takes the budget table: on iOS,
  systems up to the Dreamcast and 3DS class are candidates; GameCube, Wii, PS2, and later are not,
  unless a JIT variant is chosen ([Which systems](#which-systems-fit-an-interpreters-budget)).
- **The roadmap risk "iPhone may rule out dynamic recompilation"** ([risks][risks]) is answered
  for every channel Apple signs: it does; what remains is where the interpreter line falls,
  which [`R5-07`][ph5] settles.
- **Builds and packaging ([`R4-11`][n411], [`R4-12`][n412])**: one Rust staticlib for every core and the glue,
  packaged as an XCFramework on a macOS runner, and device testing of Tier 2 targets
  ([Rust on iOS](#rust-on-ios-targets-and-packaging)).

## Open questions

- Where exactly does the interpreter line fall for the PS1, N64, Saturn, and Dreamcast on a named iPhone,
  and at what energy cost?
  Only a run can answer it; [`R5-07`][ph5] measures it.

## Sources

Every source was read on 2026-12-04; a commit in an address fixes its version, and other versions are given here.
Notes of this repository were read on `main` at the same date.

- Notes of this repository: [`R2-01`][r201-host], [`R2-02`][r202-host], [`R2-10`][r210-cross], [`R1-92`][r192-host],
  [`R0-03`][r003-apple], the primers [`R1-01`][r101], [`R1-02`][r102], and [`R1-03`][r103],
  the surveys [`R1-14`][r014-ryu], [`R1-17`][r017-forks], [`R1-19`][r019-hosts], [`R1-20`][r020-stores],
  [`R1-21`][r021-ps3], and [`R1-24`][r024-xenia], and the studies of [Delta][r065-proc], [Provenance][r066-jit],
  [PPSSPP][r044-proc], [Azahar][r036-proc], [Panda3DS][r037-proc], [Play][r043-proc], and [melonDS][r034-proc];
  the research roadmap's [risks and open questions][risks].
- Apple, policy: [App Review Guidelines][guide]
  (last updated 16 October 2026);
  [Apple Developer Program License Agreement][dpla]
  (29 October 2026; schedules 13 October, exhibits 18 November);
  news posts of [16 October 2026][news-2026], [13 November 2025][news-2025], and [17 December 2025][news-jp];
  [alternative browser engines in the EU][be-eu] (undated) and [in Japan][be-jp]
  (iOS 26.2); [apps in the EU][dma-eu] (undated) and [distribution in Japan][dist-jp] (iOS 26.2).
- Apple, technical: [BrowserEngineKit][bek]
  (iOS 17.4),
  [BrowserEngineKit's page on protecting JIT code][bek-jit]
  and [Designing your browser architecture][bek-arch] (undated); entitlements for [JIT][ent-jit],
  [unsigned executable memory][ent-unsigned], [disabling executable-page protection][ent-disable]
  (macOS 10.7),
  and [extended virtual addressing][eva]
  (iOS 14.0);
  [Hardened Runtime][hardened]; [Porting compilers][port]; [Enabling Developer Mode][devmode]; [XCFramework guide][xcf];
  [Xcode 14 release notes][xcode14]; [Apple Platform Security][sec]
  (28 January 2026); the [App Store lookup service][itunes].
- Tools and routes: StikDebug [README][sd-readme] and [supported apps][sd-apps] at `63713ea`,
  and [releases][sd-rel] to 3.2.2; [StikJIT][sjit]
  (last push 2026-11-08),
  [idevice][idevice] (2026-12-02), [SideJITServer][sidejit], [JitStreamer EB][jseb],
  [LiveContainer][livec] (2026-11-27), and TrollStore
  (`github.com/opa334/TrollStore`, not linked: the repository holds the exploit),
  READMEs on the default branch; AltStore's [JIT page][alt-jit], [AltJIT][altjit],
  and [comparison of PAL and Classic][alt-cmp] (undated), and [developer rules][alt-guide] (last updated 10 April 2025).
- Emulators: DolphiniOS [JIT help][dios-help] and [beta page][dios-beta] (5.0.0b6),
  and its developer's [blog post][dios-blog] of 11 October 2025
  (a lead);
  [ARMSX2 iOS installation][armsx2-ios]; [Play README][play-readme] at `1f27232`; PPSSPP [App Store post][pp-store],
  [iOS page][pp-ios], [1.18 notes][pp-118], [issue 19143][pp-19143], and pull requests [19262][pp-19262],
  [22587][pp-22587], and [23165][pp-23165]; Azahar [2127.0][az-2127] and [pull request 2376][az-2376]; [UTM README][utm]
  (last push 2026-11-18)
  and [UTM iOS installation][utm-docs]; [iSH README][ish]; [Flycast-iOS README][flycast-ios]
  (last push 2026-01-23); Provenance's [performance page][prov-perf]; Delta's [release notes][delta-notes] (to 2.0.2).
- Rust and design: rustc book [platform support][rustc-plat], [iOS][rustc-ios], and [Mac Catalyst][rustc-macabi],
  and [The Rust Reference, linkage][linkage]
  (Rust 1.100.1);
  [tracking issue 112788][rust-112788]; Wasmtime [platform support][wt-plat], [Pulley README][pulley],
  and [workspace manifest][wt-cargo] at `26f6ca5`; [cranelift-object][cl-object] 0.138.1;
  [wasm3 interpreter design][wasm3-interp] at `28ecb9a`; [QEMU build platforms][qemu-plat] (master);
  [UniFFI Xcode guide][uniffi-xcode] ("latest"); [rust-components-swift][mozilla-rcs]
  (last push 2025-12-02);
  the QEMU fork's threaded back end (`ktemkin/qemu`, branch `with_tcti`, first nine lines; not linked, walled listing).
- Reference: Wikipedia, [Apple A12][wp-a12], [Apple A18][wp-a18], and [Apple A19][wp-a19], at the revisions linked.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[risks]: ../../../roadmap/research.md#risks-and-open-questions
[r201-host]: ../techniques/R2-01-cpu-execution.md#host-rules-for-generated-code
[r201-sys]: ../techniques/R2-01-cpu-execution.md#which-systems-need-which-strategy
[r201-rustgen]: ../techniques/R2-01-cpu-execution.md#rust-code-generators-and-executable-memory
[r201-aot]: ../techniques/R2-01-cpu-execution.md#ahead-of-time-translation
[r201-rec]: ../techniques/R2-01-cpu-execution.md#recommendation
[r201-impl]: ../techniques/R2-01-cpu-execution.md#implications-for-rustalgia
[r202-host]: ../techniques/R2-02-memory.md#host-support-page-size-and-the-address-space-budget
[r210-cross]: ../techniques/R2-10-core-and-frontend.md#crossing-languages-and-hosts
[r210-bind]: ../techniques/R2-10-core-and-frontend.md#binding-tools-and-their-licences
[r192-host]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r003-apple]: ../policy/R0-03-licence-strategy.md#apples-app-store
[r101]: ../systems/overview/R1-01-primer-8-and-16-bit.md
[r102]: ../systems/overview/R1-02-primer-32-and-64-bit.md
[r103]: ../systems/overview/R1-03-primer-sixth-generation.md
[r014-ryu]: ../systems/nintendo/R1-14-nintendo-switch-family.md#ryujinxs-successors
[r017-forks]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphins-forks-and-ports
[r019-hosts]: ../systems/sony/R1-19-playstation-2-family.md#frontends-stores-and-hosts
[r020-stores]: ../systems/sony/R1-20-psp-and-vita-family.md#frontends-and-stores
[r017-hard]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#what-makes-the-family-hard
[r021-ps3]: ../systems/sony/R1-21-playstation-3-4-5-family.md#playstation-3-emulators
[r024-xenia]: ../systems/microsoft/R1-24-xbox-family.md#xbox-360-xenia-and-its-forks
[r034-proc]: ../../emulators/nintendo/R1-34-melonds.md#processor-execution-and-its-cost-model
[r036-proc]: ../../emulators/nintendo/R1-36-azahar.md#processor
[r037-proc]: ../../emulators/nintendo/R1-37-panda3ds.md#processor-and-memory
[r043-proc]: ../../emulators/sony/R1-43-play.md#processor-execution
[r043-poor]: ../../emulators/sony/R1-43-play.md#what-works-poorly
[r044-proc]: ../../emulators/sony/R1-44-ppsspp.md#processor-and-memory
[r065-proc]: ../../emulators/multi-system/R1-65-delta.md#processor-execution
[r065-dist]: ../../emulators/multi-system/R1-65-delta.md#distribution-and-build-variants
[r065-sum]: ../../emulators/multi-system/R1-65-delta.md#summary
[r066-jit]: ../../emulators/multi-system/R1-66-provenance.md#jit-and-the-store-build
[guide]: https://developer.apple.com/app-store/review/guidelines/
[dpla]: https://developer.apple.com/support/terms/apple-developer-program-license-agreement/
[news-2026]: https://developer.apple.com/news/?id=92th7e5i
[news-2025]: https://developer.apple.com/news/?id=ey6d8onl
[news-jp]: https://developer.apple.com/news/?id=074b3wzz
[be-eu]: https://developer.apple.com/support/alternative-browser-engines/
[be-jp]: https://developer.apple.com/support/alternative-browser-engines-jp/
[dma-eu]: https://developer.apple.com/support/dma-and-apps-in-the-eu/
[dist-jp]: https://developer.apple.com/support/app-distribution-in-japan/
[bek]: https://developer.apple.com/documentation/browserenginekit
[bek-jit]: https://developer.apple.com/documentation/browserenginekit/protecting-code-compiled-just-in-time
[bek-arch]: https://developer.apple.com/documentation/browserenginekit/designing-your-browser-architecture
[ent-jit]: https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-jit
[ent-unsigned]: https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-unsigned-executable-memory
[ent-disable]: https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.disable-executable-page-protection
[eva]: https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.developer.kernel.extended-virtual-addressing
[hardened]: https://developer.apple.com/documentation/security/hardened-runtime
[port]: https://developer.apple.com/documentation/apple-silicon/porting-just-in-time-compilers-to-apple-silicon
[devmode]: https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device
[xcf]: https://developer.apple.com/documentation/xcode/creating-a-multi-platform-binary-framework-bundle
[xcode14]: https://developer.apple.com/documentation/xcode-release-notes/xcode-14-release-notes
[sec]: https://support.apple.com/guide/security/operating-system-integrity-sec8b776536b/web
[itunes]: https://itunes.apple.com/search
[sd-readme]: https://github.com/StikDebug/StikDebug/blob/63713ea2100660dc7066ee0e8d962858026f97aa/README.md
[sd-apps]: https://github.com/StikDebug/StikDebug/blob/63713ea2100660dc7066ee0e8d962858026f97aa/SUPPORTED_APPS.md
[sd-rel]: https://github.com/StikDebug/StikDebug/releases
[sjit]: https://github.com/StikDebug/StikJIT
[idevice]: https://github.com/jkcoxson/idevice
[sidejit]: https://github.com/nythepegasus/SideJITServer
[jseb]: https://github.com/jkcoxson/JitStreamer-EB
[livec]: https://github.com/LiveContainer/LiveContainer
[alt-jit]: https://faq.altstore.io/altstore-classic/enabling-jit.md
[altjit]: https://faq.altstore.io/altstore-classic/enabling-jit/altjit.md
[alt-cmp]: https://faq.altstore.io/altstore-pal-v.-altstore-classic.md
[alt-guide]: https://faq.altstore.io/developers/app-guidelines.md
[dios-help]: https://dolphinios.oatmealdome.me/jit-help
[dios-beta]: https://dolphinios.oatmealdome.me/beta
[dios-blog]: https://oatmealdome.me/blog/dolphinios-5-0-0-beta-1/
[armsx2-ios]: https://armsx2.net/docs/ios-installation
[play-readme]: https://github.com/jpd002/Play-/blob/1f27232772e484bfb79364b751b84f41f4c87481/README.md
[pp-store]: https://www.ppsspp.org/news/live-on-app-store/
[pp-ios]: https://www.ppsspp.org/docs/reference/ios-support/
[pp-118]: https://www.ppsspp.org/news/release-1.18/
[pp-19143]: https://github.com/hrydgard/ppsspp/issues/19143
[pp-19262]: https://github.com/hrydgard/ppsspp/pull/19262
[pp-22587]: https://github.com/hrydgard/ppsspp/pull/22587
[pp-23165]: https://github.com/hrydgard/ppsspp/pull/23165
[az-2127]: https://github.com/azahar-emu/azahar/releases/tag/2127.0
[az-2376]: https://github.com/azahar-emu/azahar/pull/2376
[utm]: https://github.com/utmapp/UTM
[utm-docs]: https://docs.getutm.app/installation/ios/
[ish]: https://github.com/ish-app/ish
[flycast-ios]: https://github.com/chachillie/Flycast-iOS
[prov-perf]: https://wiki.provenance-emu.com/platforms-and-performance/performance-optimization
[delta-notes]: https://faq.deltaemulator.com/release-notes
[rustc-plat]: https://doc.rust-lang.org/rustc/platform-support.html
[rustc-ios]: https://doc.rust-lang.org/rustc/platform-support/apple-ios.html
[rustc-macabi]: https://doc.rust-lang.org/rustc/platform-support/apple-ios-macabi.html
[linkage]: https://doc.rust-lang.org/reference/linkage.html
[rust-112788]: https://github.com/rust-lang/rust/issues/112788
[wt-plat]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/docs/stability-platform-support.md
[pulley]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/pulley/README.md
[wt-cargo]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/Cargo.toml
[cl-object]: https://docs.rs/cranelift-object/0.138.1/cranelift_object/
[wasm3-interp]: https://github.com/wasm3/wasm3/blob/28ecb9af6d2040e474a70f7cb7f43666740141fb/docs/Interpreter.md
[qemu-plat]: https://www.qemu.org/docs/master/about/build-platforms.html
[uniffi-xcode]: https://mozilla.github.io/uniffi-rs/latest/swift/xcode.html
[mozilla-rcs]: https://github.com/mozilla/rust-components-swift
[wp-a12]: https://en.wikipedia.org/w/index.php?title=Apple_A12&oldid=1378781531
[wp-a18]: https://en.wikipedia.org/w/index.php?title=Apple_A18&oldid=1384609758
[wp-a19]: https://en.wikipedia.org/w/index.php?title=Apple_A19&oldid=1387052784
[r404-link]: ../rust-stack/R4-04-rust-with-c-and-cpp.md#linking-and-packaging-on-each-host
[r402-ship]: ../rust-stack/R4-02-rust-with-swift.md#projects-that-ship-rust-inside-swift-apps
[r408-interp]: ../rust-stack/R4-08-recompilation-in-rust.md#interpreters-that-need-no-code-generation
[r412-ios]: ../rust-stack/R4-12-workspace-and-releases.md#ios-builds-xcframework-symbols-and-size
[n402]: ../rust-stack/R4-02-rust-with-swift.md
[n408]: ../rust-stack/R4-08-recompilation-in-rust.md
[n411]: ../rust-stack/R4-11-devices-and-ci.md
[n412]: ../rust-stack/R4-12-workspace-and-releases.md
