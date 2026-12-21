---
title: Supply chain, minimum Rust version, and the policy on unsafe code
roadmap_item: R4-13
status: approved
date: 2026-12-07
---

# Supply chain, minimum Rust version, and the policy on unsafe code

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Advisories, malware, and how fast attacks move](#advisories-malware-and-how-fast-attacks-move)
  - [cargo-deny and cargo-audit](#cargo-deny-and-cargo-audit)
  - [Audit sharing: cargo-vet and cargo-crev](#audit-sharing-cargo-vet-and-cargo-crev)
  - [Lock files, update bots, vendoring, and SBOMs](#lock-files-update-bots-vendoring-and-sboms)
  - [What the Rust emulators do](#what-the-rust-emulators-do)
  - [Provenance: crates, the register, and the guard](#provenance-crates-the-register-and-the-guard)
  - [Licences that need care](#licences-that-need-care)
  - [The minimum Rust version: Cargo's rules and the resolver](#the-minimum-rust-version-cargos-rules-and-the-resolver)
  - [Toolchain pins, the release train, and nightly](#toolchain-pins-the-release-train-and-nightly)
  - [What builders and dependencies need](#what-builders-and-dependencies-need)
  - [Where an emulator needs unsafe code](#where-an-emulator-needs-unsafe-code)
  - [Rules and lints that make unsafe code reviewable](#rules-and-lints-that-make-unsafe-code-reviewable)
  - [Precedents with large unsafe surfaces](#precedents-with-large-unsafe-surfaces)
  - [Tools that check unsafe code](#tools-that-check-unsafe-code)
  - [Agent-written code](#agent-written-code)
- [Options and trade-offs](#options-and-trade-offs)
  - [Supply chain 1: cargo-deny plus cargo-audit only](#supply-chain-1-cargo-deny-plus-cargo-audit-only)
  - [Supply chain 2: adding cargo-vet with imported audits](#supply-chain-2-adding-cargo-vet-with-imported-audits)
  - [Toolchain 1: a pinned stable and a minimum of stable minus N](#toolchain-1-a-pinned-stable-and-a-minimum-of-stable-minus-n)
  - [Toolchain 2: latest stable only](#toolchain-2-latest-stable-only)
  - [Unsafe 1: forbidden outside named crates, with documented invariants and Miri](#unsafe-1-forbidden-outside-named-crates-with-documented-invariants-and-miri)
  - [Unsafe 2: allowed with review](#unsafe-2-allowed-with-review)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks which supply-chain controls, which policy on the minimum Rust version,
and which policy on unsafe code Rustalgia should adopt from its first line of code.

The evidence favours locked builds checked by cargo-deny, Dependabot with a cooldown,
and cargo-vet importing published audits; a pinned stable toolchain with one `rust-version`,
the lowest of stable minus three, Debian sid, and the Flathub extension, which is 1.97 today;
and unsafe code forbidden outside named exception crates that document every block and run under Miri where it reaches.

What matters most to Rustalgia: none of the tools read detects a malicious build script or procedural macro,
and the 2026 arrayref attack lasted under two hours, so the lock file and a cooldown do more than advisory checks;
the source guard does not see crates that Cargo downloads; agents invent crate names,
so each new name is checked by hand; and no licence tool can see [ADR 0003][adr3]'s store permission.

The owner decides, an ADR on dependencies and unsafe code follows, and this note is not legal advice.

## Scope

- Question: what supply-chain controls, minimum Rust version policy,
  and unsafe-code policy should Rustalgia adopt from the first line of code?
- Covered: advisories, licence and source checks, audit sharing, lock files, update bots, vendoring, SBOMs,
  crate provenance under the register, licences that need care, the minimum version and toolchain pin,
  where unsafe code is needed, the lints and tools that control it, and agent-written code as it bears on both.
  Left to others: the CI jobs themselves ([`R4-11`][r411-impl]); release artefacts, signing,
  and updaters ([`R4-12`][r412-impl]); the choice of C libraries ([`R4-04`][r404-rec]); every run ([phase 5][ph5]).
  `R4-12` also handed this note the custody of store credentials and updater keys; the gatherers did not study them,
  and [`R4-11`][r411-keys] already covers key custody in CI.
- Sources: the approved notes by link, above all [`R4-04`][r404-prov] for dependency licences and provenance,
  [`R1-67`][r67-cmp] for the Rust emulators, [`R4-01`][r401-impl], [`R4-08`][r408-unsafe],
  and [`R2-02`][r202-own] for unsafe code, [`R4-10`][r410-miri], [`R4-12`][r412-nightly], [`R0-03`][r003-deps],
  and [`R0-06`][r006-rec].
  Outside sources were read by tier under [ADR 0006][adr6] and the [register][reg]: makers' documentation,
  other-tier tool documentation, READMEs, and crate metadata, licence texts, distribution metadata,
  and pinned open-tier files of six emulators; lines for sources not yet registered go with this change.
  No walled source bears on the question, and no reader session was used.
- Read on 2026-12-07 against Rust 1.100.1 (2026-11-27),
  with 1.101.0 due on 2026-12-24 by the six-week rule (calculated), and the tool versions named where each is used;
  GitHub's pages show no version.
  Not examined, written as the register writes them: in dust, `core/src/cpu/hle_bios`, `core/src/ds_slot/rom/key1`,
  `core/src/spi/firmware/default`, and `game_db.json`; in rustboyadvance-ng, `core/src/bios`, `core/benches/roms`,
  and the `overrides` folders; in TetaNES, `tetanes-core/game_d*`, `tetanes-core/test_roms`,
  `tetanes-utils/src/bin/generate-db`, `docs`, `vendored`, `tetanes/assets/roms`, and `tetanes/shaders/crt-easymode`;
  in MartyPC, `install/media/roms`, `install/media/hdds/default_xtide`, `install/configs/rom_definitions`,
  the font folders under `assets`, the `assets` of `marty_core` and `marty_vhd`, `marty_vhd/src/bios`,
  and the `microcode` and `gdr` folders; in jgenesis, the `bootro*`, `sh2_*`, and `m68k_vectors` paths, the `cx4` files,
  `cartridge/external`, `memory/metadata`, the `cheats` folders, `ym-opll/src`, `apu/dsp/tables`,
  and the `mmpx_e*` shader; in Lazuli, `crates/ipl-hle`, `system/ipl`, `system/os`, `system/exi`, `resources/dsp_*`,
  `disks/src/apploader`, `app/src/windows/threads`, and the `zayd-tests` folders.
  Only lock files, manifests, toolchain files, workflows, READMEs, and one audit file were opened;
  no range inside an opened file was skipped under the hazard rule.
- How claims were checked: four evidence gatherers, this writer working from their reports alone,
  three independent verifiers who saw only the note, and a fix pass.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one, a count on a pinned file, or a calculation.

## Findings

### What the approved notes already settle

[`R4-04`][r404-prov] sets out cargo-deny's licence allow list and its blind spots,
the denial of unknown registries and git sources, self-declared licence fields on crates.io,
the standard library notice that cargo-about misses, cargo-vet's "safe-to-deploy" level, and TetaNES's `deny.toml`;
it finds no SPDX exception that carries ADR 0003's store permission, so the permission is tracked by hand.
It hands this note an allow list, denied git sources, checked build dependencies,
`links` values as the inventory of native libraries, cargo-vet for bundled C, and an unsafe policy for FFI wrappers,
which Miri cannot check.
[`R0-03`][r003-deps] tabulates the declared licences of likely crates, all of which GPL-3.0 can take in.

[`R1-67`][r67-cmp] records each Rust emulator's toolchain and minimum version, where its unsafe code sits
(SIMD, large buffers, foreign interfaces, and shortcuts around borrowing),
that only TetaNES states a rule on it, and that only jgenesis runs Miri ([`R1-62`][r62-tests]).
It recommends a stable toolchain with a minimum linted in CI, crates.io with a lock file and locked builds,
no unpinned git dependency, and a written rule confining unsafe code;
[dust's dependencies][r67-dust] show the opposite of each.
[`R2-02`][r202-own] finds that five of eight ownership patterns keep a single mutable path, which needs no unsafe code
(inference there), and that jgenesis's 32X bus is the one safe borrows cannot express.

Three notes ask this one for specific rules.
[`R4-01`][r401-impl] asks for the lint that forbids unsafe code in cores,
Miri under Stacked Borrows for named exceptions, build scripts and procedural macros treated as supply-chain risks,
and a minimum version of at least 1.86.0. [`R4-08`][r408-impl] asks
for unsafe code on code pages only in one executable-memory crate, a safety comment on each block,
and a minimum version that follows Cranelift or a Cranelift pin upgraded on a schedule.
[`R4-12`][r412-nightly] recommends stable Rust, an inherited `rust-version`, and nightly only on a dated pin,
and leaves the value to this note; [`R4-10`][r410-miri] recommends a Miri job with pinned target features.

### Advisories, malware, and how fast attacks move

[RustSec][rustsec] is the shared feed: cargo-audit and cargo-deny read it,
and cargo-auditable embeds the dependency list that cargo-audit checks against it;
crates.io shows its advisories on a Security tab since January 2026 and flags unmaintained crates since July 2026
([January update][cio-jan]; [July update][cio-jul]),
and [GitHub's Advisory Database][gh-adb] imports it as a reviewed source, which Dependabot alerts use.
The [advisory list][rustsec-list] holds 1,607 identifiers to RUSTSEC-2026-0658 of 7 December 2026,
with 174 in 2025 and 658 in 2026, 3.8 times as many (counted and calculated); the page gives no cause (searched).
Of 2026's, 457 titles begin "Vulnerability", 84 "Unsoundness", and 42 mention malicious code
(counted from titles, whose wording varies).

Since February 2026 crates.io no longer blogs each malicious crate, but says:
"We will always publish a RustSec advisory when a crate is removed for containing malware."
([crates.io policy update][cio-malware]).
RustSec is therefore the one feed that covers malware removals (inference).
GitHub's page names npm and the OpenSSF repository as its malware sources and does not say
whether a RustSec malware advisory raises a Dependabot malware alert (searched for "Rust" and "malware").

The [arrayref attack][arrayref] of 20 August 2026 shows the timescale.
A malicious crate's build script downloaded a payload; arrayref was republished to depend on it,
"with the most recent versions yanked", and two other crates by the same author were hit.
The bad versions were online for 86, 90, and 107 minutes,
and the author's computer or credentials were "likely compromised".
[Cargo's yank page][cargo-yank] says that Cargo "will not use a yanked version for any new project
or checkout without a pre-existing lockfile", so yanking the good versions steered fresh resolutions to the bad one,
while a committed lock file kept the recorded version (inference).
A weekly advisory check would have run after the crates were gone (inference).
A cooldown of 3 days outlasts the longest window about 40 times and 7 days about 94 times
(calculated: 4,320 and 10,080 minutes against 107).

Cooldowns now exist in two places.
[Dependabot's options][dbot-opts] apply a 3-day cooldown to version updates even when none is configured,
settable per semver level and per dependency for Cargo, and never to security updates.
The [Rust 1.100.0 post][rust1100] says Cargo stabilised dependency cooldowns,
and the [configuration page][cargo-config] marks the keys as respected from 1.100; the post adds:
"Cooldowns reduce the risk from some supply chain attacks but are not a complete defense on their own."
The [unstable chapter][cargo-unstable] still lists a separate flag
that generates a lock file ignoring packages newer than a given time (observed).
Two gatherers read these pages differently on the same day
(research log); the release post and the configuration page are the more specific sources, so this note follows them.
A configuration key, unlike a manifest key, needs a 1.100 development toolchain but not a 1.100 minimum (inference).

### cargo-deny and cargo-audit

[cargo-audit][cargo-audit] 0.23.0 audits `Cargo.lock` against RustSec.
Its README warns to run it only on trusted projects, because with no lock file it generates one,
and "Cargo can execute code from the project it runs in"; its binary mode, without cargo-auditable data,
misses embedded C and "roughly half of the Rust dependencies".

[cargo-deny][deny-adv] 0.22.3 checks RustSec by default even with no configuration.
Every vulnerability is an error; unmaintained and unsound advisories fail only for direct dependencies;
yanked crates warn; an ignore can carry a reason and an expiry, after which it reports again,
and can name the only crates allowed to pull in the affected one; unused ignores warn.
Its [bans check][deny-bans] can deny duplicates, wildcards, named crates
(with the only wrappers allowed to use them), and default features.
It can also restrict which crates may have a build script and report native executables inside crates
that run at compile time, but it says this "does NOT protect you from actively malicious code",
such as a build script doing harm in plain Rust.
Its [configuration][deny-cfg] checks every target by default and can be limited to listed target triples,
so one configuration per build family is possible (inference).

The [licences check][deny-lic] treats GNU identifiers exactly since 0.18.4:
allowing GPL-3.0-or-later does not allow GPL-3.0-only.
Exceptions can be scoped to named crates; build dependencies are checked by default and dev-dependencies are not;
a "clarify" entry assigns an expression to a crate's hashed files and lapses when they change.
Applied to ADR 0003, a store-build configuration could allow only permissive and weak-copyleft licences globally
and admit a GPL crate only through a per-crate exception, with a comment beside it naming the permission obtained,
turning the ADR's risk sign into a failing check (inference).
The page documents no reason field for a licence exception, only the crate and its allowed licences
(searched for "reason"); its examples explain an exception in a comment.

Both tools need a recent toolchain: cargo-deny declares 1.95.0 and cargo-audit 1.88
([crates.io API][cio-api]), so CI installs them with the development toolchain or a prebuilt binary (inference).

### Audit sharing: cargo-vet and cargo-crev

[cargo-vet][vet-import] 0.10.3 imports other projects' audit files by URL into a local lock,
which a locked run does not refetch.
Imports are not transitive, "an intentional limitation which keeps trust relationships direct",
and built-in criteria mean the same everywhere.
Its [registry][vet-registry] at `a9bde85` lists nine audit sets: actix, ariel-os, bytecode-alliance, embark-studios,
fermyon, google, isrg, mozilla, and zcash, each a raw URL on a moving branch,
so an import changes without notice until the lock is refreshed (inference).
The [criteria page][vet-criteria] shows Google's set grading unsafe risk in five levels,
with two "thorough" levels meaning "two unsafe Rust experts performed the audit".
Each set is a file in a GitHub repository; only Wasmtime's is in the register.
Its [audit file][wt-audits] at `93ac989` names 119 of the 509 registry crate names in TetaNES's lock file in an audit
or wildcard audit (counted by name, at any version or criterion, so an upper bound for that set);
its 173 trusted-publisher entries were left out, since the import page does not say whether they are imported
(searched for "trusted").
The other eight repositories were not opened, being unregistered (research log); lines are proposed with this change.

[cargo-crev][crev] 0.27.1 is a web of trust of signed reviews; its README calls it "a work in progress,
but it should be usable at all times"; one release in 16 months shows slower upkeep than cargo-vet's
(counted; inference about upkeep).
[cargo-supply-chain][supply-chain] lists every publisher in the graph, "all the contributors you implicitly trust".

### Lock files, update bots, vendoring, and SBOMs

The [Cargo FAQ][cargo-faq] says a tracked lock file gives deterministic builds and helps verify a minimum version,
and that it does not protect consumers of a published package;
[`cargo build`][cargo-build]'s locked flag fails if the lock file is missing or would change.
Cargo verifies each registry checksum recorded in the lock file (from memory).
[Vendoring][cargo-vendor] copies every crate into the repository;
[Dependabot][dbot-eco] cannot update vendored Cargo dependencies,
and REUSE's root aggregate label would sit on top of each vendored crate's own
([provenance evidence below](#provenance-crates-the-register-and-the-guard); `R4-04` reached the same view).

[Dependabot][dbot-eco] supports Cargo for version and security updates and also updates dated
or versioned pins in `rust-toolchain.toml`.
[Renovate][renovate] 45 reads every manifest and by default updates mostly `Cargo.lock`,
widening a requirement only where it finds a "less than" bound,
but takes the Rust version for its runs from the toolchain file and "does not use package.rust-version".
This repository's [`dependabot.yml`][repo-dbot] updates only GitHub Actions, weekly, with a 7-day cooldown;
workflows pin actions to commit hashes, and [`mise.lock`][repo-mise-lock] holds per-platform checksums (observed).

[Trusted Publishing][cio-tp] gives CI a short-lived token through OpenID Connect,
and since January 2026 a crate can refuse token publishing altogether
([January update][cio-jan]);
the ten Rust tools in this note were all last published without it
(observed in each crate's [crates.io API][cio-api] record).
Since July 2026 crates.io shows the exact files Cargo downloads, "which might differ from the linked repository"
([July update][cio-jul]).

For SBOMs, Cargo's precursor is still unstable
([unstable chapter][cargo-unstable]).
[cargo-cyclonedx][cyclonedx] 0.5.10 writes CycloneDX up to 1.5, and [cargo-sbom][cargo-sbom] 0.10.0,
last released about 18 months ago, writes SPDX 2.3 or CycloneDX
(calculated from the date).
[cargo-auditable][auditable] 0.7.8 embeds the dependency list in the executable,
under 4 kB "even on large dependency trees with 400+ entries", for Linux, Windows, macOS, and WebAssembly; Alpine,
NixOS, and others build with it, and trivy, grype, syft, and cargo-audit read it.
Neither SBOM format can carry the store permission, since both rely on SPDX expressions (inference from `R4-04`).

### What the Rust emulators do

Counted from each committed lock file at the commit its study used
(all format version 4, one checksum per registry entry; observed):

| Project | Packages | crates.io | git | Own | Names at two or more versions | Windows binding crates |
|---|---|---|---|---|---|---|
| [TetaNES][teta-lock] | 539 | 535 | 0 | 4 | 23 | 13 |
| [jgenesis][jg-lock] | 639 | 593 | 0 | 46 | 51 | 23 |
| [MartyPC][marty-lock] | 673 | 641 | 10 | 22 | 63 | 30 |
| [rustboyadvance-ng][rbng-lock] | 419 | 409 | 1 | 9 | 28 | 39 |
| [dust][dust-lock] | 462 | 446 | 8 | 8 | 44 | 32 |

Their cores take few crates ([`R1-62`][r62-rust]; [`R1-67`][r67-cmp]),
so the weight sits in frontends and per-host bindings (inference).
Every git entry is the authors' own repository; six of MartyPC's eight git sources, and rustboyadvance-ng's one,
name a branch, and the lock file pins each to a commit while the manifests do not.

TetaNES runs cargo-deny weekly, on pushes, and on pull requests with read-only permissions
([`security.yml`][teta-sec], lines 1 to 24), and its Dependabot covers Actions only.
Its [`deny.toml`][teta-deny] allows duplicates, denies wildcards, warns on yanked crates,
and carries five advisory ignores with reasons and no expiry (lines 8 to 19 and 46 to 49).
Its CI lints on nightly, stable, and 1.88,
but takes the toolchain action by a moving branch name ([`ci.yml`][teta-ci]). jgenesis has no audit or licence step
([`rust.yml`][jg-ci], searched for "audit", "deny", and "schedule"),
and MartyPC's four workflows, one per host, only build
([`R1-67`][r67-cmp], CI row; listing observed at `05c0d08`), though it [pins Rust 1.92.0][marty-tc].

### Provenance: crates, the register, and the guard

[ADR 0006][adr6-other] classes a library as open when its licence passes and its origin is not disputed,
and closes one whose origin is publicly disputed, whatever its licence.
Every licence the open test passes is one GPL-3.0 can take in,
so a crate walled for its licence cannot be a dependency either,
and a crate walled for its origin waits until the origin is settled (inference).
The [register][reg] already holds crates as other, open, and walled;
blip_buf-rs is walled as a possible port of an LGPL library that declares MIT on crates.io (observed),
which shows that a permissive declaration settles nothing.

The [manifest reference][cargo-manifest] says the `repository` field "should be a URL to the source repository"
and describes no check of it (searched for "repository" and "verif"),
and crates.io now says the published files can differ from that repository ([July update][cio-jul]).
So a crate's tier is judged on the published package, not only its repository (inference).
The guard matches repositories by owner and name,
so a walled crate's code reached through crates.io's file viewer or its static host matches no restricted line
(inference from the [guard][guard]; not tried).

The [project settings][settings] run the guard for Bash, WebFetch, and MCP tools only,
and the [guard][guard] checks Bash only for its list of fetching programs, which does not include Cargo (observed).
A build therefore downloads every crate unchecked into Cargo's home, where the file tools can read it
(inference; not tested):
`R4-04`'s rule that a session that may not read a source never builds a tree containing it is written, not enforced.
One correction: [`R0-06`][r006-hook] says the hook fails open,
but since 2026-11-26 the guard says "The guard fails closed" and the settings block on failure (observed);
`R0-06`'s other step, covering the file tools, is still open.

### Licences that need care

These are legal risks, recorded as findings.

- **MPL-2.0** is file-level: a modified MPL file stays MPL, and a Larger Work may be distributed on other terms
  ([MPL-2.0][mpl], sections 1.7, 1.10, and 3.3).
  A file carrying the Exhibit B notice cannot pass into the GPL and stays a separate MPL file (inference).
  Section 3.2(b) lets an MPL file ride in a store build without its holders' store permission (inference).
- **LGPL with static linking on iOS:** the [FSF FAQ][gpl-faq] says a static link needs the application in object form
  for relinking.
  Rustalgia publishes its whole source, which gives more (inference from [LGPL-3.0][lgpl] section 4).
  The store is the live risk: LGPL holders have not granted ADR 0003's permission (inference).
- **CC BY-SA 4.0 data** stays in separate files
  ([ADR 0002][adr2]);
  a crate that embeds such a database at build time merges it into code (inference),
  so the check is whether the data loads at run time.
- **GPL-3.0-only** is ADR 0002's risk sign,
  and the [store permission][lic-exc] "does not extend to code taken from other projects
  unless their copyright holders grant the same permission".

### The minimum Rust version: Cargo's rules and the resolver

The [Cargo Book's rust-version chapter][cargo-rv] says the field makes an older toolchain stop with one clear error,
guides `cargo add`, and feeds Clippy's lint for APIs newer than the minimum.
It states: "The simplest policy to support is to always use the latest Rust version."
and "the Rust Project only offers bug fixes and security updates for the latest version."
It names example policies (two releases behind, even releases, a calendar year) and warns
that a minimum drifting from its written policy invites case-by-case arguments that discourage casual contributors.
Members with different minimums pull shared dependencies to the lowest common version.

The [resolver chapter][cargo-resolver] describes the minimum-aware resolver stabilised in [Rust 1.84.0][rust184]:
resolver 3, the 2024 edition's default, prefers dependency versions whose own minimum fits,
falls back to newer ones rather than failing, and is set in `[workspace]` for a virtual workspace.
A lock file overrides resolution, so for an application the choice acts at `cargo update` and
when adding crates (inference).
The [CI guide][cargo-ci] checks each package at its declared minimum with cargo-hack and notes
that CI "can fail due to new toolchain versions because there are limited compatibility guarantees around warnings",
advising a pinned toolchain bumped by automated pull request.
It also lists ways to verify the newest dependencies, among them a scheduled job, a job allowed to fail,
and update pull requests from a bot ("Verifying Latest Dependencies").
Rustalgia publishes nothing, so that job has to include private packages (inference from [`R4-12`][r412-ws]).

### Toolchain pins, the release train, and nightly

The [rustup book][rustup] has `rust-toolchain.toml` name a channel, version, or dated nightly,
with components and cross-compilation targets, so one file can install the iOS, Android,
and WebAssembly targets on every machine (inference).
The [Rust Book][book-nightly] says "Rust releases every six weeks, like clockwork."
The [release list][rust-releases] shows a point release after eight of the last ten releases,
one to five weeks after it and most often two (counted from 1.91 to 1.100); 1.100.1 followed 1.100.0 on 2026-11-27.

Pins drift from prose where nothing checks them: rustboyadvance-ng's README says 1.51 against 1.88 in its manifest
([`R1-67`][r67-cmp]), and [Lazuli][lazuli-tc] pins a nightly of 2026-09-15 while its README says "the latest nightly".
An undated nightly (TetaNES, [`R4-12`][r412-nightly]) or an unpinned one
(dust, [`R1-67`][r67-cmp]) lets builds move with each nightly.
Nightly is still needed for web threads ([`R3-12`][r312-web]), cargo-fuzz with libFuzzer and the sanitisers
([`R4-10`][r410-fuzz]; honggfuzz-rs and Bolero targets run on stable),
Miri ([Miri README][miri], lines 102 to 109), and portable SIMD ([`R2-04`][r204-speed]).

### What builders and dependencies need

Built for this note from [Debian's madison][madison], [Fedora's mdapi][mdapi], [Repology][repology]
(an aggregator that lags), and the [Flathub Rust extension][flathub-25]; "behind" counts minor releases from 1.100.
The Ubuntu and Nixpkgs rows rest on Repology alone, which timed out on a recheck (research log).

| Channel | rustc | Behind |
|---|---|---|
| Debian 13 trixie, its backports | 1.85.1, 1.98.1 | 15, 2 |
| Debian forky and sid | 1.99.1 | 1 |
| Fedora 44, 45, and rawhide | 1.100.1 | 0 |
| Ubuntu 26.04 LTS main, updates | `rustc-1.93`, `rustc-1.97` | 7, 3 |
| Nixpkgs 26.05, unstable | 1.95.0, 1.99.1 | 5, 1 |
| Flathub Rust extension, branches 25.08 and [26.08][flathub-26] | 1.98.1, 1.98.0 | 2 |

A Flatpak built with that extension compiles with it,
so Rustalgia's recommended Linux channel ([`R3-07`][r307-rec]) caps a usable minimum at 1.98 today
unless the manifest brings its own toolchain (inference).
[Apple's requirements][apple-req] bind uploads to Xcode 26 from 2026-04-28 and to iOS 13 or later from 2026-09-09,
and name no Rust version (searched for "Rust"); the [rustc iOS page][rustc-ios] defaults to iOS 10.0,
so Rustalgia sets the deployment target itself (inference).
The [Android target page][rustc-android] supports the newest LTS NDK.
No store page read names a Rust version.

Likely dependencies declare these minimums
([crates.io API][cio-api]):
cranelift-codegen 0.138.1 needs 1.97.0; egui and eframe 0.38.0 need 1.95; rfd 1.92; wgpu 31.0.1 1.87.0; tokio, clap,
cpal, windows, jni, and android-activity 1.85; winit 0.30.13 1.70.0; serde 1.56.
Cranelift's minimum stood two or three behind stable at each release since 0.131.0, three at 0.138.0 (calculated),
looser than the latest-stable policy of its README ([`R4-08`][r408-cl]);
0.139.0-rc.1 of 2026-12-05 already declares 1.98.0. [tokio][tokio] 1.54.1 keeps "a rolling MSRV
(minimum supported rust version)
policy of at least 6 months"; [wgpu][wgpu-readme] never goes above "stable - 3",
to serve "a decently-updated OS-provided rust";
[winit][winit-readme] tentatively bounds its minimum by Debian sid's rustc
and stable minus three, giving 1.97 today (calculated), may break the bound for an ecosystem shift or a security flaw,
and caps Android at stable minus three alone (lines 40 to 61).

### Where an emulator needs unsafe code

The [Reference][ref-unsafe] lists what needs unsafe: raw pointer dereferences, mutable or external statics,
union fields, unsafe functions, target-feature calls from outside those features, unsafe traits, extern blocks,
and unsafe attributes.
Mapped to an emulator: fast memory and JIT pages are raw pointers; FFI to libretro, C, JNI,
and Objective-C is extern blocks; SIMD is target-feature calls; a single-instance C API
that allows global state ([`R1-63`][r63-api]) pushes towards statics;
and a C export needs unsafe attributes (inference).

SIMD needs much less unsafe than it did.
[Rust 1.86.0][rust186] lets a safe function carry target features,
and [Rust 1.87.0][rust187] made "most std::arch intrinsics
that are unsafe only due to requiring target features" callable in safe code with those features.
A kernel then needs unsafe only at its run-time dispatch, for loads and stores through raw pointers,
and for reinterpreting vector types (inference from both posts);
the [std::arch page][std-arch] still describes intrinsics as unsafe in general.

The 2024 edition denies references to mutable statics,
which the [Edition Guide][ed-static] says "has always been instantaneous undefined behavior".
Its alternatives, in order, are no globals, atomics,
an immutable static with interior mutability "behind some locally-reasoned abstraction",
and raw pointers as a last resort.
For a libretro core that means one immutable static holding the core behind a lock or a once-set cell (inference).

### Rules and lints that make unsafe code reviewable

The [Rustonomicon][nomicon-meaning] defines soundness: "No matter what,
Safe Rust clients can't cause Undefined Behavior."
[Its chapter on working with unsafe][nomicon-working] adds that safe code in the same module can break unsafe code,
and "the only bullet-proof way to limit the scope of unsafe code is at the module boundary with privacy".
The unit of review is therefore the module that holds an invariant, not the block (inference).
[RFC 3458][rfc3458], accepted, would mark fields that carry such invariants; its stabilisation was not checked.
The [Unsafe Code Guidelines][ucg] reference calls itself "largely abandoned right now",
though its glossary is maintained, and the aliasing rules stay unsettled ([`R2-02`][r202-own]).

The [allowed-by-default listing][lints-allowed] shows that `unsafe_code` also flags the `no_mangle`, `export_name`,
and `link_section` attributes, so a crate exporting C entry points cannot forbid it even with no unsafe block
(inference).
`unsafe_op_in_unsafe_fn` warns from the 2024 edition.
The [lint levels page][lint-levels] says `forbid` cannot be lowered inside the crate,
but Cargo caps lints for dependencies, so Rustalgia's `forbid` says nothing about its dependencies (inference).
The [manifest's lints table][cargo-manifest] applies to its own package only,
from Cargo 1.74. wgpu's [manifest][wgpu-cargo] notes
that "Cargo does not support combining workspace inheritance with customization"
(lines 63 to 71), which answers [`R4-12`'s open question][r412-open] by a project's statement; Cargo's pages are silent.
An exception crate therefore carries its own full lint table, which keeps exceptions visible (inference).

The [Clippy list][clippy] (master, read today) holds `undocumented_unsafe_blocks`
(restriction, from 1.58.0),
which wants a safety comment before each unsafe block; `multiple_unsafe_ops_per_block`
(from 1.69.0),
so that "each unsafe operation must be independently justified"; and `missing_safety_doc`
(warn by default), which wants a Safety section on public unsafe functions.
A lint's group and level are read again at the pinned toolchain before adoption (inference).

### Precedents with large unsafe surfaces

- **Linux:** the [kernel coding guidelines][kernel-guide] require a safety comment on every unsafe block,
  even trivial ones, and prefer `expect` to `allow` for lint exceptions;
  [drivers][kernel-general] "should not use the C bindings directly" but go through "as-safe-as-possible abstractions".
  Its [Makefile][linux-make] denies `unsafe_op_in_unsafe_fn` and warns on `undocumented_unsafe_blocks`
  and the unnecessary-safety lints for all Rust code (lines 484 to 515).
- **The standard library:** the [safety comments policy][std-safety] asks
  for a safety comment on each unsafe block "explaining why the block is safe,
  which invariants are used and must be respected".
- **Android:** [Google][google-android] says that an operating system needs unsafe code and
  that banning it outright does not work; it says about 4% of Rust code sits in unsafe blocks,
  and names retained checks, encapsulation, and extra scrutiny as likely,
  unconfirmed reasons for unsafe Rust's low bug density; these are Google's own figures, not checked independently.
  [AOSP][aosp-lints] (updated 2026-12-01) lints every Rust module type by default except source generators.

### Tools that check unsafe code

The [Miri README][miri] at `05e35a9` lists what it catches,
from out-of-bounds access and use-after-free to data races and experimental aliasing models.
It "fundamentally cannot ensure that your code is sound", checks one execution, lacks most FFI and platform APIs,
supports only a handful of AVX-512 intrinsics, needs nightly, and does not name iOS; Android is unofficial
(lines 8 to 278).
So Miri reaches host-independent crates on a Linux runner and never the iOS, Android, JNI,
or libretro boundary (inference), which stays with sanitisers
(nightly per the [mitigations page][rustc-mitig]; targets in [`R4-04`][r404-unsafe]) and device tests.

[Kani][kani] 0.68.0 is a "bit-precise model checker for Rust" for bounded proofs over all inputs;
its [feature page][kani-features] puts concurrency "out of scope" and lacks assembly and unwinding.
It fits small pure pieces such as an address decoder's bounds
before an unchecked index (inference). [cargo-geiger][geiger] 0.14.0 counts unsafe use across the graph
and is "not meant to advise directly whether the code ultimately is truly insecure"; it declares Rust 1.97.

### Agent-written code

[Spracklen and others][hallucinate] found that code models invent package names:
"at least 5.2% for commercial models and 21.7% for open-source models", in 576,000 samples of Python and JavaScript;
that crates.io sees the same is an inference,
and the [typosquats][cio-malware] removed in 2025 and 2026 show attackers register look-alike names.

The [Rust Forge LLM policy][forge-llm], announced on 2026-08-05 for the compiler, library, types, rustdoc,
and bootstrap teams, bans documentation first created by a model, including "safety comments",
and allows model-written code only where it is "extremely unlikely for the PR to cause a soundness regression";
a model's review never replaces a human's.
Rustalgia starts from the opposite position, since agents write most of it ([`CONTRIBUTING.md`][contrib]),
and [`R0-06`][r006-rec] finds that confining agents to minor changes conflicts with that.
The [pull request template][pr-tmpl] has a provenance section but no field for new unsafe code or new crates (observed),
and under [ADR 0004][adr4] a human who signs off answers for the change.

## Options and trade-offs

Three choices remain, each with two options; one option from each heading makes a policy.

### Supply chain 1: cargo-deny plus cargo-audit only

- **What:** a committed lock file and locked builds; cargo-deny's advisories, bans, licences,
  and sources checks on every pull request and weekly; cargo-audit against release binaries built with cargo-auditable;
  Dependabot for Cargo with a cooldown.
- **Costs:** catches only reported advisories and declared licences; no record that anyone read a new crate;
  nothing stops an invented or look-alike crate name that is not yet reported.
- **Gains:** cheap, mature, and already the shape of TetaNES's CI;
  expiring ignores and per-crate licence exceptions leave a dated record;
  the lock file and cooldown cover fast takeovers like arrayref.
- **Used by:** TetaNES (cargo-deny weekly and per pull request);
  gopher64's release titles say its CI audits dependencies, tool not named ([`R1-67`][r67-cmp]);
  jgenesis and MartyPC run neither (searched,
  above); dust only lints and builds and rustboyadvance-ng only builds ([`R1-67`][r67-cmp]); Lazuli's CI was not read.

### Supply chain 2: adding cargo-vet with imported audits

- **What:** Supply chain 1 plus cargo-vet,
  importing the registry's audit sets at "safe-to-deploy" with a locked import file;
  a crate no import covers needs the owner's audit before it enters.
- **Costs:** audit work for each uncovered crate; imports follow moving branches until refreshed;
  Wasmtime's set alone names under a quarter of TetaNES's crates, and the nine together are not yet counted;
  one more tool, which declares Rust 1.85.
- **Gains:** every new crate has a named reader, which answers invented names, takeovers that land after a cooldown,
  and agent-added dependencies; Google's levels grade unsafe risk; starting at the first line means the graph,
  and the audit backlog, grow one crate at a time (inference).
- **Used by:** Firefox audits every vendored crate ([`R4-04`][r404-prov]); the nine registry sets come from Mozilla,
  Google, the Bytecode Alliance, Embark, and others.

### Toolchain 1: a pinned stable and a minimum of stable minus N

- **What:** an exact stable in `rust-toolchain.toml`,
  bumped by automated pull request after the release's first point release,
  or five weeks after the release if none comes; one inherited `rust-version` set to the lowest of stable minus three,
  Debian sid, and the Flathub extension, never below what dependencies need, raised on a fixed schedule;
  a CI job at that minimum.
- **Costs:** two toolchains in CI; a scheduled bump to review; features newer than the minimum wait.
- **Gains:** the same compiler on every machine and reproducible builds, which F-Droid asks for ([`R4-11`][r411-keys]);
  Flatpak, Debian sid, and Fedora builders can build from source; the same bound as wgpu and winit.
- **Used by:** MartyPC (pin and minimum 1.92); TetaNES's core (1.88 linted on three toolchains).

### Toolchain 2: latest stable only

- **What:** `rust-version` equal to the newest stable, raised at each release; no separate minimum job.
- **Costs:** Flathub's extension (1.98, two behind) and Debian sid
  (1.99.1, one behind)
  cannot build at all today, and fall further short at each release
  (calculated from the table above); the minimum moves without a written schedule.
- **Gains:** the Cargo Book's "simplest policy"; one toolchain; every new language and Cargo feature at once.
- **Used by:** jgenesis, which states latest stable and no `rust-version` ([`R1-62`][r62-rust]).

### Unsafe 1: forbidden outside named crates, with documented invariants and Miri

- **What:** `unsafe_code` forbidden in the workspace lint table;
  named exception crates with their own full table that denies `unsafe_op_in_unsafe_fn`, `undocumented_unsafe_blocks`,
  and `multiple_unsafe_ops_per_block`; invariants in private fields of one module; Miri on the crates it can run.
- **Costs:** each exception crate duplicates the lint table; every C export is an exception by construction;
  a design that needs raw pointers, like the 32X bus, has to live in its own crate.
- **Gains:** a core crate's freedom from unsafe code is checked on every build, not by review;
  each obligation is written beside its block, as the kernel and the standard library require.
- **Used by:** the Linux kernel's abstraction layer and lints; the standard library's safety-comment policy.

### Unsafe 2: allowed with review

- **What:** unsafe code allowed in any crate where a reviewer accepts it, with safety comments by convention.
- **Costs:** the only gate is review, in a project where agents write the code,
  and the [Forge policy][forge-llm] warns that models are good at "generating plausible-looking code,
  and soundness is hard to test"; safe edits in the same module go unseen; no build fails.
- **Gains:** no exception crates; no friction when a hot path needs a raw pointer.
- **Used by:** dust, rustboyadvance-ng, and MartyPC, whose unsafe code has no stated rule ([`R1-67`][r67-cmp]).

### Recommendation

The evidence favours Supply chain 2 (cargo-deny, Dependabot with a cooldown, cargo-vet, and cargo-auditable),
Toolchain 1 (a pinned stable and `rust-version` 1.97 today), and Unsafe 1
(the forbid lint, Clippy's safety lints, and Miri); the owner decides, and an ADR records the result.
The reasons: none of the tools read catches malicious build-time code and agents invent crate names,
so a named reader for each crate is the one control that addresses both;
builders that matter to the Linux channel trail stable by one or two releases while Cranelift already needs 1.97;
and the lint gate is the one check that does not depend on a reviewer noticing.

## Implications for Rustalgia

- **The ADR on dependencies** records the supply-chain settings: `Cargo.lock` committed and every build locked;
  crates.io only, with unknown registries and git sources denied, or a git source pinned to a commit;
  cargo-deny per pull request and weekly, with GNU identifiers spelled exactly,
  GPL crates only by per-crate exceptions with a comment naming the store permission, wildcards denied,
  build scripts allowed by list, and every advisory ignore with a reason and an expiry;
  Dependabot for Cargo and the toolchain with a 7-day cooldown, and Cargo's own cooldown keys;
  cargo-vet with locked imports at "safe-to-deploy" and the owner auditing the rest;
  each new crate name confirmed on crates.io and the register; cargo-auditable binaries, a CycloneDX SBOM per release,
  and the store permission in a hand-kept inventory
  ([Advisories](#advisories-malware-and-how-fast-attacks-move);
  [Provenance](#provenance-crates-the-register-and-the-guard); [Licences](#licences-that-need-care)).
- **The same ADR** records the unsafe-code settings: the workspace forbids `unsafe_code`;
  exception crates are the C and libretro exports, the JNI and Apple bridges, the executable-memory crate of `R4-08`,
  SIMD kernels if safe target-feature functions do not suffice,
  and a raw-pointer bus only if [`R5-04`][ph5] shows it is needed; each keeps `missing_safety_doc`,
  uses `expect` over `allow`, holds no mutable static, and runs under Miri where Miri reaches;
  Kani proves a few bounded pieces; cargo-geiger reports but does not gate;
  the pull request names every new unsafe block and crate, and the owner owns each safety argument
  ([Rules and lints](#rules-and-lints-that-make-unsafe-code-reviewable)).
- **The repository's `.config` and `.github` checks** gain a `cargo` entry in `dependabot.yml`,
  a `deny.toml` and a cargo-vet folder, a mise task for each tool with versions locked in `mise.lock`,
  and pull request template fields for new unsafe code and new crates; each change is called out in its pull request
  ([Lock files](#lock-files-update-bots-vendoring-and-sboms); [Agent-written code](#agent-written-code)).
  Hardening the guard to cover the file tools, left open by `R0-06`, also feeds this.
- **[`R4-11`][r411-impl]** adds the jobs: cargo-deny and cargo-vet per pull request and weekly,
  a Linux job at `rust-version` with private packages included, a scheduled job trying the newest dependencies,
  and Miri and sanitisers on dated nightlies
  ([The minimum Rust version](#the-minimum-rust-version-cargos-rules-and-the-resolver);
  [Tools](#tools-that-check-unsafe-code)).
- **[`R4-12`][r412-impl]** takes edition 2024, resolver 3, and `rust-version` 1.97 in the root manifest,
  `rust-toolchain.toml` pinning 1.100.1 with rustfmt, Clippy, and every shipped target, nightly only by date,
  cargo-auditable and an SBOM in the release pipeline, and the exception crates as members with their own lint tables
  ([Toolchain pins](#toolchain-pins-the-release-train-and-nightly)).
- **[`R4-04`][r404-rec]**'s safe wrappers are the FFI exception crates, each with its invariants in one module;
  Miri does not reach them, so sanitisers and device tests carry the check
  ([Where an emulator needs unsafe code](#where-an-emulator-needs-unsafe-code)).
- **[`R4-08`][r408-impl]**'s Cranelift option sets the minimum's floor: 1.97 for the newest stable Cranelift, 0.138.1,
  and 1.98 once 0.139.0 is out, since its release candidate of 2026-12-05 declares 1.98.0;
  the floor rises about one Rust release every six weeks, two or three behind stable (calculated from crates.io)
  ([What builders and dependencies need](#what-builders-and-dependencies-need)).

## Open questions

- How much of a likely dependency graph do all nine imported audit sets cover?
  Eight sit in repositories not yet in the register, so this session could not open them;
  the same name count against the five lock files answers it once their proposed lines are in.
- Does a Cargo older than 1.100 ignore the cooldown keys silently?
  The pages read do not say; a build at the minimum in [`R5-10`][ph5] shows it.
- Does a lock around every libretro call cost anything measurable?
  Only a run answers it; [`R5-02`][ph5], which measures the cost of each binding style, could add it.

## Sources

Every outside source was read on 2026-12-07; a commit in an address fixes its version,
and the Rust project's books are the stable editions served that day, at Rust 1.100.1.
Repository files were read at commit `a918262`, and the approved notes on `main`.

- Notes of this repository: [`R0-03`][r003-deps], [`R0-06`][r006-rec], [`R1-62`][r62-rust], [`R1-63`][r63-api],
  [`R1-67`][r67-cmp], [`R2-02`][r202-own], [`R2-04`][r204-speed], [`R3-07`][r307-rec], [`R3-12`][r312-web],
  [`R4-01`][r401-impl], [`R4-04`][r404-prov], [`R4-08`][r408-unsafe], [`R4-10`][r410-miri], [`R4-11`][r411-impl],
  and [`R4-12`][r412-nightly]; ADRs [0002][adr2], [0003][adr3], [0004][adr4], and [0006][adr6]; the [register][reg],
  [guard][guard], [settings][settings], [`dependabot.yml`][repo-dbot], [`mise.lock`][repo-mise-lock],
  [`LICENSE-EXCEPTIONS`][lic-exc], [`CONTRIBUTING.md`][contrib], and [pull request template][pr-tmpl];
  the [roadmap][ph4].
- The Rust project: the Cargo Book's [rust-version][cargo-rv], [resolver][cargo-resolver],
  [configuration][cargo-config], [CI guide][cargo-ci], [manifest][cargo-manifest], [unstable features][cargo-unstable],
  [FAQ][cargo-faq], [yank][cargo-yank], [vendor][cargo-vendor], and [build][cargo-build] pages;
  the [rustup book][rustup]; the [Rust Book][book-nightly]; the [Edition Guide][ed-static]; the [Reference][ref-unsafe];
  the [Rustonomicon][nomicon-meaning]
  ([working with unsafe][nomicon-working]);
  the rustc book's [allowed lints][lints-allowed], [lint levels][lint-levels], [mitigations][rustc-mitig],
  [iOS][rustc-ios], and [Android][rustc-android] pages; [std::arch][std-arch]; the [Clippy list][clippy] (master);
  the [Unsafe Code Guidelines][ucg]; [RFC 3458][rfc3458] at `f5749bae`; the [Miri README][miri] at `05e35a9`;
  the [standard library safety policy][std-safety]; the [Forge LLM policy][forge-llm]
  (announced 2026-08-05);
  blog posts [Rust 1.84.0][rust184], [1.86.0][rust186], [1.87.0][rust187], [1.100.0][rust1100],
  the [release list][rust-releases], [Trusted Publishing][cio-tp] (2025-07-11),
  crates.io updates of [2026-01-21][cio-jan], [2026-02-13][cio-malware], and [2026-07-13][cio-jul],
  and [arrayref][arrayref] (2026-08-20).
- Tools: the cargo-deny book's [advisories][deny-adv], [bans][deny-bans], [licences][deny-lic],
  and [configuration][deny-cfg] pages;
  the cargo-vet book's [imports][vet-import] and [criteria][vet-criteria] pages
  and its [registry][vet-registry] at `a9bde85`; [RustSec][rustsec] and its [list][rustsec-list];
  READMEs through the [crates.io API][cio-api] of [cargo-audit][cargo-audit], [cargo-crev][crev],
  [cargo-supply-chain][supply-chain], [cargo-cyclonedx][cyclonedx], [cargo-sbom][cargo-sbom],
  [cargo-auditable][auditable], [cargo-geiger][geiger], and [Kani][kani]; Kani's [feature page][kani-features];
  [Renovate's Cargo page][renovate] (Renovate 45).
- GitHub Docs: [Advisory Database][gh-adb], [Dependabot ecosystems][dbot-eco], and [Dependabot options][dbot-opts].
- Open-tier files, pinned: TetaNES [`Cargo.lock`][teta-lock], [`deny.toml`][teta-deny], [`security.yml`][teta-sec],
  and [`ci.yml`][teta-ci]; jgenesis [`Cargo.lock`][jg-lock] and [`rust.yml`][jg-ci];
  MartyPC [`Cargo.lock`][marty-lock] and [toolchain file][marty-tc]; rustboyadvance-ng [`Cargo.lock`][rbng-lock];
  dust [`Cargo.lock`][dust-lock]; Lazuli [toolchain file][lazuli-tc].
- Other-tier files and READMEs: [wgpu README][wgpu-readme] and [manifest][wgpu-cargo] at `b02591b`;
  [winit README][winit-readme] at `8308b12`; the [tokio README][tokio] of 1.54.1 through the crates.io API;
  Wasmtime's cargo-vet [audit file][wt-audits] at `93ac989`; [Linux Makefile][linux-make] at `36727e3`;
  kernel [coding guidelines][kernel-guide] and [general information][kernel-general]
  (documentation 7.4.0-rc6); the Flathub Rust extension at [`3eb7abe`][flathub-25] and [`c9fd7fd`][flathub-26].
- Distributions: [Debian madison][madison], [Fedora mdapi][mdapi], and [Repology][repology], at query time.
- Makers: [Apple's upcoming requirements][apple-req]; Google's [Rust in Android][google-android] (2025-11-13);
  [AOSP Rust modules][aosp-lints] (updated 2026-12-01).
- Licences and papers: [MPL-2.0][mpl]; [GPL FAQ][gpl-faq]
  (dated 2026-01-13);
  [LGPL-3.0][lgpl]; Spracklen and others on [package hallucinations][hallucinate] (version 3, 2025-03-02).

[adr2]: ../../../adr/0002-license-under-gpl-3-0-or-later.md
[adr3]: ../../../adr/0003-permit-conveying-through-app-stores.md
[adr4]: ../../../adr/0004-take-contributions-on-the-outbound-licence.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[adr6-other]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#sources-that-are-not-emulators
[reg]: ../../../../.claude/hooks/source-register.txt
[guard]: ../../../../.claude/hooks/source-guard.sh
[settings]: ../../../../.claude/settings.json
[repo-dbot]: ../../../../.github/dependabot.yml
[repo-mise-lock]: ../../../../.config/mise.lock
[lic-exc]: ../../../../LICENSE-EXCEPTIONS
[contrib]: ../../../../.github/CONTRIBUTING.md
[pr-tmpl]: ../../../../.github/PULL_REQUEST_TEMPLATE.md
[ph4]: ../../../roadmap/research.md#phase-4-technology-stack
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r003-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r006-rec]: ../policy/R0-06-provenance-controls.md#recommendation
[r006-hook]: ../policy/R0-06-provenance-controls.md#what-this-repositorys-controls-cover
[r62-rust]: ../../emulators/multi-system/R1-62-jgenesis.md#rust-design-choices-in-summary
[r62-tests]: ../../emulators/multi-system/R1-62-jgenesis.md#tests-and-published-results
[r63-api]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-model-and-entry-points
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[r67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#dependencies
[r202-own]: ../techniques/R2-02-memory.md#ownership-in-rust
[r204-speed]: ../techniques/R2-04-video-2d.md#speed-of-software-rendering-in-rust
[r307-rec]: ../hosts/R3-07-linux-platform.md#recommendation
[r312-web]: ../hosts/R3-12-other-hosts.md#the-web-threads-isolation-and-webassembly-features
[r401-impl]: R4-01-rust-core-architecture.md#implications-for-rustalgia
[r404-prov]: R4-04-rust-with-c-and-cpp.md#provenance-and-what-the-tools-cannot-see
[r404-unsafe]: R4-04-rust-with-c-and-cpp.md#checking-unsafe-code-across-the-boundary
[r404-rec]: R4-04-rust-with-c-and-cpp.md#recommendation
[r408-unsafe]: R4-08-recompilation-in-rust.md#unsafe-code-unwinding-and-debugging-generated-code
[r408-impl]: R4-08-recompilation-in-rust.md#implications-for-rustalgia
[r408-cl]: R4-08-recompilation-in-rust.md#cranelift-what-it-costs
[r410-miri]: R4-10-testing.md#coverage-mutation-testing-miri-and-sanitisers
[r410-fuzz]: R4-10-testing.md#fuzzing-engines-and-continuous-services
[r411-impl]: R4-11-devices-and-ci.md#implications-for-rustalgia
[r411-keys]: R4-11-devices-and-ci.md#signing-keys-and-release-provenance
[r412-impl]: R4-12-workspace-and-releases.md#implications-for-rustalgia
[r412-nightly]: R4-12-workspace-and-releases.md#nightly-levers-and-caching
[r412-ws]: R4-12-workspace-and-releases.md#cargo-workspaces-members-inheritance-and-lints
[r412-open]: R4-12-workspace-and-releases.md#open-questions
[cargo-rv]: https://doc.rust-lang.org/cargo/reference/rust-version.html
[cargo-resolver]: https://doc.rust-lang.org/cargo/reference/resolver.html
[cargo-config]: https://doc.rust-lang.org/cargo/reference/config.html
[cargo-ci]: https://doc.rust-lang.org/cargo/guide/continuous-integration.html
[cargo-manifest]: https://doc.rust-lang.org/cargo/reference/manifest.html
[cargo-unstable]: https://doc.rust-lang.org/cargo/reference/unstable.html
[cargo-faq]: https://doc.rust-lang.org/cargo/faq.html
[cargo-yank]: https://doc.rust-lang.org/cargo/commands/cargo-yank.html
[cargo-vendor]: https://doc.rust-lang.org/cargo/commands/cargo-vendor.html
[cargo-build]: https://doc.rust-lang.org/cargo/commands/cargo-build.html
[rustup]: https://rust-lang.github.io/rustup/overrides.html
[book-nightly]: https://doc.rust-lang.org/book/appendix-07-nightly-rust.html
[ed-static]: https://doc.rust-lang.org/edition-guide/rust-2024/static-mut-references.html
[ref-unsafe]: https://doc.rust-lang.org/reference/unsafety.html
[nomicon-meaning]: https://doc.rust-lang.org/nomicon/safe-unsafe-meaning.html
[nomicon-working]: https://doc.rust-lang.org/nomicon/working-with-unsafe.html
[lints-allowed]: https://doc.rust-lang.org/rustc/lints/listing/allowed-by-default.html
[lint-levels]: https://doc.rust-lang.org/rustc/lints/levels.html
[rustc-mitig]: https://doc.rust-lang.org/rustc/exploit-mitigations.html
[rustc-ios]: https://doc.rust-lang.org/rustc/platform-support/apple-ios.html
[rustc-android]: https://doc.rust-lang.org/rustc/platform-support/android.html
[std-arch]: https://doc.rust-lang.org/std/arch/index.html
[clippy]: https://rust-lang.github.io/rust-clippy/master/index.html
[ucg]: https://rust-lang.github.io/unsafe-code-guidelines/
[rfc3458]: https://github.com/rust-lang/rfcs/blob/f5749baed7b7ecfe03d95dc9197d0c1344712f43/text/3458-unsafe-fields.md
[miri]: https://github.com/rust-lang/miri/blob/05e35a9b77c6aa18b2a28a3efee8a0583f9a9401/README.md
[std-safety]: https://std-dev-guide.rust-lang.org/policy/safety-comments.html
[forge-llm]: https://forge.rust-lang.org/policies/llm-usage.html
[rust184]: https://blog.rust-lang.org/2025/01/09/Rust-1.84.0/
[rust186]: https://blog.rust-lang.org/2025/04/03/Rust-1.86.0/
[rust187]: https://blog.rust-lang.org/2025/05/15/Rust-1.87.0/
[rust1100]: https://blog.rust-lang.org/2026/11/12/Rust-1.100.0/
[rust-releases]: https://blog.rust-lang.org/releases/
[cio-tp]: https://blog.rust-lang.org/2025/07/11/crates-io-development-update-2025-07/
[cio-jan]: https://blog.rust-lang.org/2026/01/21/crates-io-development-update/
[cio-malware]: https://blog.rust-lang.org/2026/02/13/crates.io-malicious-crate-update/
[cio-jul]: https://blog.rust-lang.org/2026/07/13/crates-io-development-update/
[arrayref]: https://blog.rust-lang.org/2026/08/20/supply-chain-attack-on-arrayref/
[deny-adv]: https://embarkstudios.github.io/cargo-deny/checks/advisories/cfg.html
[deny-bans]: https://embarkstudios.github.io/cargo-deny/checks/bans/cfg.html
[deny-lic]: https://embarkstudios.github.io/cargo-deny/checks/licenses/cfg.html
[deny-cfg]: https://embarkstudios.github.io/cargo-deny/checks/cfg.html
[vet-import]: https://mozilla.github.io/cargo-vet/importing-audits.html
[vet-criteria]: https://mozilla.github.io/cargo-vet/audit-criteria.html
[vet-registry]: https://github.com/mozilla/cargo-vet/blob/a9bde85910409be3d2d61e6f6ff6ba7a521f0412/registry.toml
[wt-audits]: https://github.com/bytecodealliance/wasmtime/blob/93ac9895e4039b26af9fe52491a7e92641fb247a/supply-chain/audits.toml
[rustsec]: https://rustsec.org/
[rustsec-list]: https://rustsec.org/advisories/
[cio-api]: https://crates.io/api/v1/crates/cargo-deny
[cargo-audit]: https://crates.io/api/v1/crates/cargo-audit/0.23.0/readme
[crev]: https://crates.io/api/v1/crates/cargo-crev/0.27.1/readme
[supply-chain]: https://crates.io/api/v1/crates/cargo-supply-chain/0.3.8/readme
[cyclonedx]: https://crates.io/api/v1/crates/cargo-cyclonedx/0.5.10/readme
[cargo-sbom]: https://crates.io/api/v1/crates/cargo-sbom/0.10.0/readme
[auditable]: https://crates.io/api/v1/crates/cargo-auditable/0.7.8/readme
[geiger]: https://crates.io/api/v1/crates/cargo-geiger/0.14.0/readme
[kani]: https://crates.io/api/v1/crates/kani-verifier/0.68.0/readme
[kani-features]: https://model-checking.github.io/kani/rust-feature-support.html
[renovate]: https://docs.renovatebot.com/modules/manager/cargo/
[gh-adb]: https://docs.github.com/en/code-security/security-advisories/working-with-global-security-advisories-from-the-github-advisory-database/about-the-github-advisory-database
[dbot-eco]: https://docs.github.com/en/code-security/dependabot/ecosystems-supported-by-dependabot/supported-ecosystems-and-repositories
[dbot-opts]: https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference
[teta-lock]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/Cargo.lock
[teta-deny]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/deny.toml
[teta-sec]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.github/workflows/security.yml
[teta-ci]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.github/workflows/ci.yml
[jg-lock]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/Cargo.lock
[jg-ci]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/.github/workflows/rust.yml
[marty-lock]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/Cargo.lock
[marty-tc]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/rust-toolchain.toml
[rbng-lock]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/Cargo.lock
[dust-lock]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/Cargo.lock
[lazuli-tc]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/rust-toolchain.toml
[wgpu-readme]: https://github.com/gfx-rs/wgpu/blob/b02591b228f267d446b3d1b276f3d68668326da2/README.md
[wgpu-cargo]: https://github.com/gfx-rs/wgpu/blob/b02591b228f267d446b3d1b276f3d68668326da2/Cargo.toml
[winit-readme]: https://github.com/rust-windowing/winit/blob/8308b1294eb16670db5d3396ff2a2ee7af6577bc/README.md
[tokio]: https://crates.io/api/v1/crates/tokio/1.54.1/readme
[linux-make]: https://github.com/torvalds/linux/blob/36727e33dc6a7655d52370afb22696a0b418d70c/Makefile
[kernel-guide]: https://docs.kernel.org/rust/coding-guidelines.html
[kernel-general]: https://docs.kernel.org/rust/general-information.html
[flathub-25]: https://github.com/flathub/org.freedesktop.Sdk.Extension.rust-stable/blob/3eb7abe30d33d528299ec95e32a64eb70aafda32/org.freedesktop.Sdk.Extension.rust-stable.json
[flathub-26]: https://github.com/flathub/org.freedesktop.Sdk.Extension.rust-stable/blob/c9fd7fde3fa6181016a6fbae3e26958670389445/org.freedesktop.Sdk.Extension.rust-stable.json
[madison]: https://qa.debian.org/madison.php?package=rustc
[mdapi]: https://mdapi.fedoraproject.org/f45/pkg/rust
[repology]: https://repology.org/api/v1/project/rust
[apple-req]: https://developer.apple.com/support/upcoming-requirements/
[google-android]: https://blog.google/security/rust-in-android-move-fast-fix-things/
[aosp-lints]: https://source.android.com/docs/setup/build/rust/building-rust-modules/android-rust-modules
[mpl]: https://www.mozilla.org/media/MPL/2.0/index.txt
[gpl-faq]: https://www.gnu.org/licenses/gpl-faq.html#LGPLStaticVsDynamic
[lgpl]: https://www.gnu.org/licenses/lgpl-3.0.txt
[hallucinate]: https://arxiv.org/abs/2406.10279
