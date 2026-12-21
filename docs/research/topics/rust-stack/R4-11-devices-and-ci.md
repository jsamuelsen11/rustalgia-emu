---
title: Testing on devices, and the continuous integration matrix
roadmap_item: R4-11
status: approved
date: 2026-12-07
---

# Testing on devices, and the continuous integration matrix

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [What this repository runs today](#what-this-repository-runs-today)
  - [Hosted runners: what exists and what it costs](#hosted-runners-what-exists-and-what-it-costs)
  - [What hosted runners can and cannot test](#what-hosted-runners-can-and-cannot-test)
  - [Rust targets, cross-compilation, and the Apple SDK terms](#rust-targets-cross-compilation-and-the-apple-sdk-terms)
  - [Caches, triggers, and unreliable hosts](#caches-triggers-and-unreliable-hosts)
  - [Device farms and their churn](#device-farms-and-their-churn)
  - [Owned devices and self-hosted runners](#owned-devices-and-self-hosted-runners)
  - [How the studied projects test on devices](#how-the-studied-projects-test-on-devices)
  - [Workflow security](#workflow-security)
  - [Signing keys and release provenance](#signing-keys-and-release-provenance)
  - [Legal risks](#legal-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Hosted runners only, with simulators and emulators](#1-hosted-runners-only-with-simulators-and-emulators)
  - [2. Hosted runners plus a device farm for releases](#2-hosted-runners-plus-a-device-farm-for-releases)
  - [3. A self-hosted device lab](#3-a-self-hosted-device-lab)
  - [4. Scheduled heavy jobs against per-change gates](#4-scheduled-heavy-jobs-against-per-change-gates)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what Rustalgia should build and test on each change and each release, on which runners and devices,
and at what cost.

The evidence favours, for the owner to decide, GitHub's free standard runners for every change,
with native builds and tests on Linux and Windows for x64 and arm64 and on macOS arm64,
every mobile and web target built, and the Android Emulator on Linux for glue tests; heavy jobs on a nightly schedule;
physical phones reached through a farm on that schedule and before each release,
behind one test entry point that does not depend on the farm; and signing keys only in a protected release environment.
On a public repository the hosted part costs nothing;
the farm part fits Firebase's no-cost plan until that service closes on 2027-09-30,
and costs about 76.50 US dollars a month on AWS or 90 on Google's successor platform after it.

Three points matter most to Rustalgia.
No hosted runner read offers a phone or an iPhone, no free runner has a GPU,
and GitHub's paid GPU runners carry a Tesla T4, a data-centre card unlike a phone's (from memory).
So CI proves the core and the glue but never a phone's driver, and on x64 runners not the arm64 Android code;
that needs a farm or owned devices.
The farm that earlier notes priced is closing and its successor is in preview, so device tests must not be tied to it.
And a self-hosted device on a public repository is safe only on triggers that never run a stranger's code.

## Scope

- Question: what should Rustalgia build and test on each change and each release, on which runners and devices,
  and at what cost?
- Covered: hosted CI runners and their limits, emulators and simulators in CI, device farms, owned devices,
  the shape of the matrix (targets, triggers, caches, flaky hosts), workflow security, signing keys in CI,
  and release provenance.
  Left to other items: the test content and harnesses ([`R4-10`][r410-gate]), workspace layout
  and release engineering ([`R4-12`][n412]), the supply chain
  and minimum Rust version ([`R4-13`][n413]), benchmarks ([`R4-09`][r409-rec]), and every measured build time
  and cost ([`R5-10`][ph5]).
- Sources: builds on the approved notes by link and does not repeat them: [`R1-91`][r91-tests], [`R2-15`][r215-harn],
  [`R3-01`][r301-rust], [`R3-03`][r303-tf], [`R3-05`][r305-test], [`R3-06`][r306-impl], [`R3-07`][r307-impl],
  [`R3-08`][r308-arm], [`R3-11`][r311-send], [`R3-12`][r312-impl], and the studies of [mGBA][r32-ci], [Azahar][r36-rel],
  [Dolphin][r53-tests], [MesenCE][r61-tests], and [Delta][r65-qa], whose Scope sections give their sources, tiers,
  and closed parts.
  The testing and performance studies `R4-10` and `R4-09` are merged on `main` but not on this branch,
  so they are linked through the [roadmap][ph4]; their hand-offs to this item were read on `main`.
- Outside sources were read on 2026-12-05 by tier under [ADR 0006][adr6] and the [register][reg]:
  makers' documentation of GitHub, Google
  (Android, Firebase, and Google Cloud),
  Apple, Amazon, Samsung, Microsoft, and the Rust project; documentation of GitLab, Buildkite, zizmor, nextest,
  ClusterFuzzLite, SLSA, Reproducible Builds, and F-Droid; open-tier workflow files of PPSSPP, Azahar, PCSX2, RetroArch,
  and Dolphin's FifoCI, pinned and described at the level of parts; wgpu's workflow
  (tier "other");
  READMEs of CI tools; and the prose of sources not yet in the register, for which the pull request proposes lines.
  Nothing rests on a forum or a video.
- Platform versions: GitHub's documentation as served on 2026-12-05
  (no version shown)
  with runner images Ubuntu 22.04 to 26.04, Windows Server 2022 and 2025, Windows 11 Arm, and macOS 15 and 26;
  Android Studio pages last updated 2026-01-16 and 2026-11-13; Firebase Test Lab pages of 2026-12-03;
  stable Rust 1.100.1; Apple's Xcode and Apple SDKs Agreement EA2002, printed 06/08/2026
  (read as 2026-06-08 in US order; inference).
  Each page's own date is given at the point of use; Apple's developer pages show none.
- Method: four evidence gatherers read the notes and the sources; this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a calculation shown beside it.
- Not examined: `hrydgard/ppsspp-frametest-ci`
  (closed: frame dumps of games, which PPSSPP's frame-test step fetches; only the step was read)
  and `developer.android.com/google/play/requirements/64-bit` (closed: it lists system-image downloads).
  Skipped inside open files under the hazard rule: Azahar's `build.yml` at `e1dc327` lines 373 to 379,
  which name its Android signing secrets
  (names not recorded);
  and in PCSX2's `release_cut_new.yml` at `ea17ec7`, the lines naming keys, passwords, or certificates,
  filtered out before reading.
- Refused or unreadable (research log): the source guard blocks commit look-ups on repositories not yet registered
  (met for `actions/runner-images`, `ReactiveCircus/android-emulator-runner`, `cross-rs/cross`, `sonos/dinghy`,
  `rhysd/actionlint`, and `mozilla/sccache`), so the READMEs of these and of `rust-cross/cargo-zigbuild`,
  `Swatinem/rust-cache`, and `DeviceFarmer/stf`, all unregistered, are cited unpinned, read through the prose filter,
  and the runner images' own software lists were not read; `cirrus-ci.org` did not resolve;
  Firebase's device catalogue loads from an unregistered API host and was not read;
  Sauce Labs and Samsung documentation addresses returned 404.

## Findings

### What the approved notes already settle

Console test programs run in CI in five of 30 studied projects,
and firmware is the reason named most often for suites that never run ([`R1-91`][r91-tests]; inference in R1-91).
The strongest merge gate found is PPSSPP's
(inference in R2-15):
its headless list runs on Windows, macOS, and Linux, and three of those jobs are required checks ([`R2-15`][r215-harn]).
MesenCE runs recorded tests on a hosted Windows runner with no required check ([`R1-61`][r61-tests]);
Azahar's tests gate Linux and one macOS slice while its Windows failures are only logged
and its Android build has no test step ([`R1-36`][r36-rel]).
Dolphin and mGBA run their own Buildbot servers; mGBA's has 133 builders,
some running its performance harness on consoles
([`R1-53`][r53-tests]; [`R1-32`][r32-ci]),
the only such case found in the studied notes
(inference; searched the emulator studies for "Buildbot" and "self-hosted").

The phase 3 notes hand this item a list.
[`R3-05`][r305-impl] asks for a GPU matrix of Adreno on Qualcomm's driver, Adreno on Turnip, Mali, PowerVR, and Xclipse,
mapped to farm models by hand, the Android Emulator on every change,
and the headless runner of [`R2-15`][r215-harn] built as a farm's game-loop entry point.
[`R3-06`][r306-impl] adds 16 KiB page images, the current target API, arm64 and x86_64, and,
for a personal Play account, Play's closed test of 12 testers for 14 days;
[`R3-07`][r307-impl] x86-64 and aarch64 Linux builds, gamescope runs, and one Mali-G31 or G52 device;
[`R3-08`][r308-arm] a windows-11-arm job from the start and an owned Adreno device for rendering;
[`R3-01`][r301-rust] an XCFramework built on a macOS runner and device testing of Tier 2 iOS targets;
[`R3-12`][r312-impl] a macOS arm64 runner with notarisation, a `wasm32` build, and the tvOS target.
[`R2-15`][r215-impl] asks that test jobs be required, references be kept per host and back end,
and fuzzing run in its own job.

The two phase 4 studies merged on `main` add the rest ([roadmap][ph4]).
`R4-10` recommends an aggregating required check; lint, unit and property tests, vectors, test-program suites,
and a Miri subset on every pull request, blocking; coverage and diff mutants, not blocking; fuzzing, a full mutant run,
and cache warming on a schedule; software GPU drivers for frame tests; and nextest archives to move tests to devices.
`R4-09` asks for instruction-count benchmark jobs on Linux x64 and arm64 runners,
no self-hosted runner on pull requests, and a quiet Arm board and low, middle,
and high phones for wall-clock and sustained runs.
The findings below add what those notes leave open.

### What this repository runs today

Three workflows run on `ubuntu-24.04`: [`ci.yml`][ci] with format, lint, security, title, and gate jobs;
[`links.yml`][links-wf], a weekly link check; and [`label.yml`][label-wf] (observed).
Workflow permissions default to read, checkouts keep no credentials,
untrusted event fields reach the shell only through environment variables,
actions are pinned to full commit hashes with the version in a comment, and superseded runs are cancelled
([`ci.yml`][ci], lines 9 to 14 and 22 to 66; observed).
A comment calls the gate job "The only required status check" and adds new jobs to its needs list,
"never to the ruleset" ([`ci.yml`][ci], line 73), so the matrix can grow without touching branch rules (inference).

Every job except the gate, an inline shell step, runs a mise task,
and tool versions and checksums are locked in [`mise.lock`][mise-lock] (observed);
the six CI runs on `main` up to `fe34814` took 33 to 43 seconds each (GitHub REST API, start to last update; observed).
The repository is public and belongs to a personal account, not an organisation
(GitHub REST API; observed), which decides which runners it may use (below).
Nothing builds Rust yet.

### Hosted runners: what exists and what it costs

GitHub's [runners reference][gh-run]
(as served 2026-12-05, no version shown)
says: "Use of the standard GitHub-hosted runners is free and unlimited on public repositories."
Each job on the runners below gets a new virtual machine; the single-CPU `ubuntu-slim` runner uses a container instead
(same page).
For public repositories the standard runners are:

| Host | CPUs and memory | Labels named |
|---|---|---|
| Linux x64 | 4, 16 GB | `ubuntu-22.04`, `ubuntu-24.04`, `ubuntu-26.04` |
| Linux arm64 | 4, 16 GB | the same with `-arm` |
| Windows x64 | 4, 16 GB | `windows-2022`, `windows-2025`, `windows-2025-vs2026` |
| Windows arm64 | 4, 16 GB | `windows-11-arm`, `windows-11-vs2026-arm` |
| macOS arm64 (M1) | 3, 7 GB | `macos-15`, `macos-26`, `xcode-27` |
| macOS Intel | 4, 14 GB | `macos-15-intel`, `macos-26-intel` |

Each has a 14 GB disk (same page; table built for this note).
Private repositories get 2 CPUs and 8 GB on Linux and Windows,
so [`R3-08`][r308-arm]'s "4 processors and 16 GB" holds for public repositories only (observed).
The [runner-images README][runner-img] says a `-latest` label moves over "1-2 months" during a migration,
and it and the reference disagree today on what `ubuntu-latest` means (observed); pinned labels,
as this repository uses, avoid that drift (inference).
The README keeps at most two general images per system and "only three major.minor versions" of Xcode's platform tools
and simulator runtimes (observed; quoted fragment).

No standard runner has a GPU (searched the reference for "GPU": it appears only under larger runners).
GPU runners carry one NVIDIA Tesla T4 and cost 0.052 US dollars a minute on Linux and 0.102 on Windows
([larger runners][gh-large]; [runner pricing][gh-price]),
and "Larger runners are not free for public repositories";
they are offered only to organisations on the Team or Enterprise Cloud plans ([runner pricing][gh-price]).
A personal account's repository cannot use them (inference).
Thirty minutes a night of the Linux GPU runner would cost 46.80 US dollars a month
(0.052 times 30 times 30; calculated), and the T4 is a data-centre card, unlike any phone's GPU (from memory).

Rates matter only for a private repository or larger runners: per minute, Linux x64 2-core 0.006 US dollars,
Linux arm64 0.005, Windows 0.010, macOS 0.062
([runner pricing][gh-price]); GitHub Free includes 12 US dollars of compute a month ([Actions billing][gh-bill]).
An illustrative pull-request run of 15 minutes on each Linux runner, 20 on each Windows runner, 20 on macOS,
and 15 for Android and web builds on Linux would cost 1.90 US dollars privately, 65% of it macOS, and 0 publicly
(calculated; the minutes are assumptions that [`R5-10`][ph5] measures).
Limits on GitHub Free: 6 hours a job, 256 jobs a matrix, 20 concurrent jobs of which 5 macOS,
and 10 GB of cache per repository ([limits][gh-limits];
observed). macOS jobs "may take longer to start" at busy times (same).

Hardware behind a label varies.
PPSSPP notes that some Linux arm64 hosts are Neoverse V3 cores without 32-bit Arm,
so it runs its armhf build under QEMU on x64 instead
([PPSSPP `build.yml`][pp-a], lines 297 to 325; observed),
and its frame tests run on x64 only because 23 of 30 reference dumps differ on arm64,
a difference older than the arm64 job
(lines 588 to 590; observed).
wgpu runs its Windows GPU tests in two attempts with a host watchdog because "Windows CI intermittently lands on hosts
that stall for a minute or more at a time" ([wgpu `ci.yml`][wgpu-ci], lines 636 to 666 and 887 to 913).

Other services: GitLab's hosted runners include Linux, GPU Linux, and macOS and Windows in beta,
with macOS for open source programmes and paid plans
([GitLab runners][gl-run]; [GitLab macOS][gl-mac]; observed),
and public projects in its open source programme pay half the compute factor
([compute minutes][gl-min]; observed); Rustalgia's code is on GitHub, so GitLab would need a mirror (inference).
Buildkite's free plan gives 2,000 Linux hosted vCPU minutes a month, with macOS and Windows hosted agents paid
([Buildkite pricing][bk-price]; observed).
Cirrus Labs announced on 2026-04-07 that "Cirrus CI will shut down effective Monday, June 1, 2026"
([Cirrus Labs][cirrus]); a free CI service can end within two months of notice (inference).

### What hosted runners can and cannot test

Desktop hosts are covered natively: Linux and Windows on x64 and arm64 and macOS on arm64 can build and run tests
([runners reference][gh-run]).
Rendering tests need a software driver:
wgpu installs Mesa on Linux and Windows and Microsoft's WARP on Windows before its GPU tests
([wgpu `ci.yml`][wgpu-ci], lines 704 to 738; observed).
Whether Metal reaches a GPU on the standard M1 runner is stated by neither GitHub page
(searched both for "GPU" and "Metal"); wgpu runs its GPU job there in forks, which suggests it does (inference).

GitHub says its Linux runners "support hardware acceleration for Android SDK tools", naming no architecture
([runners reference][gh-run]).
Google's [emulator acceleration page][and-accel]
(last updated 2026-11-13)
pairs x86-64 hosts with x86 or x86_64 images and arm64 hosts with arm64-v8a images,
and says mismatched images cannot use its VM acceleration, so an x64 runner accelerates only x86
or x86_64 images (observed).
Hosted CI on x64 therefore tests Rustalgia's x86_64 Android build, not the arm64 build phones run, recompiler included;
whether an arm64 Linux runner runs arm64-v8a images accelerated is open until [`R5-10`][ph5] tries it (inference).
On arm64 macOS runners "Nested-virtualization is not supported"
([runners reference][gh-run]), so no Android Emulator runs there.
The [android-emulator-runner README][emu-runner]
(default branch, unpinned)
calls Ubuntu runners "2-3 times faster than the macOS ones" and defaults to the SwiftShader software GPU (observed).
Google's [managed devices][and-gmd] (last updated 2026-01-16) select SwiftShader on servers without hardware rendering,
"such as GitHub Actions", and their lean test images support only API level 30 (observed),
far below the current target API that [`R3-06`][r306-impl] requires (inference).

For iOS, macOS runners ship Xcode with simulator runtimes (above).
Apple says the Simulator "doesn't try to exactly simulate the GPU" and advises "Don't use Simulator to design your iOS,
tvOS, or visionOS rendering engine" ([Metal in Simulator][apl-sim], no date shown).
A simulator run checks the core, glue, and interface logic,
not the renderer (inference). arm64 macOS runners have no fixed device identifier,
and Intel ones have one that a developer account can register
([runners reference][gh-run]; observed), so only an Intel runner could sign as a registered device (inference).
Apple's [Xcode Cloud][xcc] includes 25 compute hours a month with Apple Developer Program membership,
then 49.99 US dollars for 100 hours up to 3,999.99 for 10,000;
the [workflow reference][xcc-ref] speaks of tests on "simulated devices"
and no page read names a physical destination (observed), so it is a simulator and build service (inference).

No hosted runner of GitHub, GitLab, or Buildkite offers an iPhone, an iPad, or an Android phone
(searched the runner pages read for "device", "iPhone", and "Android").

### Rust targets, cross-compilation, and the Apple SDK terms

The [rustc book][rustc-tiers] (stable 1.100.1) defines Tier 1 targets as tested after each change,
and Tier 2 as "guaranteed to build" with "Automated tests are not always run
so it's not guaranteed to produce a working build".
Tier 1 includes `aarch64-apple-darwin`, `aarch64-pc-windows-msvc`, `x86_64-pc-windows-msvc`,
and Linux on x86-64 and aarch64.
The iOS, tvOS, Android, and `wasm32` targets Rustalgia would ship are Tier 2: `aarch64-apple-ios`, `aarch64-apple-tvos`,
`aarch64-linux-android`, `x86_64-linux-android`, `wasm32-unknown-unknown`, and the arm64 iOS and tvOS simulator targets;
others, such as `arm64e-apple-ios`, `x86_64-apple-tvos`, and `riscv64-linux-android`, are Tier 3 (observed).
For the mobile targets, Rustalgia's CI is the only test of its code (inference, as in [`R3-01`][r301-rust]).
Rust ships every six weeks, 1.100.0 on 2026-11-12
([release notes][rust-rel]; 42 days apart, calculated),
and tiers move between releases (observed), so the matrix needs a check each release (inference).

Cargo's per-target runner setting wraps every test binary, so foreign tests can run under an emulator or a device shim
([Cargo configuration][cargo-cfg]; observed).
[cross][cross] (default branch, unpinned) runs tests for foreign Linux targets in containers under QEMU,
where "testing may fail due to QEMU bugs rather than bugs in your crate", runs them one at a time,
and on Android only native tests that do not need the Android runtime (observed).
PPSSPP runs its LoongArch64, RISC-V 64,
and armhf headless tests under user-mode QEMU with a longer time limit and a known-failures list per architecture
([PPSSPP `build.yml`][pp-b], lines 461 to 476; observed).
wgpu runs Clippy over 20 targets but its tests on three hosts only
([wgpu `ci.yml`][wgpu-ci], lines 71 to 211 and 636 to 650; observed).

Legal risk, recorded as a finding: Apple's [Xcode and Apple SDKs Agreement][apl-sdk] (EA2002) forbids running the Apple
Software "on any non-Apple-branded computer or device, or to enable others to do so" (section 2.7).
A macOS SDK in a Linux container, such as the images [cargo-zigbuild][zigbuild] offers
(default branch, unpinned), breaches it (inference).
GitHub says its macOS runners are hosted in its own macOS cloud
([runners reference][gh-run]); that this cloud runs on Apple hardware is (from memory).
Apple targets are therefore built only on macOS runners (inference).

### Caches, triggers, and unreliable hosts

GitHub's [cache][gh-cache] removes entries unused for 7 days and evicts beyond 10 GB.
A pull request's cache serves only re-runs of that pull request,
and only trusted triggers write the default branch's cache; anyone who can open a pull request can read a cache
(observed).
PPSSPP saves its compiler cache only from master because "PR runs filled it with caches only that PR could use,
evicting master's, which every run restores from"
([PPSSPP `build.yml`][pp-b], lines 428 to 430).
wgpu turns incremental builds off and runs a daily job to keep the caches that pull requests read
([wgpu `ci.yml`][wgpu-ci], lines 4 to 9 and 66 to 68; observed).
[rust-cache][rust-cache] keeps dependencies, not workspace crates (observed),
and wgpu limits its saving to the `trunk` branch
([wgpu `ci.yml`][wgpu-ci], lines 260 to 264; observed);
in [sccache][sccache] "Crates that invoke the system linker cannot be cached" (both default branch, unpinned).
So Rustalgia's own crates rebuild on every run,
and a cache per target for four hosts plus mobile and web targets nears the 10 GB limit (inference).

Scheduled workflows run late at busy times, "High load times include the start of every hour", may be dropped,
and stop after 60 days without activity in a public repository ([workflow events][gh-events]; observed).
A merge queue needs workflows that also run on its own event (same; observed).
[ClusterFuzzLite][cfl] sets 600 seconds of fuzzing per pull request and 3,600 seconds every 6 hours (observed).

[nextest][nextest] (page dated 2026-08-17), since 0.9.131, can fail a run on a test that passed only on retry, per test,
and marks flaky results in JUnit output (observed).
This completes `R4-10`, which recommends failing on flaky results:
nextest now does it itself (inference). wgpu instead retries the host, not the test, and reports under one check name
([wgpu `ci.yml`][wgpu-ci], lines 664 to 672 and 843 to 912; observed);
a deterministic emulator can keep test retries off and still survive a stalled host that way (inference).

### Device farms and their churn

Firebase Test Lab is deprecated: "Yes, you won't be able to run any workflows after September 30, 2027."
([migration FAQ][fb-faq], last updated 2026-12-03).
Google points users to the Developer Device Platform,
which matches Test Lab's prices for all customers until 2027-04-30 and then moves to pay-per-use
and device-slot subscriptions, with billing required (same; observed).
The platform is a preview under Google's pre-release terms ([Device Run][ddp-run], last updated 2026-12-03; observed).
Its [price list][ddp-price] gives Device Run on physical devices 0.083 US dollars a device-minute during the preview,
then from April 2027 0.20 a device-minute or 250 a device slot a month; emulators 0.017, then 0.06 or 200 (observed).
Device Run runs Android instrumentation tests, Android executables, and iOS XCTest bundles on physical devices,
with a 3-hour shard limit ([Device Run][ddp-run]; [migration guide][ddp-mig]; observed).
Neither page mentions game-loop tests
(searched both for "game"), so the route [`R3-05`][r305-test] recommends has no stated successor (inference).
This qualifies [`R3-05`][r305-test], whose Test Lab claims hold until the shut-down.

Until then, Test Lab's no-cost Spark plan gives 15 runs a day, 5 of them on physical devices;
Blaze gives 30 free physical minutes a day, then 5 US dollars a device-hour ([Test Lab pricing][fb-price]; observed).
A game-loop test launches the app with a scenario number and collects its log;
the page advises against virtual devices because "they have lower graphics frame rates than physical devices"
([Android game loop][fb-loop]).
An iOS game loop exists, through a URL scheme
([iOS game loop][fb-ios]; observed), so Test Lab reaches physical iPhones on a free plan for now (inference).
Physical-device results add start-up time, CPU, memory, and frames per second ([Test Lab results][fb-res]; observed).

[AWS Device Farm][aws-price] charges 0.17 US dollars a device-minute after a one-time trial of 1,000 free minutes
(a limited-time offer; normally 250),
or 250 a month per device slot, and runs Appium, instrumentation, and XCTest
([AWS test types][aws-types]; observed); no game-loop type was found (searched both pages for "game").
Five devices for three minutes a night is 450 device-minutes a month: within Test Lab's free minutes,
76.50 US dollars a month on AWS after its trial, and 90 on the Developer Device Platform from April 2027
(450 times 0.17 and times 0.20; calculated).
BrowserStack's open source programme names Live, Automate, and Percy under the heading "All products",
and does not name its app products, App Live and App Automate
([BrowserStack open source][bs-os]; observed);
Sauce Labs lists real-device testing from 39 US dollars a month ([Sauce Labs pricing][sauce]; observed).
[Samsung Remote Test Lab][srtl] lends current Galaxy devices for interactive use by hand, with no automated runs named
(searched for "automat" and "adb"), and names models but no chips.
Some Galaxy models use Exynos chips with Xclipse GPUs
(from memory), so it may reach an Xclipse phone without buying one (inference).

No farm page read names GPUs, so a vendor matrix is mapped by model by hand and drifts as models retire
([`R3-05`][r305-test]; Test Lab's [device page][fb-dev], whose list is served by an API).

### Owned devices and self-hosted runners

GitHub's [secure use reference][gh-secure] says self-hosted runners "should almost never be used
for public repositories", because any pull request can run code that persists on the machine;
runners made for one job take it and are then removed, but reused hardware can still expose data (observed).
Fork pull requests from first-time contributors wait for a maintainer's approval by default,
and the first-time rules are passed once any commit of the user is merged
([Actions settings][gh-settings]; [fork approval][gh-fork]; observed).
A phone or Mac on the owner's desk is therefore safe as a runner only on triggers that run no fork code:
pushes to `main`, a schedule, or a manual start, holding no secrets and reset between runs (inference).
The Mac that runs Dolphin's FifoCI was compromised by a cryptominer in August 2026 (`R4-09`, from [`R1-53`][r53-tests]).

Two open tools serve a small lab. [cargo-dinghy][dinghy]
(default branch, unpinned)
runs a crate's tests and benches on Android and iOS phones, simulators, and boards reached over SSH (observed).
[DeviceFarmer STF][stf] (default branch, unpinned) gives browser control of Android devices up to Android 15,
remote adb, and booking, and lists resetting user data between uses as a short-term goal (observed).
No studied emulator uses STF (searched the notes for "STF" and "DeviceFarmer").
`R4-10` names nextest archives as the way to move a built test set to another machine ([roadmap][ph4]).

### How the studied projects test on devices

PPSSPP builds Android arm64, armeabi-v7a, and x86_64 with its headless runner compiled in,
and iOS and tvOS on macOS runners, but no step starts an emulator, a simulator, or a device
([PPSSPP `build.yml`][pp-a], lines 253 to 282 and 340 to 351; searched for "adb", "emulator", "simulator"; observed).
On players' phones it ships a driver test screen that draws known patterns so a driver bug shows on sight
([`GPUDriverTestScreen.cpp`][pp-gpu], lines 292 to 297 and 450 to 455; observed, described at the level of parts),
and its opt-in reports carry device and settings ([`R3-11`][r311-send]).
Dolphin's [FifoCI][fifoci] has runners for Linux, macOS, and Windows, none for Android,
and its Linux runner draws to an X server with a dummy video device
(lines 21 to 26; observed);
its Android coverage comes from users through analytics and its driver-bug table ([`R3-05`][r305-drv]).
RetroArch's [Android workflow][ra-and] compiles and checks the APK and its [iOS workflow][ra-ios] builds
for a generic destination; neither runs a device (observed).
Delta relies on contributors' devices and a staged beta, and no test suite
or CI is mentioned in its prose ([`R1-65`][r65-qa]).

PPSSPP, Dolphin, and RetroArch build for mobile in CI; none of the four runs automated tests on a phone,
and all rely on people for device coverage (inference).
Apple's [TestFlight][tf] is that route on iOS: up to 10,000 external testers after review of the first build,
each on up to 30 devices, with crash reports, and feedback filterable by platform and OS version (observed);
[`R3-03`][r303-tf] holds its 90-day limit and the guideline on paid betas.

### Workflow security

On `pull_request` from a fork GitHub gives a read-only token and withholds secrets;
`pull_request_target` runs with secrets and becomes dangerous once it checks out or fetches the fork's code
([pull_request_target][gh-prt]; observed).
This repository uses neither that trigger nor `workflow_run` (observed).
"Any user with write access to your repository has read access to all secrets configured in your repository"
([secure use][gh-secure]).
Environment secrets reach only jobs that name the environment, after its rules pass: required reviewers,
an optional ban on self-review, a wait timer, and allowed branches and tags ([environments][gh-env]; observed).
With one maintainer the ban on self-review would block every release (inference).

GitHub now calls a workflow lockfile "the strongest protection available"
([secure use][gh-secure]);
a [lockfile][gh-lock] pins every action, transitive ones included,
and checks the source repository's identity at run time, rejecting a commit that lives only in a fork (observed).
For SHA-pinned actions, "Dependabot only creates alerts for vulnerable actions that use semantic versioning
and will not create alerts for actions pinned to SHA values" ([secure use][gh-secure]).
This repository runs zizmor offline ([zizmor task][zz-task]; observed),
and the [zizmor audits][zizmor] list impostor-commit and known-vulnerable-actions as needing the network (observed);
so no check here reports a known vulnerable pinned action
or a fork-only commit (inference). zizmor's cache-poisoning audit flags release workflows that restore caches
and names rust-cache among caching actions; its secrets-outside-env audit, shown only under the auditor persona,
would flag secrets outside an environment
(same page; observed). [actionlint][actionlint] adds expression and shell checks (default branch, unpinned).

### Signing keys and release provenance

Each platform's key has a different home.
Android: under Play App Signing the CI secret is the resettable upload key, and Google holds the app signing key
([Android app signing][and-sign], last updated 2026-03-06; [`R3-06`][r306-keys]);
[`R3-06`][r306-keys] recommends generating that key offline, with a backup, and supplying it to Play.
Azahar's Android job installs apksigner, gives its build step signing secrets
(lines 373 to 379, skipped under the hazard rule, so how it uses them was not read; research log),
and generates an SBOM on tag builds ([Azahar `build.yml`][az-build], lines 362 to 386; observed).
Apple: App Store Connect API keys download once, Apple keeps no copy, and a compromised key is revoked
([API keys][apl-keys]; observed);
notarisation from CI needs network access to Apple, and Apple advises "Limit notarizations to 75 per day"
([notarisation workflow][apl-notary]).
The notary service's web interface takes tokens signed with "the same key" used for the App Store Connect API
([notary web interface][apl-notary-web]),
so one revocable team key serves notarisation and the App Store Connect API (inference).
Xcode signs automatically with cloud-managed certificates tied to the developer account
([beta distribution][apl-dist]; observed);
that Xcode Cloud does the same, so that no distribution key sits in a GitHub secret,
is inference. ares keeps Apple credentials as repository secrets ([`R3-12`][r312-mac]).
PCSX2's macOS release job signs and notarises and inherits all of the caller's secrets under a write-scoped token
([PCSX2 `release_cut_new.yml`][p2-rel], lines 27 to 28 and 161 to 173; observed);
that these include Apple credentials is inference.
Publicly trusted Windows keys must be in a hardware module,
so CI calls a cloud key or signing service rather than holding the key
([`R3-08`][r308-sign]; [Artifact Signing integrations][ms-sign], 2026-05-14; inference).

Artifact attestations bind a file to its workflow, commit, and trigger, logged publicly for public repositories,
and "Artifact attestations by itself provides SLSA v1.0 Build Level 2"; GitHub advises attesting release files,
not frequent test builds ([attestations][gh-att]).
[SLSA v1.2][slsa] reserves Build Level 3 for hardened platforms that keep the signing secret from user steps (observed);
[`R0-06`][r006] records that attestations prove origin, not authorship.
[Immutable releases][gh-immut] lock a release's tag and files and attest them (observed).
Azahar attests each release file with an SBOM ([`R1-36`][r36-rel]).

For reproducible Android builds, [F-Droid][fdroid] asks for a pinned Rust toolchain, trimmed paths, the same NDK path,
and warns that apksigner from build-tools 35 makes APKs its signature copier cannot verify,
while GitHub's Ubuntu images ship 35 since July 2024 (observed); path trimming is still unstable in Cargo
([Cargo unstable][cargo-unst]; observed).

### Legal risks

These are recorded as findings; nothing here is legal advice.
Running Apple's SDK on non-Apple hardware, such as a macOS SDK in a Linux container, breaches EA2002 section 2.7
(inference; above).
Public nightly and CI builds are conveyed under GPL-3.0 and need matching source
([`R0-03`][r003-gpl]; inference, as in R0-03), so every published artefact names its commit (inference).
A CI job fetches Google's system images through the SDK tools at run time
(from memory);
they are host operating system images published by the platform maker for app testing, not console firmware,
and their licence terms were not read for this note
(research log), so a CI job fetches them on the runner and the repository never stores them (inference).
A self-hosted device that runs a stranger's code could be used against the owner's network
(inference from [secure use][gh-secure]).

## Options and trade-offs

The options are not exclusive; option 4 is a policy on top of any of the first three.

### 1. Hosted runners only, with simulators and emulators

- **What:** GitHub's standard runners for every target;
  the Android Emulator on Linux x64 and iOS simulators on macOS for glue tests; software GPU drivers for frame tests;
  QEMU for targets without a runner.
- **Costs:** never tests a phone's GPU driver, an iPhone, or sustained thermals,
  and arm64 Android code only if arm64 Linux runners run arm64 images accelerated, which is open;
  macOS concurrency of 5 on GitHub Free; noisy hosts need retries.
- **Gains:** nothing to pay on a public repository, fresh machines that fork pull requests cannot persist on,
  and every check reproducible by anyone in a fork.
- **Used by:** PPSSPP, wgpu, MesenCE, Azahar, and RetroArch, none of which tests on a phone.

### 2. Hosted runners plus a device farm for releases

- **What:** option 1 for every change,
  plus a farm run on physical phones and iPhones on a schedule and before each release,
  through one native test executable and one in-app scenario mode built from the `R2-15` runner.
- **Costs:** Test Lab's free plan ends on 2027-09-30; its successor, a preview,
  charges 0.20 US dollars a physical device-minute or 250 a device slot a month from April 2027
  ([price list][ddp-price])
  and names no game loops; five devices nightly cost about 90 US dollars a month there or 76.50 on AWS;
  farms list models, not GPUs; Xclipse is reached by hand.
- **Gains:** physical arm64 Android and iPhones without owning them, results with frame rates and memory,
  and no fork code on the owner's hardware.
- **Used by:** no studied emulator found (searched the notes for "farm", "Firebase", and "device lab").

### 3. A self-hosted device lab

- **What:** owned phones of each GPU vendor, an Arm board, and a Mali Linux handheld on a self-hosted runner,
  driven by dinghy or adb, or managed by STF.
- **Costs:** the devices, their upkeep, and the owner's network exposed if fork code reaches them;
  safe only on trusted triggers with no secrets and a reset between runs.
- **Gains:** fixed hardware for benchmarks (`R4-09`), GPU vendors no farm guarantees, and no farm churn.
- **Used by:** mGBA's Buildbot with console builders; Dolphin's FifoCI on project machines, one of them compromised.

### 4. Scheduled heavy jobs against per-change gates

- **What:** a short blocking gate on each pull request; fuzzing, sanitisers, full mutants, QEMU targets,
  simulator and farm runs, and cache warming on a nightly schedule off the hour; everything again before a release.
- **Costs:** a regression in a scheduled job is found the next day, not before merge;
  a schedule stops after 60 idle days and needs a watch.
- **Gains:** pull requests stay fast; macOS and farm minutes stay small; caches written only from `main` stay warm.
- **Used by:** wgpu's daily cache job and ClusterFuzzLite's batch fuzzing; `R4-10` recommends the same split.

### Recommendation

The evidence favours, for the owner to decide, option 2 run under option 4's split,
with option 3 kept to owned devices used by hand or on trusted triggers only.
The reasons: option 1 alone never tests a phone or its driver, option 3 on pull requests is what GitHub warns against,
and a farm behind a farm-neutral entry point costs nothing today and little after Test Lab closes.

| Job | Runner or device | When | Blocks a merge |
|---|---|---|---|
| Desktop build and `R4-10`'s blocking tests | `ubuntu-24.04`, `ubuntu-24.04-arm` | each change | yes |
| The same | `windows-2025`, `windows-11-arm` | each change | yes |
| The same; iOS, tvOS, and XCFramework builds | `macos-15` | each change | yes |
| Frame tests on Mesa or WARP | Linux and Windows runners | each change | yes |
| Android arm64 and x86_64 builds; `wasm32` build | `ubuntu-24.04` | each change | yes |
| Android Emulator x86_64 glue smoke test | `ubuntu-24.04` with KVM | each change | yes |
| Fuzzing, sanitisers, full mutants, cache warming | `ubuntu-24.04` | nightly | no |
| QEMU targets; iOS simulator | `ubuntu-24.04`; `macos-15` | nightly | no |
| Four Android phones and an iPhone | a farm | nightly and before release | no; failures block release |
| Signed and notarised artefacts with SBOMs | the same runners, `release` environment | version tag | not a merge job |
| Owned devices; TestFlight and Play closed test | owner's devices; testers | before release | blocks release |

The device route: one Adreno, one Mali, one PowerVR, and one Xclipse phone where a farm holds them, and an iPhone,
on Test Lab's Spark plan (five physical runs a day fits it, calculated) until 2027-09-30,
then the Developer Device Platform or AWS; Samsung Remote Test Lab for Xclipse by hand;
a few owned phones and a Mali handheld for benchmarks and release checks, never on pull requests.

The signing set-up: a `release` environment limited to version tags,
with the owner as required reviewer and no ban on self-review, holding the Play upload key,
a revocable App Store Connect team key for notarisation and TestFlight
(the notary service takes that key: [notary web interface][apl-notary-web]),
Developer ID signing material, and the Windows signing service's credential;
the Android app signing key never enters CI, since Google holds it,
with the offline backup [`R3-06`][r306-keys] recommends; release jobs restore no pull-request cache;
release files get attestations and SBOMs in immutable releases.

## Implications for Rustalgia

- **Workflows in `.github` (a change there is called out in its pull request):** jobs join the `gate` needs list,
  labels stay pinned, caches save only from `main`, nextest fails on flaky results, and Windows jobs retry the host,
  not the test ([caches and hosts](#caches-triggers-and-unreliable-hosts); [Recommendation](#recommendation)).
  The fork approval setting moves to all external contributors,
  and zizmor runs its online audits or the workflow lockfile is adopted
  ([Workflow security](#workflow-security)); this also feeds [`R4-13`][n413].
- **[`R4-12`][n412], release engineering:** the `release` environment, attestations, SBOMs, immutable releases,
  release jobs without pull-request caches, and reproducible Android builds with build-tools 34's apksigner
  ([Signing keys](#signing-keys-and-release-provenance)).
- **[`R5-05`][ph5], the headless runner:** built as a plain native test executable and as an in-app scenario mode,
  with known-failure lists per architecture, so the same tests run under QEMU, on Test Lab, on Device Run,
  or on an owned phone ([Device farms](#device-farms-and-their-churn); option 2).
- **[`R5-10`][ph5], a build of every target:** measures wall time per job and target, cache size against 10 GB,
  whether Metal reaches a GPU on `macos-15`, and whether arm64 Android images run accelerated on arm64 Linux runners
  ([What hosted runners can and cannot test](#what-hosted-runners-can-and-cannot-test)).
- **Apple targets:** built only on macOS runners, never with an SDK in a Linux container
  ([Apple SDK terms](#rust-targets-cross-compilation-and-the-apple-sdk-terms));
  this feeds `R4-12` and the macOS route of [`R3-12`][r312-impl].
- **[`R3-05`][r305-impl]'s device matrix** stands, with its farm route moved off Test Lab by 2027-09-30
  ([Device farms](#device-farms-and-their-churn)).

## Open questions

- Will the Developer Device Platform run game-loop tests?
  Neither its Device Run pages nor its product page describes a game-loop test
  (searched for "game"); Google's documentation before Test Lab closes, or a trial run in [`R5-10`][ph5], answers it.
- Can a native test executable on a farm phone reach the GPU driver outside an app?
  Only a run answers it; [`R5-05`][ph5] or [`R5-10`][ph5] can try it on Device Run.
- How long does each per-change job take, and does the cache stay warm under 10 GB?
  Only a run answers it; [`R5-10`][ph5] measures it.

## Sources

Every outside source was read on 2026-12-05; a commit, a page date, or a version in the entry fixes its version.
The approved notes were read on this branch at commit `fe34814`, and `R4-09` and `R4-10` on `main` at `8c95227`.

- Notes of this repository: [`R0-03`][r003-gpl], [`R0-06`][r006], [`R1-91`][r91-tests], [`R2-15`][r215-harn],
  [`R3-01`][r301-rust], [`R3-03`][r303-tf], [`R3-05`][r305-test], [`R3-06`][r306-keys], [`R3-07`][r307-impl],
  [`R3-08`][r308-arm], [`R3-11`][r311-send], [`R3-12`][r312-impl], and the studies of [mGBA][r32-ci], [Azahar][r36-rel],
  [Dolphin][r53-tests], [MesenCE][r61-tests], and [Delta][r65-qa]; this repository's [`ci.yml`][ci],
  [`links.yml`][links-wf], [`label.yml`][label-wf], [zizmor task][zz-task], and [`mise.lock`][mise-lock].
- GitHub (no version shown): [hosted runners][gh-run], [larger runners][gh-large], [runner pricing][gh-price],
  [Actions billing][gh-bill], [limits][gh-limits], [dependency caching][gh-cache], [workflow events][gh-events],
  [secure use][gh-secure], [pull_request_target][gh-prt], [fork approval][gh-fork], [Actions settings][gh-settings],
  [environments][gh-env], [workflow lockfiles][gh-lock], [artifact attestations][gh-att],
  [immutable releases][gh-immut]; the [runner-images README][runner-img] (default branch, unpinned).
- Google: [emulator acceleration][and-accel] (2026-11-13), [managed devices][and-gmd] (2026-01-16),
  [app signing][and-sign] (2026-03-06); Firebase [migration FAQ][fb-faq], [pricing][fb-price],
  [Android game loop][fb-loop], [iOS game loop][fb-ios], [results][fb-res], and [devices][fb-dev]
  (all 2026-12-03);
  Google Cloud [Device Run][ddp-run] and its [migration guide][ddp-mig] (2026-12-03),
  and the Developer Device Platform [price list][ddp-price] (no date shown).
- Apple (no date shown): [Metal in Simulator][apl-sim], [Xcode Cloud][xcc], [workflow reference][xcc-ref],
  [TestFlight][tf], [API keys][apl-keys], [notarisation workflow][apl-notary], [notary web interface][apl-notary-web],
  [beta distribution][apl-dist]; the [Xcode and Apple SDKs Agreement][apl-sdk] (EA2002, 2026-06-08).
- Other makers and services: [AWS pricing][aws-price], [AWS test types][aws-types], [Samsung Remote Test Lab][srtl],
  [Artifact Signing integrations][ms-sign] (2026-05-14), [GitLab runners][gl-run], [GitLab macOS][gl-mac],
  [compute minutes][gl-min], [Buildkite pricing][bk-price], [Cirrus Labs][cirrus] (2026-04-07),
  [BrowserStack open source][bs-os], [Sauce Labs pricing][sauce].
- Rust: [platform support][rustc-tiers] (1.100.1), [release notes][rust-rel], [Cargo configuration][cargo-cfg],
  [Cargo unstable features][cargo-unst], [nextest retries][nextest] (2026-08-17).
- Tools, default branch and unpinned until registered (Scope): [cross][cross], [cargo-zigbuild][zigbuild],
  [sccache][sccache], [rust-cache][rust-cache], [android-emulator-runner][emu-runner], [cargo-dinghy][dinghy],
  [DeviceFarmer STF][stf], [actionlint][actionlint]; [zizmor audits][zizmor], [ClusterFuzzLite][cfl], [SLSA v1.2][slsa],
  [F-Droid reproducible builds][fdroid].
- Workflow files, open tier unless stated, pinned: PPSSPP `build.yml` at [`1cd06ff`][pp-a] and [`35d5a3a`][pp-b],
  and [`GPUDriverTestScreen.cpp`][pp-gpu] at `1cd06ff`; Azahar [`build.yml`][az-build] at `e1dc327`;
  PCSX2 [`release_cut_new.yml`][p2-rel] at `ea17ec7`; RetroArch [Android][ra-and] and [iOS][ra-ios] at `321fc95`;
  FifoCI [`xorg.conf`][fifoci] at `1cf03c9`; wgpu [`ci.yml`][wgpu-ci] at `b5241ea` (tier "other").

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph4]: ../../../roadmap/research.md#phase-4-technology-stack
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ci]: ../../../../.github/workflows/ci.yml
[links-wf]: ../../../../.github/workflows/links.yml
[label-wf]: ../../../../.github/workflows/label.yml
[zz-task]: ../../../../.config/mise/tasks/security/zizmor
[mise-lock]: ../../../../.config/mise.lock
[r003-gpl]: ../policy/R0-03-licence-strategy.md#what-gpl-30-asks-of-a-release
[r006]: ../policy/R0-06-provenance-controls.md#provenance-records-beyond-the-tool
[r91-tests]: ../synthesis/R1-91-development-patterns.md#tests-rarely-gate-merges-and-oracles-are-often-other-emulators
[r215-harn]: ../techniques/R2-15-verifying-accuracy.md#harnesses-in-the-studied-projects-and-which-ones-gate-a-merge
[r215-impl]: ../techniques/R2-15-verifying-accuracy.md#implications-for-rustalgia
[r301-rust]: ../hosts/R3-01-ios-execution.md#rust-on-ios-targets-and-packaging
[r303-tf]: ../hosts/R3-03-ios-distribution.md#sideloading-testflight-and-enterprise-certificates
[r305-test]: ../hosts/R3-05-android-graphics.md#what-conformance-and-testing-tools-cover
[r305-drv]: ../hosts/R3-05-android-graphics.md#telling-drivers-apart
[r305-impl]: ../hosts/R3-05-android-graphics.md#implications-for-rustalgia
[r306-keys]: ../hosts/R3-06-android-distribution.md#signing-keys-and-the-gpl
[r306-impl]: ../hosts/R3-06-android-distribution.md#implications-for-rustalgia
[r307-impl]: ../hosts/R3-07-linux-platform.md#implications-for-rustalgia
[r308-arm]: ../hosts/R3-08-windows-platform.md#arm64-drivers-generated-code-test-hardware-and-audience
[r308-sign]: ../hosts/R3-08-windows-platform.md#artifact-signing-and-signpath
[r311-send]: ../hosts/R3-11-accessibility-localisation-privacy.md#what-the-studied-emulators-send
[r312-mac]: ../hosts/R3-12-other-hosts.md#macos-graphics-executable-memory-signing-and-stores
[r312-impl]: ../hosts/R3-12-other-hosts.md#implications-for-rustalgia
[r32-ci]: ../../emulators/nintendo/R1-32-mgba.md#tests-and-continuous-integration
[r36-rel]: ../../emulators/nintendo/R1-36-azahar.md#tests-and-releases
[r53-tests]: ../../emulators/nintendo/R1-53-dolphin.md#tests-and-published-results
[r61-tests]: ../../emulators/multi-system/R1-61-mesen.md#tests-and-published-results
[r65-qa]: ../../emulators/multi-system/R1-65-delta.md#tests-and-the-quality-process
[gh-run]: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
[gh-large]: https://docs.github.com/en/actions/reference/runners/larger-runners
[gh-price]: https://docs.github.com/en/billing/reference/actions-runner-pricing
[gh-bill]: https://docs.github.com/en/billing/concepts/product-billing/github-actions
[gh-limits]: https://docs.github.com/en/actions/reference/limits
[gh-cache]: https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching
[gh-events]: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
[gh-secure]: https://docs.github.com/en/actions/reference/security/secure-use
[gh-prt]: https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target
[gh-fork]: https://docs.github.com/en/actions/how-tos/manage-workflow-runs/approve-runs-from-forks
[gh-settings]: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
[gh-env]: https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
[gh-lock]: https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles
[gh-att]: https://docs.github.com/en/actions/concepts/security/artifact-attestations
[gh-immut]: https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/immutable-releases
[runner-img]: https://github.com/actions/runner-images
[and-accel]: https://developer.android.com/studio/run/emulator-acceleration
[and-gmd]: https://developer.android.com/studio/test/managed-devices
[and-sign]: https://developer.android.com/studio/publish/app-signing
[fb-faq]: https://firebase.google.com/docs/test-lab/migrate-faq
[fb-price]: https://firebase.google.com/docs/test-lab/usage-quotas-pricing
[fb-loop]: https://firebase.google.com/docs/test-lab/android/game-loop
[fb-ios]: https://firebase.google.com/docs/test-lab/ios/run-game-loop-test
[fb-res]: https://firebase.google.com/docs/test-lab/android/analyzing-results
[fb-dev]: https://firebase.google.com/docs/test-lab/android/available-testing-devices
[ddp-run]: https://docs.cloud.google.com/developer-device-platform/device-run
[ddp-mig]: https://docs.cloud.google.com/developer-device-platform/device-run/migrate
[ddp-price]: https://cloud.google.com/products/developer-device-platform#pricing
[apl-sim]: https://developer.apple.com/documentation/metal/developing-metal-apps-that-run-in-simulator
[xcc]: https://developer.apple.com/xcode-cloud/
[xcc-ref]: https://developer.apple.com/documentation/xcode/xcode-cloud-workflow-reference
[tf]: https://developer.apple.com/testflight/
[apl-keys]: https://developer.apple.com/documentation/appstoreconnectapi/creating-api-keys-for-app-store-connect-api
[apl-notary]: https://developer.apple.com/documentation/security/customizing-the-notarization-workflow
[apl-notary-web]: https://developer.apple.com/documentation/notaryapi/submitting-software-for-notarization-over-the-web
[apl-dist]: https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases
[apl-sdk]: https://www.apple.com/legal/sla/docs/xcode.pdf
[aws-price]: https://aws.amazon.com/device-farm/pricing/
[aws-types]: https://docs.aws.amazon.com/devicefarm/latest/developerguide/test-types.html
[srtl]: https://developer.samsung.com/remote-test-lab
[ms-sign]: https://learn.microsoft.com/en-us/azure/artifact-signing/how-to-signing-integrations
[gl-run]: https://docs.gitlab.com/ci/runners/hosted_runners/
[gl-mac]: https://docs.gitlab.com/ci/runners/hosted_runners/macos/
[gl-min]: https://docs.gitlab.com/ci/pipelines/compute_minutes/
[bk-price]: https://buildkite.com/pricing/
[cirrus]: https://cirruslabs.org/
[bs-os]: https://www.browserstack.com/open-source
[sauce]: https://saucelabs.com/pricing
[rustc-tiers]: https://doc.rust-lang.org/rustc/platform-support.html
[rust-rel]: https://doc.rust-lang.org/stable/releases.html
[cargo-cfg]: https://doc.rust-lang.org/cargo/reference/config.html
[cargo-unst]: https://doc.rust-lang.org/cargo/reference/unstable.html
[nextest]: https://nexte.st/docs/features/retries/
[cross]: https://github.com/cross-rs/cross
[zigbuild]: https://github.com/rust-cross/cargo-zigbuild
[sccache]: https://github.com/mozilla/sccache
[rust-cache]: https://github.com/Swatinem/rust-cache
[emu-runner]: https://github.com/ReactiveCircus/android-emulator-runner
[dinghy]: https://github.com/sonos/dinghy
[stf]: https://github.com/DeviceFarmer/stf
[actionlint]: https://github.com/rhysd/actionlint
[zizmor]: https://docs.zizmor.sh/audits/
[cfl]: https://google.github.io/clusterfuzzlite/running-clusterfuzzlite/github-actions/
[slsa]: https://slsa.dev/spec/v1.2/build-track-basics
[fdroid]: https://f-droid.org/docs/Reproducible_Builds/
[pp-a]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/.github/workflows/build.yml
[pp-b]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/.github/workflows/build.yml
[pp-gpu]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/UI/GPUDriverTestScreen.cpp
[az-build]: https://github.com/azahar-emu/azahar/blob/e1dc327f9cac186b2cf37d6fc9ef59db98613998/.github/workflows/build.yml
[p2-rel]: https://github.com/pcsx2/pcsx2/blob/ea17ec7c262e9102a789b80d27d17973596ff46d/.github/workflows/release_cut_new.yml
[ra-and]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/.github/workflows/Android.yml
[ra-ios]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/.github/workflows/iOS.yml
[fifoci]: https://github.com/dolphin-emu/fifoci/blob/1cf03c9059aa5f1bb5c3c2d9aa7dcb2d44b3ce02/fifoci/runner/linux/xorg.conf
[wgpu-ci]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/.github/workflows/ci.yml
[r410-gate]: R4-10-testing.md#what-gates-a-merge
[r409-rec]: R4-09-performance.md#recommendation
[n412]: R4-12-workspace-and-releases.md
[n413]: R4-13-supply-chain-msrv-unsafe.md
