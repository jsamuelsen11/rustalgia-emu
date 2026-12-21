---
title: "Android: Play policy, developer verification, and other distribution routes"
roadmap_item: R3-06
status: approved
date: 2026-12-04
---

# Android: Play policy, developer verification, and other distribution routes

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Google Play: what the policies bar](#google-play-what-the-policies-bar)
  - [Google Play: how emulators meet the code rule](#google-play-how-emulators-meet-the-code-rule)
  - [Google Play: platform, data, payment, and account rules](#google-play-platform-data-payment-and-account-rules)
  - [Google Play: listings and removals](#google-play-listings-and-removals)
  - [Developer verification](#developer-verification)
  - [F-Droid, IzzyOnDroid, and Obtainium](#f-droid-izzyondroid-and-obtainium)
  - [Other stores, devices, and the EU](#other-stores-devices-and-the-eu)
  - [Signing keys and the GPL](#signing-keys-and-the-gpl)
  - [Paid builds and copies](#paid-builds-and-copies)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Google Play](#1-google-play)
  - [2. F-Droid](#2-f-droid)
  - [3. Direct downloads with developer verification](#3-direct-downloads-with-developer-verification)
  - [4. Several routes at once with one signing key](#4-several-routes-at-once-with-one-signing-key)
  - [5. Handset makers' stores](#5-handset-makers-stores)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia can reach Android users, and what each route demands and risks: Google Play, F-Droid,
direct downloads, other stores, and several of them at once.
It is not legal advice.

The evidence favours several routes from one signing key that the project generates and keeps:
signed APKs on tagged releases and a reproducible, developer-signed F-Droid build first,
then Google Play with the same key supplied to Play App Signing; the owner decides.
Every package name is registered under Android developer verification before the first public APK.
Enforcement starts in January 2027 with seven stores, reaches other stores by March 2027,
and is to cover every installation source during 2027; then an unregistered app installs on certified devices,
outside a managed enterprise store, only through ADB or a one-time "advanced flow" with a 24-hour wait
([distributor resources][dv-dist]; [verification FAQ][dv-faq]).

Play bars native code downloaded from outside Play, so every core ships inside the app,
as the core boundary already implies ([Device and Network Abuse][play-dna]; [`R2-10`][r210-rec]).
A lost signing key cannot be recovered for verification,
and a store that re-signs splits users into groups that cannot update each other,
so key custody and reproducible builds start with the first build
([verification FAQ][dv-faq]; [How app updates work][and-updates]).
No Play policy read names emulators; the removals recorded were voluntary or court-ordered withdrawals, unexplained,
a trade mark complaint, or short suspensions reversed, so listing hygiene matters more than the technique (inference).

## Scope

- Question: how can Rustalgia reach Android users, and what does each route demand and risk?
- Covered: Google Play's policies and agreement as they bear on an emulator; Play's platform, account,
  and signing rules; developer verification; F-Droid, IzzyOnDroid, Obtainium, and direct downloads;
  Samsung's store and Google's Registered App Stores; handheld makers;
  the EU Digital Markets Act as it bears on installing apps; the GPL's duties on each route.
  Left to other items: native code, storage, audio, and thermals ([`R3-04`][r304]); graphics drivers ([`R3-05`][r305]);
  the iOS stores ([`R3-03`][r303]); privacy and localisation ([`R3-11`][ph3]); Rust with Kotlin ([`R4-03`][n403]);
  dependency licences ([`R4-04`][n404]); device testing and CI ([`R4-11`][n411]); release engineering ([`R4-12`][n412]);
  every build and measurement (phase 5, [roadmap][ph5]).
- Versions and date: every source was read on 2026-12-04.
  Play's policies as served under the [Policy Center][play-center]'s banner of 29 October 2026 and
  that day's announcement; the Developer Distribution Agreement (DDA) effective 15 September 2025;
  the Android Developer Console (ADC) terms effective 11 November 2025; Android 16
  (API 36) as the target Play requires, Android 17 (API 37) and Android 17 QPR2 where pages name them.
  Help-centre pages show no date and are cited as served that day;
  developer.android.com pages are cited with their "Last updated" date, and blog posts with their own date.
- Sources: the approved notes by link, not repetition: [`R0-03`][r003-android], [`R0-02`][r002-stores],
  [`R1-92`][r192-host], [`R2-10`][r210-rec], [`R2-11`][r211-files], [`R3-04`][r304], [`R3-09`][r309-req],
  [`R1-63`][r063-prac], and the family surveys cited at each point; each gives its own sources, tiers, and closed parts.
  Outside sources, by tier under [ADR 0006][adr6] and the [register][reg]: maker material from Google
  (Play Console Help, Google Play Help, the DDA, developer.android.com, the Android Developers Blog,
  and Google's company blog, where one post read held nothing on verification), Samsung, Amazon, and the European Union;
  F-Droid's policies, package pages, and posts; Play listings, read as prose, including DuckStation's,
  whose repository is closed ([`R1-40`][r040]); open-tier prose of RetroArch's and PPSSPP's sites;
  open-tier build files of Lemuroid, Dolphin, and PPSSPP, pinned and described at the level of parts; and,
  as prose only, the pages of sources the pull request proposes for the register: Play's Policy Center,
  Samsung's and Amazon's developer documentation, IzzyOnDroid, Obtainium's README
  (unpinned, because the guard refused the commit look-up and the repository is not yet registered),
  AYN, Anbernic, and the Commission's press corner.
  No reader session was used: the sources are policy pages, listings, and open-tier build files.
- How claims were checked: four evidence gatherers read the sources; this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims; a fix pass corrected the note.
  A claim that restates a note carries that note's markers.
  Nothing was built or run.
- Not examined: the closed repository `stenzek/duckstation`; the paths the register closes in Dolphin and PPSSPP,
  among them `Source/Core/Core/IOS`, `Source/Core/Core/HLE`, and `Core/HLE`;
  the signing key files `Swordfish90/Lemuroid/debug.keystore` and `hrydgard/ppsspp/android/debug.keystore`,
  seen only as names; Lemuroid's release keystore, named in a build file and absent from the repository;
  dumping guides such as `ppsspp.org/docs/getting-started/dumping-game`; AYN's firmware section; and every download.
  Play's 64-bit page, `developer.android.com/google/play/requirements/64-bit`,
  is closed in the register because it lists system-image downloads; a gatherer read its upper part before the closure,
  the copy was deleted, and the note rests the rule on [`R3-04`][r304-native] (research log).
  Skipped under the hazard rule inside open files: in Lemuroid's `lemuroid-app/build.gradle.kts`,
  PPSSPP's `android/build.gradle.kts`, and Dolphin's `Source/Android/app/build.gradle.kts`, at the pinned commits,
  the lines naming passwords and key aliases were filtered out before reading, as signing credentials;
  no system software or key bytes were met in the parts read.
  A fetched copy of PPSSPP's FAQ reached a passage on obtaining firmware and was deleted unread past that line.
  Refused or empty: androidauthority.com and techcrunch.com answered 403, as did goretroid.com;
  Amazon's notice addresses returned 404; Huawei's review guidelines returned a script shell with no text;
  IzzyOnDroid's feed held no posts (all research log).

## Findings

### What the approved notes already settle

[`R0-03`][r003-android] records DDA section 5.3, Play's Terms of Service, F-Droid's inclusion policy,
and the 2026 start of developer verification; it also [tables what GPL emulators do on the stores][r003-table];
its [User Product reading][r003-up] infers that a download to a phone the user owns owes no Installation Information.
[ADR 0003][adr3] grants an open section 7 permission for stores, written in [`LICENSE-EXCEPTIONS`][lic-ex],
with a 7(e) term that grants no trade mark rights in the name "Rustalgia".
[`R0-02`][r002-stores] quotes Play's rule on confusing marks and recommends no store release until this note
and [`R3-03`][ph3] report, no dumping guides or links, and no money tied to the emulator at first
([`R0-02`, "Recommendation"][r002-rec]).
[`R2-11`][r211-files] records that Play's All files access policy excludes manual file selection,
and Azahar's build outside Play for that reason; [`R1-92`][r192-host] lists what store builds lose.
[`R3-09`][r309-req] records the Play target of API 36 from 31 August 2026. [`R2-10`][r210-rec] recommends a contract in
which cores and frontends compile together in one workspace.
[`R3-04`][r304-native] records Play's 64-bit rule, the 16 KiB page rule, and the native-code build,
and [reads Play's code rule against a recompiler][r304-code].

### Google Play: what the policies bar

No Play policy page read names emulators: the gatherer searched every policy page, the October 2026 announcement,
the [Policy Center][play-center] page, and the DDA for "emulat", with no hit (research log).
The rules reach emulators through conduct.

- **Intellectual property.**
  Play bars infringing apps and apps that "encourage or induce infringement of intellectual property rights";
  its examples of copyright violations include video-game cover art and marketing images
  ([Intellectual Property][play-ip]).
  A listing with box art or title screens, or a link to game or BIOS sources, meets these examples (inference).
  DDA section 11.2 bars submitting third-party material without the owner's permission ([DDA][dda]):
  bundled firmware or games would breach it, original code under the GPL would not (inference).
- **Impersonation.**
  Play bars icons and titles so close to existing products that users may be misled ([Impersonation][play-imp]);
  a console's logo in an icon is the risk, and the large emulators name the console in plain words
  (inference from their listings, below).
- **Executable code.**
  The rule that matters most, from [Device and Network Abuse][play-dna]:
  "An app distributed via Google Play may not modify, replace,
  or update itself using any method other than Google Play's update mechanism.
  Likewise, an app may not download executable code (such as dex, JAR, .so files) from a source other than Google Play."
  It does not apply to "code that runs in a virtual machine or an interpreter
  where either provides indirect access to Android APIs (such as JavaScript in a webview or browser)" (same page).
  A game run by an emulator is guest code with no direct access to Android APIs, which matches the exception's wording;
  a downloadable core as a native library does not (inference).
  The page names downloaded files; it does not mention JIT (searched for "JIT" and its spelled-out form: no hit).
  The same page bars apps that give instructions to "circumvent security protections",
  which a dumping helper inside the app would meet (inference).
- **Other stores inside the app.**
  DDA section 4.5 bars a product with "a purpose that facilitates the distribution of software applications and games
  for use on Android devices outside of Google Play" ([DDA][dda]).
  A console's games are not Android apps, so loading the user's own images is outside it;
  a built-in catalogue of downloadable games would come closer (inference).
- **Discretion.**
  DDA section 8.3 lets Google remove a product that may have "an adverse economic,
  reputational or security-related impact" on Google ([DDA][dda]), a ground wider than any written rule (inference);
  after a removal for a legal takedown, users lose the ability to reinstall (section 3.9, observed).

### Google Play: how emulators meet the code rule

- RetroArch's Play build "differs from the one available on our website ... in that there is no Core Downloader",
  and supports at most 50 cores; RetroArch Plus, for Android 8.0 or later, supports 127
  ([RetroArch on Play][gp-ra]; [RetroArch Plus][gp-raplus]; both updated 30 October 2026).
  The same description still lists downloading cores online among its features (observed).
- Lemuroid's build pairs a free or Play variant with a bundle flavour, which puts the cores in the APK,
  or a dynamic flavour, which fetches them on demand from Google Play or GitHub;
  its Play dynamic build delivers twenty libretro cores as Play feature modules
  ([`settings.gradle.kts`][lem-settings] lines 24 to 51; [`lemuroid-app/build.gradle.kts`][lem-app] lines 16 to 67;
  observed, described at the level of parts).
  The Play variant also adds Google's Feature Delivery, review, Play services, and Drive libraries
  ([`lemuroid-app-ext-play/build.gradle.kts`][lem-ext] lines 19 to 27; observed).
- Google's Feature Delivery guide warns that installing "50 or more feature modules on a single device,
  using conditional or on-demand delivery, might lead to performance issues"; install-time modules count as one
  ([Feature Delivery][and-pfd], last updated 2026-12-03).
  RetroArch's cap matches the figure, but its listing gives no reason
  (inference; the guide was searched for "50", "limit", "maximum", and "Android 8").
- Dolphin, PPSSPP, and DuckStation ship one core inside the app, with nothing to download
  (inference from their listings and [`R2-10`][r210-rec]).
- The R1-63 disagreement is settled: [`R1-63`][r063-prac] set RetroArch's security policy,
  which calls the Play build "years behind", against a Play update of 2026-10-30,
  and the listing shows version 1.22.2 updated 30 October 2026 ([RetroArch on Play][gp-ra]; observed).
  RetroArch's [platforms page][ra-site] is stale in the same way:
  it labels its Play builds "(Outdated)" and says the Play version "has not been updated in over a year".

### Google Play: platform, data, payment, and account rules

| Rule | What it asks | Source |
|---|---|---|
| Target API | New apps and updates target API 36 from 31 August 2026; TV needs API 34 | [Target API][play-target] |
| 64-bit | Each 32-bit ABI shipped needs its 64-bit pair | [`R3-04`, "Native code"][r304-native] |
| 16 KB pages | Updates without 16 KiB page support blocked from 1 February 2027 | [Page sizes][and-16kb], 2026-11-30 |
| All files access | Not for manual file selection | [All files access][play-afa] |
| Local network | Declaration for apps targeting API 37 | [October 2026 announcement][play-oct] |
| Data safety | Form and privacy policy link, even with no data collected | [Data safety][play-ds] |
| Testing | New personal accounts: 12 testers opted in for 14 days | [App testing][play-test] |
| Trader status | Declared by every account by 1 February 2027 | [Trader status][play-trader] |

- **Cadence.**
  The target steps one API level a year,
  so a Play app has to be updated about yearly to stay accepted and visible to new users
  (inference from the dated table on [Target API][play-target]).
- **Memory pages.**
  The page-size rule asks for every native library to be rebuilt with 16 KiB alignment and code
  that assumes a page size to be fixed ([Page sizes][and-16kb]).
  For an emulator, that reaches any fast-memory mapping or JIT buffer that assumes 4 KiB host pages
  (inference; [`R2-02`][r202-page] and [`R3-04`][r304-native] cover host page size).
- **Local network.**
  The announcement restricts the Local Network permission to core functionality "when device pickers are insufficient"
  ([October 2026 announcement][play-oct]); LAN netplay ([`R2-09`][r209]) would need the declaration (inference).
- **Data.**
  Data processed only on the device need not be disclosed
  ([Data safety][play-ds]);
  crash reports, achievements, cloud saves, and netplay lobbies that send data off the device do (inference).
  Dolphin's listing declares app activity and performance data; RetroArch, PPSSPP, Lemuroid,
  and DuckStation declare none (listings, observed).
- **Payments.**
  Paid downloads and unlocked features use Play's billing ([Payments][play-pay]).
  A tip needs no Play billing only where "100% of the tip or contribution from a user goes to the creator
  and the payment does not grant access to any digital content or services"
  ([Payments FAQ][play-payfaq]);
  a platform that keeps a fee, or a supporter badge or early build, falls back under billing (inference).
  Under DDA section 3.7 a product first offered free stays free of charge ([DDA][dda]; observed).
- **Accounts.**
  Play charges a one-time US$25 fee ([Get started][play-start]).
  A personal account shows its legal name and email, and its full address if it earns money on Play;
  an organisation needs a D-U-N-S number and shows its address and phone
  ([Required information][play-info]; [account types][play-type]).
  A personal trader must show a phone number and address,
  and from 1 March 2027 a trader's details show to users everywhere ([Trader status][play-trader]).
  The tester rule means a new personal account waits at least 14 days,
  plus a review that usually takes seven days or less, before its first production release
  ([App testing][play-test]; calculated, about three weeks).

### Google Play: listings and removals

| App | Updated | Downloads | Statement on games or firmware |
|---|---|---|---|
| [PPSSPP][gp-pp] | 16 May 2026 | 100M+ | "No games are included with this download." |
| [Dolphin][gp-dol] | 8 November 2026 | 10M+ | "THIS APP DOES NOT COME WITH GAMES." |
| [RetroArch][gp-ra] | 30 October 2026 | 5M+ | "No ads period" among its features |
| [Lemuroid][gp-lem] | 19 April 2026 | 5M+ | "This application does not contain any games." |
| DuckStation | 24 October 2026 | 1M+ | BIOS and games not provided |

None shows the "Contains ads" or "In-app purchases" label under its title (observed);
Lemuroid's served page lists "In-App Purchases" among its content-rating interactive elements (observed).
DuckStation's listing (`play.google.com/store/apps/details?id=com.github.stenzek.duckstation`) is not linked
because it names console-dumping tools; its row, its Data safety entry, and its labels rest on a gatherer's read,
and the verifiers did not open it (research log).
Dolphin's adds "GameCube and Wii are trademarks of Nintendo.
Dolphin isn't associated with Nintendo in any way." and names its licence with a link to its repository
([Dolphin on Play][gp-dol]).
The pattern is a plain console name, a disclaimer of bundled games, little data, and no ads (inference).

The surveys record nine Play events for emulators: ePSXe removed
and restored within a week in 2016 ([`R1-18`][r018-legal]);
DamonPS2 withdrawn by its developer after PCSX2 filed a DMCA notice in 2018, before the notice took effect,
and back since ([`R1-19`, "Legal exposure"][r019-legal]);
PPSSPP suspended "for unclear reasons" for five days in February 2018 and reinstated on appeal ([`R1-20`][r020-legal]);
John NES and SNES gone after a trade mark complaint ([`R1-15`][r015-legal]);
yuzu and Citra withdrawn after the 2024 consent judgment
([`R1-14`][r014-stores]; [`R1-13`][r013-front]);
AetherSX2 gone in March 2024 with no cause found ([`R1-19`][r019-android]);
Pizza Boy and DraStic leaving by their own choice or unexplained, Pizza Boy since back
([`R1-11`][r011-legal]; [`R1-12`][r012-ports], secondary);
and Eden on Play for a few weeks in 2025 ([`R1-14`][r014-stores]).
No record was found of Google removing an emulator because it emulates a console
(searched [`R0-02`][r002-enf] and the family surveys for "Google Play" and "Play Store").
Copycats under others' names, such as an "AetherSX2 Emulator" and a "Ryujinx Emulator",
are recorded in [`R1-19`][r019-android] and [`R1-14`][r014-stores].

### Developer verification

Google says verification "links real-world entities
(individuals and organizations)
with their Android applications", and
that Android requires apps on certified devices to be registered by verified developers
([verification guide][dv-guide], last updated 2026-11-30).
It applies whatever the download source
([verification guide][dv-guide]),
on certified devices running Android 8 or later, with the updates "delivered through Google Play services"
([verification FAQ][dv-faq], entry of 2026-11-10).
Google says it checks identity, not app content ([Google blog, 25 August 2025][blog-2508]; [FAQ][dv-faq]).

- **Steps.**
  An ADC account for apps outside Play, or Play Console, whose apps are registered automatically;
  identity as an individual or organisation; then each package name, proved by an APK signed with the key
  ([verification guide][dv-guide]).
- **Accounts.**
  Full distribution costs US$25 and needs, for an individual, a government photo ID, proof of address,
  and verified email and phone; an organisation adds a D-U-N-S number, a verified website, and official papers
  ([full distribution][dv-full], 2026-08-18; [FAQ][dv-faq], entry of 25 March 2026).
  Limited distribution is free, needs no government ID, and reaches up to 50 devices whose users accept an invitation
  ([limited distribution][dv-limited], 2026-12-01).
  Google's posts of [30 March][blog-2603b] and [18 June 2026][blog-2606] gave 20 devices; the current guide gives 50
  (compared by date).
- **Keys.**
  Several keys may be registered for one package;
  "If you lose your signing key you won't be able to register your packages.";
  a name already in use goes to review and "may also be used by other developers"
  ([FAQ][dv-faq], entries of 19 and 23 March 2026).
- **Terms.**
  The ADC terms let Google end access for distributing "malware or other harmful applications"
  (section 6.5)
  and change the terms by notice (6.3, 6.4); the gatherer found no definition of malware in the page
  ([ADC terms][adc-terms], page updated 2026-03-27).

| Date | Event | Source |
|---|---|---|
| 25 August 2025 | Announced for all apps on certified devices | [Google blog][blog-2508] |
| August 2026 | Limited accounts and the ADC API launch globally, with the advanced flow | [Google blog][blog-2606] |
| 30 September 2026 | Enforced for seven stores in Brazil, Indonesia, Singapore, Thailand | [guide][dv-guide] |
| January 2027 | Global rollout begins with the same seven stores | [distributor resources][dv-dist], 2026-11-19 |
| 1 March 2027 | "Target readiness"; protections in effect for other stores | [distributor resources][dv-dist] |
| During 2027 | Expansion to all installation sources, with no date given | [distributor resources][dv-dist] |

The seven stores are Google Play, HONOR App Market, OPPO App Market, Samsung Galaxy Store, Palm Store, V-Appstore,
and GetApps ([verification guide][dv-guide]).
The scope narrowed after the announcement: the 2025 post said every app installed in those regions had to be registered,
while enforcement began only for the listed stores, and direct installs are not checked in the first phase
(compared across the dated pages; [Google blog, 30 March 2026][blog-2603b], note of 29 September 2026; [FAQ][dv-faq]).
No press source confirmed the 2027 dates
(research log: one press host refused the request); they rest on Google's pages.

Routes for an unregistered app ([FAQ][dv-faq], entries of 2025-09-03 to 2026-09-30;
[Google blog, 19 March 2026][blog-2603a]):

- **ADB.**
  Installs by ADB need no verification and no waiting period.
- **Advanced flow.**
  The user enables developer mode, confirms that nobody is coaching them, restarts, waits a one-time 24 hours,
  confirms with biometrics or a PIN, and allows unverified installs for 7 days or indefinitely;
  each install still warns.
  Updates to an unregistered app fail once the flow is turned off.
- **Enterprise.**
  Apps from an organisation's store on managed devices are exempt.
  Checks also do not run on certified devices in comprehensively sanctioned countries.

Play Protect is a separate layer: it scans apps from any source, may ask to upload unknown apps,
and "may prevent an application from being installed that is unverified
and uses sensitive device permissions" targeted by fraud ([Play Protect][play-protect]).
Whether it flags emulators was not found: only the help page was read.

### F-Droid, IzzyOnDroid, and Obtainium

F-Droid takes only free software and builds it from source;
it names Rust from rustup among prebuilt toolchains that "can be acceptable", and it forbids Play services, Firebase,
and proprietary tracking ([Inclusion Policy][fd-incl]).
An app may download executable add-ons only with opt-in consent that tells users plainly
that they are choosing to bypass F-Droid's checks (same page).
Forks need a fresh application ID, name, and icon (same page).
Anti-Features are labels, not bars; apps marked Tracking are hidden by default ([Anti-Features][fd-af]).

| App | Licence shown | Suggested version | Anti-Features | Signed by |
|---|---|---|---|---|
| [Lemuroid][fd-lem] | GPL-3.0-or-later | 1.17.0, 2026-04-29 | Non-Free Addons; Non-Free Network Services | F-Droid |
| [Dolphin][fd-dol] | GPL-2.0-or-later | 2603a, 2026-03-24 | none | F-Droid |
| [PPSSPP][fd-pp] | GPL-2.0-or-later | 1.19.3, 2025-07-24 | none | F-Droid |
| [RetroArch][fd-ra] | GPL-3.0-only | 1.22.2, 2025-11-22 | Non-Free Network Services | F-Droid |

- **Lag.**
  PPSSPP's own page lists releases up to 1.20.4 while F-Droid suggests 1.19.3
  ([PPSSPP download][pp-dl]; compared by the gatherer); Dolphin's lag is in [`R1-17`][r017].
- **Signing.**
  Each page says the build "is built and signed by F-Droid" (observed),
  so none of the four can update a Play or website copy in place, or the reverse
  (inference from [How app updates work][and-updates]).
  Obtainium's F-Droid entry is signed by its developer through reproducible builds ([Obtainium on F-Droid][fd-obt]).
- **Reproducible builds.**
  F-Droid can publish the developer-signed APK, alone or beside its own,
  once its rebuild matches the developer's byte for byte apart from the signature;
  "Anything built using the NDK will be much more sensitive"
  ([Reproducible Builds][fd-rb]), and the page asks Rust builds for a pinned toolchain and trimmed paths (observed).
  It also warns about apksigner from build-tools 35 and later ([`R4-11`][r411-sign]).
- **Verification.**
  F-Droid says it cannot make developers register nor take over application identifiers,
  and that the decree would end it "as we know them today" ([F-Droid, 29 September 2025][fd-decree]).
  In February 2026 it wrote: "We unequivocally advise against signing up for this program, now or ever."
  ([F-Droid, 24 February 2026][fd-letter]).
  It later criticised the undefined "malware" ground of the ADC terms
  ([F-Droid, 1 July 2026][fd-malware]),
  announced a path to ship developer-signed reproducible packages beside its own
  ([F-Droid, 18 September 2026][fd-twif]; observed),
  and on 3 December 2026 called it too early for a conclusion ([F-Droid, 3 December 2026][fd-uganda]).
  No F-Droid post read says it will register keys (searched its feed from July to December 2026).
- **Google's guide for such repositories.**
  Registration is optional, with users of unregistered apps taking the advanced flow; where a repository re-signs,
  the developer registers its key too,
  and for an app past 50 installs proves ownership by shipping a console-issued file in the app's assets
  ([open-source registration][dv-oss], 2026-10-23).
- **IzzyOnDroid** ships developers' own signed APKs and refuses an update signed with another key
  ([IzzyOnDroid info][izzy-info]);
  its policy says "Games are unlikely to be accepted", usually reserves up to 30 megabytes per app,
  and says "Vibe-coded apps will be rejected" ([inclusion policy][izzy-pol]).
  An emulator is a gaming app, the four F-Droid emulator APKs run 11 to 39 MiB (observed),
  and the policy wants code free of model output while Rustalgia's is written with agents ([`R0-03`][r003-agents]),
  so IzzyOnDroid is not a realistic route (inference).
- **Obtainium** installs and updates apps from release pages on GitHub and other forges, F-Droid repositories,
  and direct links ([Obtainium README][obt-readme]); the README names no exemption from verification,
  so as an ordinary installer it gets none, and an unregistered app needs the advanced flow from 2027 (inference).
  Eden documents it for its builds ([`R1-14`][r014-stores]).

### Other stores, devices, and the EU

- **Samsung Galaxy Store.**
  Apps must not update themselves (1.1.8) or offer app downloads
  (1.2.8, 3.2.2),
  and metadata must not promote other stores (1.3.7); apps with free software must follow its licence (3.2.5);
  rules 3.2.6 and 3.2.7 ask for the owner's permission for protected material,
  or for a method to download material the publisher does not own; Samsung may remove any app at its "sole discretion"
  ([Samsung guide][samsung]).
  No rule names emulators (searched for "emulat"); 3.2.7 is wide enough to reach game loading (inference).
  RetroArch links a Galaxy Store listing ([platforms page][ra-site]; observed).
- **Amazon and Huawei.**
  Amazon's submission overview now describes publishing for Fire devices
  ([Amazon submission][amazon]; observed); Huawei's guidelines could not be read (research log).
  RetroArch links listings on both ([platforms page][ra-site]).
- **Registered App Stores.**
  From 1 December 2026, on Android 17 QPR2, a registered store gets one-tap installs and background updates
  ([Registered App Stores][ras], 2026-10-27),
  in listed regions that include every EU member, the UK, India, Japan, and Brazil, but not the United States
  ([Registered App Stores FAQ][ras-faq], 2026-12-01).
  It must be a verified organisation paying a fixed annual fee ([overview][ras]),
  share its store and catalogue APKs with Google for security scanning, and run a channel for IP disputes
  ([requirements][ras-req], 2026-11-13); that channel is a takedown path for an emulator, as on Play (inference).
- **Handhelds.**
  The AYN Thor runs Android 13 with "no games preinstalled" ([AYN Thor][ayn]); Anbernic's RG477V runs Android 14
  ([Anbernic RG477V][anbernic]).
  Neither page says whether Google Play is installed
  (searched "Google" and "Play");
  these rest on a gatherer's copies, since the verifiers' fetches met a bot check
  (research log),
  and no maker's own store for third-party apps was found; verification binds only certified devices
  ([verification guide][dv-guide]).
- **The Digital Markets Act.**
  Article 6(4) obliges a gatekeeper to allow third-party apps and stores,
  with integrity measures that are "strictly necessary and proportionate" ([Regulation (EU) 2022/1925][dma]).
  The Commission's preliminary findings of 19 March 2025 say Google Play prevents developers from steering users to
  other channels ([IP/25/811][ip-25-811]); they are not a decision.
  No ruling on whether verification is such an integrity measure was found
  (searched the press corner for "Android developer verification", with no result, and for "sideloading",
  "Alphabet Android", and "Digital Markets Act Alphabet"; the newest hit, [IP/26/887][ip-26-887] of 27 April 2026,
  concerns AI services' access to Android), so EU users may or may not keep a freer install path
  (a legal risk, recorded as a finding).

### Signing keys and the GPL

- **Play App Signing** is required for new apps;
  Google holds the app signing key and the developer an upload key that Google can reset
  ([Sign your app][and-sign], 2026-03-06; [Play App Signing][play-pas]).
  A developer may supply its own key,
  of which the page says "This key cannot be reset if you manage it yourself and lose it";
  new apps default to hybrid signing with a classical and an ML-DSA-65 key unless the developer changes it
  before a release reaches open testing or production ([Play App Signing][play-pas]).
  Play requires a key valid until after 22 October 2033 and recommends 25 years or more ([Sign your app][and-sign]).
- **One key everywhere.**
  Android accepts an update only with the same application ID, the same certificate or a proof of rotation,
  and an equal or higher version code; otherwise the user must uninstall, "which erases all app data"
  ([How app updates work][and-updates], 2026-11-16).
  Google offers two ways to share a key with other routes: supply your own,
  or download a universal APK signed with Google's ([Play App Signing][play-pas]).
- **Automatic protection** is opt-in; it has Google "create modified APKs and sign them on your behalf",
  and "If the checks fail, the user will be prompted to get your app on Google Play or the app will not run"
  ([automatic protection][play-auto]).
  Turned on for a GPL app it would add code with no Corresponding Source and stop modified copies running,
  a further restriction under section 10 (inference).
- **Code transparency** is the counter-measure:
  a signed file listing hashes of DEX and native code under a key only the developer holds,
  so anyone can check that Play delivered what the developer built; Android does not check it at install,
  and it fails with automatic protection ([Code transparency][and-ct], 2026-11-16).
- **No key owed.**
  Installation Information is owed only with a User Product
  ([`LICENSE`][license], section 6),
  and the FSF's FAQ ties releasing keys to hardware that checks a signature before the software will run
  ([GPL FAQ][gpl-faq], `#GiveUpKeys`; paraphrased).
  Android refuses only an in-place update with a different certificate,
  so a modified build installs beside or instead of the Play copy, and no key is owed
  (inference, agreeing with [`R0-03`][r003-up]).
  From 2027 that build needs ADB, the advanced flow, or the builder's own limited account
  (inference from [developer verification](#developer-verification)); the friction is Google's, not the conveyor's.
- **Source offer.**
  GPL-3.0 section 6(d) allows the source on another server with "clear directions next to the object code saying
  where to find the Corresponding Source" ([`LICENSE`][license], lines 275 to 286).
  Dolphin's listing names its licence and links its repository
  ([Dolphin on Play][gp-dol]),
  and its About screen shows branch and revision ([`strings.xml`][dol-strings] lines 917 to 932; observed).
  The PPSSPP, [PPSSPP Gold][gp-ppgold], RetroArch, and Lemuroid listings show no licence or source link
  (searched the served pages; their in-app screens were not checked).
- **Closed libraries.**
  Lemuroid's Play variant links Google's closed libraries into a GPL-3.0 app with third-party GPL cores
  ([`lemuroid-app-ext-play/build.gradle.kts`][lem-ext]); those libraries are not System Libraries, and the cores'
  holders gave no permission for them (inference).
  Dolphin's Android build links only open libraries: AndroidX, Material, Compose, Accompanist, Coil, kotlinx,
  and a file picker, beside Java desugaring, in one build for every route
  ([Dolphin `build.gradle.kts`][dol-build] lines 126 to 175; observed).
- **Practice.**
  PPSSPP keeps its release key outside the repository and builds normal, Gold, legacy,
  and VR variants with their own application IDs from the public tree
  ([PPSSPP `build.gradle.kts`][pp-build] lines 91 to 104 and 194 to 268; observed).
  Dolphin signs only when a keystore is given, suffixes debug builds so they install beside a release,
  and derives the version code from repository history
  ([Dolphin `build.gradle.kts`][dol-build] lines 53 to 85 and 193 to 213; observed).
  PPSSPP releases on Play to 10% of users first, then to all
  ([PPSSPP release process][pp-release]);
  its Legacy Edition targets SDK 29 and must be sideloaded ([Legacy Edition][pp-legacy]).

### Paid builds and copies

The GPL permits selling copies, and [`LICENSE-EXCEPTIONS`][lic-ex] extends the store permission to anyone who otherwise
complies with the GPL, so a paid store copy by a stranger that publishes its source is allowed; the 7(e) term withholds
only the name (inference on its reach).
PPSSPP Gold is the holder's paid build, sold on Android through Play only ([PPSSPP Gold][pp-gold]).
The notes record paid copies by others, some with no licence file: X1 BOX and aX360e ([`R1-24`][r024-ports]),
aPS3e and Bachata S4 ([`R1-21`][r021-mobile]), and PSX2 ([`R1-19`][r019-android]).
A GPL breach is a copyright matter, so Play's copyright notice procedure reaches an unsourced copy;
a compliant copy can be met only through the name (inference; [Intellectual Property][play-ip]).

## Options and trade-offs

The routes are not exclusive; option 4 combines the others, and the question is order and set-up.

### 1. Google Play

- **What:** a free listing under Play App Signing, with every core inside the app.
- **Costs:** a US$25 account and public identity; the 12-tester rule for a new personal account;
  a yearly target-API step and the 16 KiB rule; no All files access; a Data safety form and privacy policy;
  trader status by 1 February 2027; removal at Google's discretion, with reinstall lost after a legal takedown;
  Google holds the app signing key, and only Google unless the project supplies its own ([Play App Signing][play-pas]).
- **Gains:** the widest reach (PPSSPP 100M+, Dolphin 10M+), automatic updates,
  and automatic registration under verification.
- **Used by:** PPSSPP, Dolphin, RetroArch, Lemuroid, and DuckStation.

### 2. F-Droid

- **What:** a build recipe in F-Droid's repository, built from source, signed by F-Droid or, with reproducible builds,
  by the developer.
- **Costs:** free software only, no Play services or tracking; releases lag upstream;
  an F-Droid-signed build cannot cross-update with other routes; NDK and Rust builds are hard to reproduce;
  from 2027 an F-Droid key needs registering or users take the advanced flow,
  and F-Droid advises developers not to register.
- **Gains:** a GPL-friendly home with audited builds, discovery among free-software users,
  and no identity shown beyond the source.
- **Used by:** Dolphin, PPSSPP, RetroArch, and Lemuroid, all F-Droid-signed.

### 3. Direct downloads with developer verification

- **What:** signed APKs attached to tagged releases on the code host, updated by hand or through Obtainium,
  with the package registered under a full distribution account.
- **Costs:** a US$25 account, government ID, and the owner's identity tied to the package;
  users allow installs from unknown sources
  ([Play Protect][play-protect]);
  no discovery; unregistered, every user faces the 24-hour advanced flow and failed updates when it is off.
- **Gains:** no store review or store listing to lose, though Google can still end the ADC account
  (section 6.5 of the [ADC terms][adc-terms])
  and Play Protect can block installs; every release at once; the same APK serves Obtainium and an F-Droid recipe.
- **Used by:** PPSSPP and RetroArch beside their store builds; Eden, which documents Obtainium
  for its builds ([`R1-14`][r014-stores]).

### 4. Several routes at once with one signing key

- **What:** options 1 to 3 from one app signing key generated and held by the project, supplied to Play App Signing,
  registered under verification, and matched by F-Droid's reproducible build.
- **Costs:** a reproducible NDK and Rust build; offline custody and backups of a key that cannot be replaced;
  listings and notes kept in step, which RetroArch's stale "(Outdated)" note shows is easy to miss;
  supplying the key gives up Play's default hybrid signing with an ML-DSA-65 key,
  which [Play App Signing][play-pas] describes only with Google-generated keys (inference).
- **Gains:** users move between routes without losing data;
  one account and package registration covers every route that ships the project's key,
  while a store's own re-signed copy adds a key to register
  ([open-source registration][dv-oss]); a removal from one store leaves the others.
- **Used by:** Obtainium shows the developer-signed F-Droid pattern; none of the four studied emulators does.

### 5. Handset makers' stores

- **What:** listings in the Galaxy Store and similar stores.
- **Costs:** rules against in-app downloads and on "protected material" written wide enough to reach an emulator;
  removal at the store's discretion; another listing to maintain.
- **Gains:** reach on devices where users look there first, such as Samsung's phones (inference).
- **Used by:** RetroArch.

### Recommendation

The evidence favours option 4, built up in order:
direct downloads and F-Droid with developer-signed reproducible builds at the first public release,
Google Play once the listing and account are settled, and option 5 and IzzyOnDroid not at first; the owner decides,
and the ADR on distribution records it.
The reasons: Play is where the users are, but relying on it alone lets one store end distribution at its discretion,
and F-Droid-signed copies of every studied emulator cannot update across routes.

- **Signing:** one app signing key, RSA 4096 and valid 25 years or more, generated offline and backed up
  (Play takes a custom key of RSA 2048 bits or more and generates its own at 4096: [Play App Signing][play-pas]);
  supplied to Play App Signing before the first open-testing or production release, with a separate upload key;
  automatic protection never enabled; a code transparency file and its public key published with each release.
- **Verification:** register every package name with the project's key before any public APK,
  and any key a store uses to re-sign; use a full distribution account, since a limited one reaches only 50 devices.
  Whether the account is personal or an organisation, and whether the owner is a trader, are the owner's choices;
  a personal account that neither earns money on Play nor trades keeps its address off the listing,
  except where a region's rules require it ([Required information][play-info]; [Trader status][play-trader]).
- **Listing and money:** plain console names, no game art, a non-affiliation line, the source offer,
  and no link to game or firmware sources; the app free, with no in-app payment,
  and any donation link off the Play build unless it meets the tip rule.
- **Build:** every core inside the APK, no downloader, and no closed Google library in any build,
  so one build serves Play, F-Droid, and direct downloads; arm64 and x86_64, and 16 KiB pages,
  as [`R3-04`][r304-native] finds.
- **What the licence permission must cover:** the [`LICENSE-EXCEPTIONS`][lic-ex] text already covers Play's agreement,
  re-signing by Google or F-Droid as the conveyor's agent, and devices that enforce verification,
  since it reaches the terms of a service "or of the devices it serves" (inference).
  It must also be held by every GPL dependency in the store build, which [`R4-04`][n404] checks.
  It need not cover closed Google libraries if none is linked, and it is not read to cover automatic protection,
  which is the conveyor's own choice and not a store's term (inference).
  No change to the text is needed for Android.

## Implications for Rustalgia

- **The ADR on distribution** takes the [Recommendation](#recommendation): routes and their order, one key, its custody,
  verification registration, the account type, and no money tied to the emulator at first,
  which also keeps the Play listing free for good under DDA section 3.7.
- **The R0-03 follow-ups** ([`R0-03`][r003-impl]; [ADR 0003][adr3]) gain the About screen's content: the exact commit,
  the licence, the `LICENSE-EXCEPTIONS` text, and a link to that commit's source,
  with the same offer in the Play description ([Signing keys and the GPL](#signing-keys-and-the-gpl)).
  No change to the permission is needed for Android.
- **Release engineering ([`R4-12`][n412])** gets a reproducible build with pinned Rust and NDK toolchains
  and trimmed paths, signed APKs on tagged releases, code transparency files, a debug application ID suffix,
  version codes that never collide across routes, and save and settings export so a user can move to another route.
- **Device testing and CI ([`R4-11`][n411])** gain 16 KiB page images, the current target API, arm64 and x86_64, and,
  for a personal Play account, a closed test with 12 testers for 14 days before the first production release.
- **Native code and the core ([`R3-04`][r304-native]; [`R2-02`][r202-page])** treat the host page size
  as a run-time value in every memory mapping and JIT buffer,
  and LAN netplay ([`R2-09`][r209]) plans for the API 37 declaration.
- **Privacy ([`R3-11`][ph3])** starts from sending nothing off the device by default,
  so the Data safety form reads "no data collected", with any opt-in telemetry, achievements,
  or netplay service declared.

## Open questions

- Will enforcement during 2027 keep ADB and the advanced flow as described,
  and will F-Droid register keys or route around verification?
  Only events can answer; the ADR on distribution rechecks before release.
- Will the Commission or a court rule on whether verification is a permitted integrity measure under Article 6(4)?
  No decision exists yet; the ADR on distribution rechecks.
- Does Rustalgia's own Rust and NDK build reproduce byte for byte on a second host?
  [Reproducible Builds][fd-rb] names the Rust and NDK pitfalls; only a build shows whether ours escapes them:
  [`R5-10`][ph5], a build of every target, can build twice and compare.
- Does Play Protect flag an emulator APK installed from outside Play?
  Only an install shows it; no phase 5 item covers it, so the pull request proposes one ([roadmap][ph5]).

## Sources

Every outside source was read on 2026-12-04; a commit in an address fixes its version,
and other versions are given here or at first use.
Notes of this repository were read on `main` at `35bd77d`.

- Notes of this repository: [`R0-03`][r003-android], [`R0-02`][r002-stores], [`R1-92`][r192-host], [`R2-10`][r210-rec],
  [`R2-11`][r211-files], [`R2-02`][r202-page], [`R2-09`][r209], [`R3-03`][r303], [`R3-04`][r304], [`R3-05`][r305],
  [`R3-09`][r309-req], [`R1-63`][r063-prac], [`R1-40`][r040], and the surveys [`R1-11`][r011-legal],
  [`R1-12`][r012-ports], [`R1-13`][r013-front], [`R1-14`][r014-stores], [`R1-15`][r015-legal], [`R1-17`][r017],
  [`R1-18`][r018-legal], [`R1-19`][r019-android], [`R1-20`][r020-legal], [`R1-21`][r021-mobile],
  and [`R1-24`][r024-ports]; [ADR 0003][adr3], [`LICENSE-EXCEPTIONS`][lic-ex] at `6c1a809`,
  and [`LICENSE`][license] at `4c6c424`.
- Google Play policy (Play Console Help, undated, under the Policy Center banner of 29 October 2026):
  [Intellectual Property][play-ip], [Impersonation][play-imp], [Device and Network Abuse][play-dna],
  [Payments][play-pay], [Payments FAQ][play-payfaq], [Data safety][play-ds], [All files access][play-afa],
  [Target API][play-target], [App testing][play-test], [October 2026 announcement][play-oct], [Get started][play-start],
  [account types][play-type], [Required information][play-info], [Trader status][play-trader],
  [Play App Signing][play-pas], [automatic protection][play-auto]; Google Play Help, [Play Protect][play-protect];
  the [Policy Center][play-center]; the [Developer Distribution Agreement][dda], effective 15 September 2025.
- Android Developers (last updated as given at first use): [Page sizes][and-16kb], [Feature Delivery][and-pfd],
  [Sign your app][and-sign], [How app updates work][and-updates], [Code transparency][and-ct];
  developer verification [landing page][dv-land], [guide][dv-guide], [FAQ][dv-faq]
  (entries of 2025-09-03 to 2026-11-30),
  [open-source registration][dv-oss], [limited distribution][dv-limited], [full distribution][dv-full],
  [distributor resources][dv-dist], [ADC terms][adc-terms]; Registered App Stores [overview][ras],
  [requirements][ras-req], and [FAQ][ras-faq].
- Android Developers Blog: [25 August 2025][blog-2508], [19 March 2026][blog-2603a], [30 March 2026][blog-2603b],
  [18 June 2026][blog-2606].
- F-Droid (undated policy pages): [Inclusion Policy][fd-incl], [Anti-Features][fd-af], [Reproducible Builds][fd-rb];
  package pages of [Lemuroid][fd-lem], [Dolphin][fd-dol], [PPSSPP][fd-pp], [RetroArch][fd-ra], and [Obtainium][fd-obt]
  (versions in the table);
  posts of [29 September 2025][fd-decree], [24 February 2026][fd-letter], [1 July 2026][fd-malware],
  [18 September 2026][fd-twif], and [3 December 2026][fd-uganda].
- Other routes: [IzzyOnDroid info][izzy-info] and [inclusion policy][izzy-pol] (undated); [Obtainium README][obt-readme]
  (default branch, unpinned as Scope explains);
  [Samsung guide][samsung] (copyright 2026); [Amazon submission][amazon]; [AYN Thor][ayn]; [Anbernic RG477V][anbernic].
- Play listings (update dates in the tables): [RetroArch][gp-ra], [RetroArch Plus][gp-raplus], [PPSSPP][gp-pp],
  [PPSSPP Gold][gp-ppgold], [Dolphin][gp-dol], [Lemuroid][gp-lem]; DuckStation's listing, named in the text, not linked.
- Emulator sites and files: RetroArch [platforms page][ra-site]
  (stable 1.22.2);
  PPSSPP [download][pp-dl], [Gold][pp-gold], [Legacy Edition][pp-legacy], and [release process][pp-release] (undated);
  Lemuroid [`settings.gradle.kts`][lem-settings], [`lemuroid-app/build.gradle.kts`][lem-app],
  and [`lemuroid-app-ext-play/build.gradle.kts`][lem-ext] at `3625bc12`;
  Dolphin [`build.gradle.kts`][dol-build] and [`strings.xml`][dol-strings] at `ab643b93`;
  PPSSPP [`android/build.gradle.kts`][pp-build] at `35d5a3a1`.
- Law and licences: [Regulation (EU) 2022/1925][dma], consolidated text as served; [IP/25/811][ip-25-811],
  19 March 2025; [IP/26/887][ip-26-887], 27 April 2026; the [GPL FAQ][gpl-faq], capture of 18 November 2026,
  the one R0-03 uses.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[adr3]: ../../../adr/0003-permit-conveying-through-app-stores.md
[reg]: ../../../../.claude/hooks/source-register.txt
[lic-ex]: ../../../../LICENSE-EXCEPTIONS
[license]: ../../../../LICENSE
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r003-android]: ../policy/R0-03-licence-strategy.md#android
[r003-table]: ../policy/R0-03-licence-strategy.md#what-gpl-emulators-do-on-the-stores
[r003-impl]: ../policy/R0-03-licence-strategy.md#implications-for-rustalgia
[r303]: R3-03-ios-distribution.md
[r304]: R3-04-android-platform.md
[r304-native]: R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[r304-code]: R3-04-android-platform.md#executable-memory-and-plays-rule-on-code
[r305]: R3-05-android-graphics.md
[r003-up]: ../policy/R0-03-licence-strategy.md#the-user-product-clause
[r003-agents]: ../policy/R0-03-licence-strategy.md#contributions-written-by-agents
[r002-stores]: ../policy/R0-02-legal-baseline.md#design-rights-stores-and-project-names
[r002-rec]: ../policy/R0-02-legal-baseline.md#recommendation
[r002-enf]: ../policy/R0-02-legal-baseline.md#takedown-and-enforcement-history
[r192-host]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r210-rec]: ../techniques/R2-10-core-and-frontend.md#recommendation
[r211-files]: ../techniques/R2-11-media-formats.md#how-files-reach-the-core-on-each-host
[r202-page]: ../techniques/R2-02-memory.md#host-support-page-size-and-the-address-space-budget
[r209]: ../techniques/R2-09-netplay.md#mobile-hosts
[r309-req]: R3-09-cross-platform-layers.md#what-the-platforms-require-now
[r063-prac]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#project-history-and-practice
[r040]: ../../emulators/sony/R1-40-duckstation.md
[r011-legal]: ../systems/nintendo/R1-11-game-boy-advance-family.md#legal-exposure
[r012-ports]: ../systems/nintendo/R1-12-nintendo-ds-family.md#ports-cores-and-frontends
[r013-front]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#frontends-libretro-cores-and-phone-apps
[r014-stores]: ../systems/nintendo/R1-14-nintendo-switch-family.md#stores-and-distribution
[r015-legal]: ../systems/nintendo/R1-15-nes-and-snes-family.md#legal-exposure
[r017]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphin
[r018-legal]: ../systems/sony/R1-18-playstation-1-family.md#legal-exposure
[r019-android]: ../systems/sony/R1-19-playstation-2-family.md#closed-apps-on-android
[r019-legal]: ../systems/sony/R1-19-playstation-2-family.md#legal-exposure
[r020-legal]: ../systems/sony/R1-20-psp-and-vita-family.md#legal-exposure
[r021-mobile]: ../systems/sony/R1-21-playstation-3-4-5-family.md#mobile-ports-frontends-and-stores
[r024-ports]: ../systems/microsoft/R1-24-xbox-family.md#ports-forks-and-frontends-for-the-original-xbox
[play-ip]: https://support.google.com/googleplay/android-developer/answer/9888072?hl=en
[play-imp]: https://support.google.com/googleplay/android-developer/answer/9888374?hl=en
[play-dna]: https://support.google.com/googleplay/android-developer/answer/9888379?hl=en
[play-pay]: https://support.google.com/googleplay/android-developer/answer/9858738?hl=en
[play-payfaq]: https://support.google.com/googleplay/android-developer/answer/10281818?hl=en
[play-ds]: https://support.google.com/googleplay/android-developer/answer/10787469?hl=en
[play-afa]: https://support.google.com/googleplay/android-developer/answer/10467955?hl=en
[play-target]: https://support.google.com/googleplay/android-developer/answer/11926878?hl=en
[play-test]: https://support.google.com/googleplay/android-developer/answer/14151465?hl=en
[play-oct]: https://support.google.com/googleplay/android-developer/answer/18100766?hl=en
[play-start]: https://support.google.com/googleplay/android-developer/answer/6112435?hl=en
[play-type]: https://support.google.com/googleplay/android-developer/answer/13634885?hl=en
[play-info]: https://support.google.com/googleplay/android-developer/answer/13628312?hl=en
[play-trader]: https://support.google.com/googleplay/android-developer/answer/17594752?hl=en
[play-pas]: https://support.google.com/googleplay/android-developer/answer/9842756?hl=en
[play-auto]: https://support.google.com/googleplay/android-developer/answer/10183279?hl=en
[play-protect]: https://support.google.com/googleplay/answer/2812853
[play-center]: https://play.google.com/about/developer-content-policy/
[dda]: https://play.google/developer-distribution-agreement.html
[and-16kb]: https://developer.android.com/guide/practices/page-sizes
[and-pfd]: https://developer.android.com/guide/playcore/feature-delivery
[and-sign]: https://developer.android.com/studio/publish/app-signing
[and-updates]: https://developer.android.com/google/play/app-updates
[and-ct]: https://developer.android.com/guide/app-bundle/code-transparency
[dv-land]: https://developer.android.com/developer-verification
[dv-guide]: https://developer.android.com/developer-verification/guides
[dv-faq]: https://developer.android.com/developer-verification/guides/faq
[dv-oss]: https://developer.android.com/developer-verification/guides/open-source-app-registration
[dv-limited]: https://developer.android.com/developer-verification/guides/limited-distribution
[dv-full]: https://developer.android.com/developer-verification/guides/full-distribution
[dv-dist]: https://developer.android.com/developer-verification/guides/distributor-resources
[adc-terms]: https://developer.android.com/developer-verification/console/terms
[ras]: https://developer.android.com/registered-app-stores/overview
[ras-req]: https://developer.android.com/registered-app-stores/requirements
[ras-faq]: https://developer.android.com/registered-app-stores/faq
[blog-2508]: https://android-developers.googleblog.com/2025/08/elevating-android-security.html
[blog-2603a]: https://android-developers.googleblog.com/2026/03/android-developer-verification.html
[blog-2603b]: https://android-developers.googleblog.com/2026/03/android-developer-verification-rolling-out-to-all-developers.html
[blog-2606]: https://android-developers.googleblog.com/2026/06/android-developer-verification.html
[fd-incl]: https://f-droid.org/docs/Inclusion_Policy/
[fd-af]: https://f-droid.org/docs/Anti-Features/
[fd-rb]: https://f-droid.org/docs/Reproducible_Builds/
[fd-lem]: https://f-droid.org/en/packages/com.swordfish.lemuroid/
[fd-dol]: https://f-droid.org/en/packages/org.dolphinemu.dolphinemu/
[fd-pp]: https://f-droid.org/en/packages/org.ppsspp.ppsspp/
[fd-ra]: https://f-droid.org/en/packages/com.retroarch/
[fd-obt]: https://f-droid.org/en/packages/dev.imranr.obtainium.fdroid/
[fd-decree]: https://f-droid.org/2025/09/29/google-developer-registration-decree.html
[fd-letter]: https://f-droid.org/2026/02/24/open-letter-opposing-developer-verification.html
[fd-malware]: https://f-droid.org/2026/07/01/adv-malware.html
[fd-twif]: https://f-droid.org/en/2026/09/18/twif.html
[fd-uganda]: https://f-droid.org/en/2026/12/03/fdroid-at-droidcon-uganda.html
[izzy-info]: https://apt.izzysoft.de/fdroid/index/info
[izzy-pol]: https://izzyondroid.org/docs/general/AppInclusionPolicy/
[obt-readme]: https://github.com/ImranR98/Obtainium/blob/HEAD/README.md
[samsung]: https://developer.samsung.com/galaxy-store/distribution-guide.html
[amazon]: https://developer.amazon.com/docs/app-submission/understanding-submission.html
[ayn]: https://www.ayntec.com/products/ayn-thor
[anbernic]: https://anbernic.com/products/rg477v
[dma]: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32022R1925
[ip-25-811]: https://ec.europa.eu/commission/presscorner/detail/en/ip_25_811
[ip-26-887]: https://ec.europa.eu/commission/presscorner/detail/en/ip_26_887
[gpl-faq]: https://web.archive.org/web/20261118023556/https://www.gnu.org/licenses/gpl-faq.html
[gp-ra]: https://play.google.com/store/apps/details?id=com.retroarch&hl=en_US&gl=US
[gp-raplus]: https://play.google.com/store/apps/details?id=com.retroarch.aarch64&hl=en_US&gl=US
[gp-pp]: https://play.google.com/store/apps/details?id=org.ppsspp.ppsspp&hl=en_US&gl=US
[gp-ppgold]: https://play.google.com/store/apps/details?id=org.ppsspp.ppssppgold
[gp-dol]: https://play.google.com/store/apps/details?id=org.dolphinemu.dolphinemu&hl=en_US&gl=US
[gp-lem]: https://play.google.com/store/apps/details?id=com.swordfish.lemuroid&hl=en_US&gl=US
[ra-site]: https://www.retroarch.com/?page=platforms
[pp-dl]: https://www.ppsspp.org/download/
[pp-gold]: https://www.ppsspp.org/buygold/
[pp-legacy]: https://www.ppsspp.org/docs/reference/legacy-edition/
[pp-release]: https://www.ppsspp.org/docs/reference/android-release-process/
[lem-settings]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/settings.gradle.kts
[lem-app]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/lemuroid-app/build.gradle.kts
[lem-ext]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/lemuroid-app-ext-play/build.gradle.kts
[dol-build]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Android/app/build.gradle.kts
[dol-strings]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Android/app/src/main/res/values/strings.xml
[pp-build]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/android/build.gradle.kts
[r411-sign]: ../rust-stack/R4-11-devices-and-ci.md#signing-keys-and-release-provenance
[n403]: ../rust-stack/R4-03-rust-with-kotlin.md
[n404]: ../rust-stack/R4-04-rust-with-c-and-cpp.md
[n411]: ../rust-stack/R4-11-devices-and-ci.md
[n412]: ../rust-stack/R4-12-workspace-and-releases.md
