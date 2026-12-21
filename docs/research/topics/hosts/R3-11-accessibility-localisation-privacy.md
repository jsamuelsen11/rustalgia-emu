---
title: Accessibility, localisation, and privacy
roadmap_item: R3-11
status: approved
date: 2026-12-04
---

# Accessibility, localisation, and privacy

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Two surfaces: the interface and the game](#two-surfaces-the-interface-and-the-game)
  - [What each platform gives an interface](#what-each-platform-gives-an-interface)
  - [What an emulator can add for the game](#what-an-emulator-can-add-for-the-game)
  - [Guidelines, store labels, and law on accessibility](#guidelines-store-labels-and-law-on-accessibility)
  - [How the studied emulators translate, and who keeps it up](#how-the-studied-emulators-translate-and-who-keeps-it-up)
  - [Formats, Rust libraries, and the platforms' catalogues](#formats-rust-libraries-and-the-platforms-catalogues)
  - [Plurals, right-to-left text, and fonts](#plurals-right-to-left-text-and-fonts)
  - [Translation platforms and their terms](#translation-platforms-and-their-terms)
  - [Testing accessibility and translations](#testing-accessibility-and-translations)
  - [What the studied emulators send](#what-the-studied-emulators-send)
  - [Store rules on data, beyond R3-03](#store-rules-on-data-beyond-r3-03)
  - [Privacy law, recorded as risks](#privacy-law-recorded-as-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Platform-native accessibility through native interfaces](#1-platform-native-accessibility-through-native-interfaces)
  - [2. A Rust toolkit with AccessKit](#2-a-rust-toolkit-with-accesskit)
  - [3. Fluent](#3-fluent)
  - [4. gettext](#4-gettext)
  - [5. No data collection at all](#5-no-data-collection-at-all)
  - [6. Opt-in crash reports and services](#6-opt-in-crash-reports-and-services)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what Rustalgia must do for accessibility, localisation, and privacy on its hosts,
and what it should build in from the first release.

The evidence favours native shells that take the platforms' accessibility;
a drawn layer that reaches screen readers only by exporting an accessibility tree, most easily through AccessKit,
and reads text size and contrast itself; aids on input and time for the game, whose frame holds no text; Fluent,
Weblate, and pseudo-localisation for text Rust draws;
and collecting nothing beyond the stores' own crash channels or a file the user sends.

No note records a studied emulator exposing its interface to the host's screen reader, and RetroArch,
which speaks its own menus, reached the mobile hosts one at a time from 1.11.0 to 1.19.0.
Translation is a standing volunteer cost,
and PCSX2 reports that the manual path significantly delayed its 1.6.0 release.
PPSSPP's store entry appears not to match what its code sends (inference),
so Rustalgia's labels and policy are best generated from one inventory of what the app sends (inference);
the owner decides, and nothing here is legal advice.

## Scope

- Question: what must Rustalgia do for accessibility, localisation, and privacy on its hosts,
  and what should it build in from the first release?
- Covered: the interface and game surfaces, the platform makers' accessibility and locale interfaces,
  guidelines and law that bear on them, how the studied emulators translate and what they send,
  Rust localisation libraries, translation platforms, testing, and store rules on data.
  Left to other items: the toolkits ([`R4-07`][n407]), store submission and the rest of store policy
  ([`R3-03`][r303-priv] for iOS, [`R3-06`][ph3] for Android),
  the quality targets ([`R6-02`][ph6]), and the measurements (phase 5, chiefly [`R5-09`][ph5]).
- Sources, read on 2026-12-04 by tier under [ADR 0006][adr6] and the [register][reg]: approved notes by link,
  chiefly [`R3-10`][r310-a11y], [`R1-92`][r92-class], [`R2-13`][r213-a11y], and [`R3-03`][r303-priv],
  whose emulator studies give tiers and closed parts; open-tier files of six emulators and the libretro documentation,
  pinned to the commits in their addresses
  (RetroArch's thumbnail and path files at the commit [`R1-63`][r63-net] examined);
  open-tier prose of PCSX2's and PPSSPP's sites; the makers' own documentation; laws from official hosts; and,
  as prose only, sources the pull request proposes for the register.
  Delta (walled) is used only through its study and its App Store listing.
  Versions: App Review Guidelines of 16 October 2026, HIG accessibility change log to 9 June 2025,
  Apple's labels on version-26 systems, Android pages updated 2026-10-19 to 2026-12-04,
  Learn pages dated 2022-05-03 to 2026-11-13, XAG 3.2, WCAG 2.2 of 12 December 2024, Weblate 2026.12.2, Rust 1.100.1,
  and crates as named; an undated page is fixed by the read date.
- Not examined: the paths the register closes in the repositories read, among them PPSSPP's `Core/Font`, `Core/Dialog`,
  and `assets/flash0`, and Dolphin's `Data/Sys/GC` and `Data/Sys/Wii`;
  a hash list and a cheat list in PPSSPP's `assets` folder and title databases in Dolphin's tree,
  seen by name in listings and not opened; and `openvgdb/openvgdb`, closed in the register.
  Skipped inside open files under the hazard rule, not described:
  in Dolphin's `Source/Core/Core/DolphinAnalytics.cpp` at `ab643b93`, lines 157 to 191
  (names of emulated-hardware quirks)
  and lines 162 to 200 (game-behaviour flags named after console system-software calls);
  in PPSSPP's `Core/Reporting.cpp` at `35d5a3a1`, lines 549 to 557,
  which read the installed console system-software version, recorded here only as a version field.
  Research log: the guard blocked the READMEs of DuckStation (closed), Delta (walled), and fluent-rs (unregistered),
  and a desktop-portal releases query; Dolphin's privacy page and Weblate's hosted conditions answered 403,
  and a retry of Dolphin's was refused; the Noto CJK licence answered 404; Xbox's Copilot page renders only by script;
  an unpinned Rust repository file was deleted, not cited.
- How claims were checked: four evidence gatherers read the notes and sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass re-read each disputed source and applied the corrections,
  reading the EU texts from copies saved that day when the live host answered with an empty page (research log).
  A claim restating a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a count made on a pinned file or listing.
  No reader session was used: every emulator file read is open tier.

## Findings

### What the approved notes already settle

[`R1-92`][r92-class] found no accessibility feature and no interface-language choice in any survey
or study beyond RetroArch's language request, and handed both gaps here.
[`R3-10`][r310-a11y] finds a drawn view one opaque element to TalkBack, AccessKit one tree with adapters for five hosts,
and no Rust toolkit read enabling its Android adapter.
It recommends native shells on phones, a drawn layer for the in-game menu, notices, and touch controls,
and one Rust toolkit on desktops ([`R3-10`, "Recommendation"][r310-rec]),
and hands this note the drawn layer's accessibility and a translation format that matches the shells' catalogues.

[`R2-13`][r213-a11y] records the touch-target minimums
(44 pt on Apple, 48 dp on Android, 24 CSS pixels in WCAG 2.2),
and that nothing read labels touch controls for screen readers; [`R2-13`][r213-map] places remapping, turbo,
and hold in the studied frontends.
[`R2-10`][r210-modes] records that achievements' hardcore mode and netplay switch off slow motion, rewind,
and state loads, and [`R2-14`][r214-hc] that RetroAchievements asks an emulator for a privacy policy.
[`R3-03`][r303-priv] covers Apple's privacy label, the privacy manifest, export, and age ratings for iOS,
and recommends that nothing leave the device by default.
[`R1-63`][r63-net] and [`R2-09`][r209-net] record that RetroArch's netplay lobby is plain HTTP,
and [`R1-65`][r65-sync] that Delta syncs to the user's own cloud account.

### Two surfaces: the interface and the game

An emulator's own interface, the library, settings, menus, and touch overlay, can be made accessible like any app;
the game's frame is a picture the host cannot read, so VoiceOver, TalkBack, UI Automation,
and AT-SPI reach only the interface (inference from the findings below).
For the game, an emulator can act only on input (remapping, turbo, hold toggles, macros), time
(speed, rewind, states), the picture (filters, recognising text), and sound (mono, separate volumes) (inference).

### What each platform gives an interface

**Apple.**
The [HIG accessibility page][hig-a11y]
(change log to 9 June 2025)
asks apps and games that text enlarge, ideally by at least 200 percent, through custom interfaces or Dynamic Type;
contrast of at least 4.5:1 for text up to 17 pt and 3:1 at 18 pt or bold,
with a higher-contrast scheme when the system's Increase Contrast is on; information not carried by colour alone;
and default and minimum control sizes of 44 and 28 pt on iOS and 66 and 56 pt on tvOS (observed).
Under Reduce Motion, apps and games cut automatic and repetitive animation;
Switch Control lets people drive the device from separate hardware, game controllers, or sounds (observed).
So a controller can be an assistive input that an emulator ought not to seize for itself (inference; not tested).
A trait that [allows direct interaction][apple-direct] under VoiceOver, available since iOS 5.0,
exists for views touched directly, such as a piano keyboard;
it is the mechanism by which a touch overlay can stay playable with VoiceOver on (inference; not tested).

**Android.**
[Android's accessibility guide][and-a11y] (updated 2026-11-13) asks for contrast of 4.5:1 for text under 18 sp
(or bold under 14 sp) and 3:1 otherwise, targets of at least 48 by 48 dp, and a description for every element.
"Starting in Android 14, the system supports font scaling up to 200%", on a non-linear curve,
so sizes must be converted through the platform's methods ([Android 14 features][and-14], updated 2026-12-04).
A Compose shell gets this for free; a drawn Rust layer has to read the scale and its curve (inference).
Android's [colour correction][g-colour]
(undated page; some steps need Android 13, outline text Android 16)
applies red-green, blue-yellow, and greyscale filters to everything on screen,
so it reaches the emulator's output with no work by the app (inference).
A search of the [AccessibilityNodeInfo reference][and-node]
(updated 2026-12-04)
for a pass-through or direct-touch property like Apple's found none;
the Android route for a playable overlay under TalkBack was not found (research log).

**Windows.**
[UI Automation][ms-uia] (ms.date 2025-07-14) is the framework through which screen readers
and test scripts reach interface elements; that Narrator consumes it is from memory.
Users set text from 100 to 225 percent, but [DirectWrite and custom frameworks][ms-textscale]
(ms.date 2022-05-03) do not scale by themselves and must handle the system's scale-change event.
A drawn Rust interface on Windows therefore gets no text scaling unless its toolkit reads the factor (inference).

**Linux and AccessKit.**
AT-SPI is "the core of an accessibility stack for free software systems",
a set of D-Bus interfaces that a toolkit can speak directly without ATK
([at-spi2-core README][atspi], commit `0a784ebd`).
The [desktop portal's Settings interface][portal]
(version 2, undated page)
gives toolkits colour scheme, accent colour, a contrast preference, and a reduced-motion preference,
Linux's counterparts to Apple's settings (inference).
[AccessKit][accesskit]'s Unix adapter
(commit `0977e030`)
speaks AT-SPI over D-Bus through a pure-Rust library, so the Linux path needs no C library (inference from the README).

### What an emulator can add for the game

**RetroArch.**
An accessibility setting enables text-to-speech "to aid in menu navigation", with a speed and an engine choice
([settings file][ra-a11y-set], lines 11 to 28; [strings][ra-msg], lines 21047 to 21053, observed).
It speaks through Narrator on Windows, the system voice on macOS, and espeak on Linux, off by default,
on those three hosts since 1.8.2 ([libretro accessibility guide][lr-a11y], last changed 2020-07-19).
The [changelog][ra-changes] adds it to Android in 1.11.0, iOS in 1.17.0, and UWP in 1.18.0,
and turns it on by default under VoiceOver from 1.19.0 (lines 620, 633, 691, 735, and 1397; observed).
The app speaks its own text rather than exposing elements to the screen reader (inference).
Its [screen-reader guide][lr-a11y-guide] (line 154) says the built-in game engines are "not yet accessible".

Turbo has four modes, among them a toggle that starts and stops a press sequence and a hold mode;
slow motion and rewind have hold hotkeys, slow motion a toggle too;
and combination hotkeys can wait until the buttons are held for a set time, so a brief chord in play does not fire them
([strings][ra-msg], lines 12156 to 12172, 12543 to 12563, and 25683 to 25687; observed).
Hardcore achievements disable "cheats, rewind, slow-motion, and loading save states"
(same file, line 21073): the point where an assistive feature meets a leaderboard rule (inference).

RetroArch's [AI service][ra-ai] sends the current frame on a hotkey to an endpoint the user sets,
which can give "a live translation of a game, or text-to-speech capabilities for the visually impaired" (lines 1 to 3).
Results come back as an overlay, as text spoken by the host, as audio, or as subtitles, with optional pausing;
the request carries the frame, a label naming system and content, and the buttons pressed (lines 1 to 75; observed).
Two of the three services the guide lists use Google Cloud or Azure,
so the feature sends game frames to a third party unless the service runs locally (inference).

**PPSSPP.**
Two alternative speeds in percent, an analog speed control, rapid fire with an interval,
and a setting that turns off the menu's background animation are in its [strings][pp-en] (observed);
a speed below 100 percent is slow motion (inference).
Its [shader list][pp-shaders] has a colour-correction filter with brightness, saturation, contrast, and gamma
(lines 168 to 191), and no colour-vision filter among the file's 38 named shaders, 25 of them post-processing (counted).
PPSSPP's strings hold no speech feature
(searched "access", "speak", "narrat", "color blind", "tts"),
and RetroArch's no colour-vision filter
(searched "colorblind", "deuteran", "protan", "high contrast"),
so in what was read colour help for the game comes from the host (inference).

### Guidelines, store labels, and law on accessibility

[WCAG 2.2][wcag] (Recommendation, 12 December 2024) has criteria that map onto an emulator: use of colour (1.4.1),
adjustable timing (2.2.1), three flashes (2.3.1), animation from interactions (2.3.3), dragging movements (2.5.7),
and target size (2.5.8) (observed).
[WCAG2ICT][wcag2ict] (Group Note, 11 December 2025) applies WCAG 2 to non-web software; "It is not a standard".
Of the [Game Accessibility Guidelines][gag]
(undated; about 105, an approximate count),
a frontend can serve remapping, alternatives to holding and mashing buttons, macros, adjustable game speed,
a mono toggle, separate volumes, and screen-reader support for menus without changing the game (observed);
slowing the whole game eased precise-timing barriers ([game speed][gag-speed]; observed).
[XAG 107][xag107] (Xbox Accessibility Guidelines 3.2, archived on [Learn][xag], ms.date 2026-11-13) says remapping alone
does not remove input barriers, and asks for toggles and automatic holds for long-held controls, single presses in
menus, and labels that follow a remap (observed).

Apple's [Accessibility Nutrition Labels][apple-anl]
(undated page)
show, per device, support for VoiceOver, Voice Control, larger text, dark interface, colour independence, contrast,
reduced motion, captions, and audio descriptions, on version-26 systems.
They are voluntary for now, but "over time,
you'll be required to share accessibility support details to submit new apps and app updates to the App Store";
a feature may be claimed only if all common tasks can be done with it, and a misleading label falls under guideline 2.3
(observed apart from the quotation).
This is the nearest binding accessibility duty for an iOS build (inference).

The European Accessibility Act ([Directive (EU) 2019/882][eaa], Article 2) reaches listed products,
such as computers and their operating systems, placed on the market after 28 June 2025, and listed services,
such as e-commerce and electronic communications, provided to consumers after that date;
the text has no match for "game".
"Microenterprises providing services shall be exempt from complying with the accessibility requirements"
(Article 4(5)),
and a service is an economic activity "normally provided for remuneration"
([Services Directive][services-dir], Article 4(1)).
A free emulator is neither a listed product nor a listed service,
and a one-person project would be a microenterprise in any case, so the Act's duties do not reach Rustalgia as planned
(inference; no guidance or national law read).
A paid build or a store front makes the e-commerce limb arguable (inference; risk finding).
The United States [CVAA][cvaa] (page reviewed 2021-01-27) covers electronic messaging services,
which matters only if netplay gains chat (inference).

### How the studied emulators translate, and who keeps it up

| Project | Format | Platform and sync | Files at the commit |
|---|---|---|---|
| Dolphin | gettext PO, extracted and merged by GNU tools | Transifex, linked from its README | 31, two templates |
| PPSSPP | One INI file per locale, key equals value | None; translators send a file | 46 |
| RetroArch | C headers, sent to the platform as JSON | Crowdin; a daily job pushes to the branch | 47 and English |
| PCSX2 | Qt Linguist | Crowdin; a daily job updates the base catalogue | 44 |
| Azahar | Qt Linguist | Transifex; a job on every push | 27 |
| mGBA | Qt Linguist | Hosted Weblate, "Community-provided" | 21, with a template |

Sources for the table, row by row: Dolphin's [README][dol-readme]
(line 3),
[extraction script][dol-src], [merge script][dol-tr], and [folder][dol-po];
PPSSPP's [translator README][pp-lang-readme]; RetroArch's [intl README][ra-intl], [Crowdin file][ra-crowdin],
and [daily workflow][ra-daily]; PCSX2's [Crowdin file][pcsx2-crowdin] and [base-catalogue job][pcsx2-cron];
Azahar's [Transifex job][az-tx] and [language folder][az-lang]; mGBA's [README][mgba-readme]
(lines 9 and 41)
and [catalogue folder][mgba-ts]; formats and counts from the `.ts` files in each listing (observed; counted).

Every studied project relies on volunteer translators; the maintainers' cost is a sync job
and an extraction step (inference).
PCSX2's [2.0 post][pcsx2-2] says the old wxWidgets path needed PO files updated by hand
and dedicated people per language, which "ended up being a significant time delay for our 1.6.0 release"; under Crowdin,
community votes pick the best suggestion and builds update as translators work.
PCSX2's [base-catalogue script][pcsx2-script] extracts the strings of its drawn fullscreen interface into the same Qt
catalogue as its native one, so one catalogue and one platform serve both layers (inference from the script), the
precedent [`R3-10`][r310-impl] asked for.
Azahar's [README][az-readme] says "We are not currently accepting new languages for translation",
and its [release notes][az-rel] (2126.0 and 2126.1; latest release 2127.1 of 2026-11-29) fixed language detection
and translation-source generation and warned that new region names may not be translated at once.

In PPSSPP's [Hebrew file][pp-he], 1,500 of 1,797 key lines carry the comment "AI translated" (counted).
Dolphin's [Arabic file][dol-ar] header says it is "distributed under the same license as the Dolphin Emulator package",
a per-file inbound term (observed).
DuckStation's translators are among its few outside committers ([`R1-40`][r40-hist]),
and their work joins a project under CC BY-NC-ND 4.0, so a GPL project cannot reuse it (inference from the licence).
Delta's [App Store listing][delta-store] lists one language, English (observed).
None of the six projects states a string freeze
(searched each README, translation README, and workflow, and Azahar's release notes, for "freeze");
their pattern is continuous sync.
GNOME's [handbook][gnome-freeze] defines one for a six-month cycle:
under string freeze a string change needs two approvals from its Internationalization Coordination Team.
[`R1-91`][r91-rel] finds that releases slow while commits continue, and a freeze needs a date to count back from,
so a project without dates can only sync continuously with per-string fallback to English (inference).

### Formats, Rust libraries, and the platforms' catalogues

| Crate | Version | Licence | Last release |
|---|---|---|---|
| fluent-bundle | 0.16.0 | Apache-2.0 OR MIT | 2025-05-22 |
| fluent-pseudo | 0.3.3 | Apache-2.0 OR MIT | 2025-05-22 |
| icu (ICU4X) | 2.4.0 | Unicode-3.0 | 2026-10-22 |
| gettext-rs | 0.9.0 | MIT | 2026-11-29 |
| gettext (pure Rust) | 0.4.0 | MIT | 2019-06-04 |
| sys-locale | 0.3.2 | MIT OR Apache-2.0 | 2024-11-01 |

The table rests on [crates.io][crates] records (licence fields self-declared).
[Project Fluent][fluent] keeps each locale's grammar inside that locale's file, with CLDR plural categories,
bidirectional text, and number and date formatting, under a Syntax 1.0 of April 2019;
its example gives Polish extra plural forms while English stays simple.
The [fluent-bundle documentation][fluent-bundle] calls it a mid-level component for direct use
while higher-level APIs mature (observed),
and fluent-pseudo is "A pseudolocalization and transformation API for Project Fluent".
[ICU4X][icu] compiles in CLDR data and can drop unused data or load it at run time (observed);
the [GNU licence list][gnu-list] calls Unicode License v3 compatible with all GNU GPL versions. gettext-rs wraps the GNU
C library through gettext-sys, which docs.rs failed to build in its last two versions ([gettext-sys][gettext-sys];
observed); that the C runtime is under LGPL-2.1-or-later is from memory, and a C dependency complicates iOS and Android
builds (inference). [sys-locale][sys-locale] reads the user's locale on Android, iOS, macOS, Linux, Windows, and the web
(observed).

Each platform has its own catalogue.
Apple's [string catalogues][apple-xcstrings]
(no date shown)
are filled by the build from code, with plural variants per language,
and the page tells developers to "Use agentic coding tools to translate the strings in your app into multiple languages
and regions."
Android strings sit in per-locale resource folders, and "If this default file is absent,
or if it's missing a string that your app needs, then your app doesn't run and shows an error"
([Android localisation][and-l10n], updated 2026-12-03).
Weblate's [format index][weblate-fmt]
(Weblate 2026.12.2)
lists Android resources, Apple strings and stringsdict, Fluent, gettext PO, Qt Linguist, XLIFF, and store metadata,
but not Apple's string catalogues (searched for "xcstrings" and "string catalog").

### Plurals, right-to-left text, and fonts

The [CLDR plural chart][cldr] ("latest", no version shown) gives Arabic six cardinal categories, Polish four,
and Japanese one (observed); Dolphin's Arabic header declares six forms.
A key-equals-value file such as PPSSPP's cannot express them (inference); gettext, Fluent, Android resources,
and Apple's catalogues can (format index and Fluent site above), and so can Qt Linguist's current format,
though not its legacy version 1 ([Weblate's Qt page][weblate-qt]).
Dolphin, PPSSPP, RetroArch, and PCSX2 ship Arabic, Persian, or Hebrew; Azahar's and mGBA's desktop catalogues do not
(folder listings; observed).
Dolphin's Android resources carry right-to-left layout folders
(folder listing; observed);
and for drawn text, [`R3-10`][r310-a11y] finds bidirectional layout in cosmic-text and Parley,
and no changelog entry for it in egui.

PPSSPP bundles Roboto and Inconsolata
(assets listing; observed),
and on its SDL build asks the system for fallback fonts, choosing the Noto Sans CJK variant by locale,
then named fonts for further scripts
([text drawer][pp-fonts], lines 142 to 350; observed, described at the level of parts);
its other hosts have their own text drawers, so CJK coverage comes from the host (inference).
Why the CJK variant follows the locale, Han unification, is from memory.
The [OFL FAQ][ofl-faq] (1.1-update8, November 2026) allows bundling OFL fonts with free software,
asks a mobile app to include the copyright statement, licence notice, and licence text
(entry 1.20),
and treats removing unused glyphs from a webfont as modification
(entry 2.6),
so a subset of a font with a Reserved Font Name would need renaming (inference). [fontique][fontique] (0.14.0) falls
back to system fonts, but not on Linux without fontconfig at run time (observed).

### Translation platforms and their terms

- **Weblate** is libre software; self-hosting needs no licence fee,
  and "Public libre projects can also apply for gratis hosting" on a plan with the limits of its 160,000-string tier
  ([Weblate hosting][weblate-host]).
  A project sets a translation licence and a contributor agreement per component
  ([Weblate projects][weblate-proj], Weblate 2026.12.2).
  The hosted conditions page answered 403, so its full conditions were not read (research log).
- **Crowdin** is free for open-source projects that meet nine criteria, among them an OSI licence,
  at least three months of work, an active community,
  and "You do not have any commercial products related to the open-source project";
  applying commits the project to "contribute your project translations to Crowdin Global TM"
  ([Crowdin request form][crowdin], read from a raw copy saved in the session because the live page renders by script).
- **Transifex** is free for projects with public source under an OSI licence that "have no funding, revenue,
  or commercialization model" ([Transifex open source][transifex]).

Rustalgia today, one person in a planning phase, would not meet Crowdin's three-month and community criteria,
and a paid store build or donations could breach Crowdin's and Transifex's conditions,
which neither page defines (inference).
A translation arriving by pull request falls under [`R0-03`][r003-contrib]'s inbound-equals-outbound default;
one committed by a platform's bot does not arrive from the translator, so a stated translation licence closes the gap,
which Weblate supports per component (inference).
Crowdin's Global TM clause reuses translators' work on their behalf
(inference; legal risk finding), and machine-made strings fall under [`R0-06`][r006-ai]'s provenance rules (inference).
RetroArch's daily job pushes fetched translations straight to the branch, so they skip review (inference);
PCSX2's job opens a pull request for its base catalogue only, and how its translations arrive was not read.

### Testing accessibility and translations

**Accessibility.**
Apple's [Accessibility Inspector][apple-inspector] audits for clipped text, missing labels, text size, and contrast,
and "supplements accessibility testing"; from iOS 17, macOS 14, and tvOS 17,
UI tests can run an [accessibility audit][apple-audit] covering contrast, Dynamic Type, hit regions, descriptions,
clipped text, and traits ([audit types][apple-audit-types]).
Android's [testing guide][and-a11y-test]
(updated 2026-10-23)
pairs TalkBack and Switch Access by hand with Compose UI Check, the Accessibility Scanner, and Play's pre-launch report,
which runs on uploaded builds.
Microsoft's [testing guide][ms-a11y-test]
(ms.date 2026-09-06)
recommends Accessibility Insights for Windows and says "Use accessibility testing as a release gate,
in the same way you use unit, integration, and reliability tests",
with manual Narrator and keyboard passes on a schedule.
No Linux checker from a maker was read (research log).
Every tool inspects the platform's tree, so a drawn layer is invisible to all of them until it exports one
(inference from [`R3-10`][r310-a11y]).

**Translations.**
Android ships two [pseudolocales][and-pseudo]
(updated 2026-11-19):
one accents, lengthens, and brackets text, and one runs it right to left; both apply to Android resources,
not to text a Rust layer draws from its own catalogue (inference).
Microsoft's [pseudolocalisation guide][ms-pseudo]
(ms.date 2022-06-07)
suggests lengthening English text by 40 percent and says it "isn't a complete replacement
for validating the translated application".
Pseudo-localisation needs no translator, so it is the one translation test a small project can run on every change;
how to detect clipped text in a drawn interface is not settled by any source read (inference).

### What the studied emulators send

**Dolphin** asks once, on the first start of its Qt interface in builds compiled with analytics, whether to report;
the setting defaults to off, and a flag records that the question was asked
([settings][dol-settings], lines 459 to 463; [start-up][dol-main], lines 281 to 299).
The [dialog][dol-prompt] lists performance, feature use, configuration, hardware, and operating system,
says consent can be withdrawn, and states "No private data is ever collected" (lines 21 to 41).
Its [analytics file][dol-analytics] keeps a random 128-bit installation identifier and sends, instead of it,
a hash with a context such as the game, truncated to 64 bits,
so one installation's reports on one game link while games cannot be joined without the secret
(observed; the joining point is inference).
Reports carry version, CPU summary, operating system, Android maker and model, game identifier, 35 settings,
GPU name and 16 feature flags, netplay and controller use, and sampled performance,
by HTTPS to `analytics.dolphin-emu.org` (lines 50, 101 to 141, and 210 to 446; observed; counted).
Windows and macOS builds compiled with the updater and an update track also check for updates by default,
naming the track, the build's commit, and the platform, with no identifier
([updater][dol-update], lines 146 to 222; [default track][dol-track], lines 523 to 524; observed).
Dolphin's [Play data safety entry][dol-play] declares optional analytics, no sharing, encryption in transit,
and that data cannot be deleted (observed).

**PPSSPP** never turns reporting on by default, and refuses to report with cheats, plugins, or unreliable settings
([reporting file][pp-report], lines 264 to 269, 669 to 718; observed).
A report carries the game identifier and title, a CRC-32 of the whole disc image, the emulator and device,
a system-software version field, settings, play time, frame rates, the user's ratings, and, if present,
a screenshot and the game's icon, to `report.ppsspp.org`, with error messages while it is on
(lines 120, 516 to 548, and 558 to 646; observed); no user identifier was found among the fields.
Its [privacy policy][pp-privacy] says the apps collect only those voluntary reports, anonymously,
and that the camera permission never uploads images.
Its [Play entry][pp-play] says no data is collected or shared (observed).

**RetroArch** fetches thumbnails by system, image kind, and each entry's name
(the game's label)
from `thumbnails.libretro.com`, so the server learns which games a user lists
([download task][ra-thumb], lines 225 to 259; observed; inference);
the host is HTTPS or plain HTTP depending on the build ([paths][ra-paths], lines 49 to 56).
Its [privacy policy][ra-privacy] covers only its websites' cookies,
and its [Play entry][ra-play] says no data is collected or shared (observed).
Delta's [listing][delta-store] (version 2.0.2, rated 4+) shows "Data Not Collected" (observed).

Three models emerge: opt-in telemetry to a project server
(Dolphin, PPSSPP),
feature traffic to project servers not described as collection
(RetroArch's art and lobby, Dolphin's updates), and no project server (Delta) (inference).
Stored reports with device models and screenshots look like collection under Play's definitions,
so PPSSPP's entry and its code appear to disagree (inference; risk finding, not a ruling).
PPSSPP's reports put copies of a game's icon and screens on a public server (inference; legal risk finding).

### Store rules on data, beyond R3-03

[Apple's privacy details page][apple-privacy] decides most emulator cases with its definition:
"'Collect' refers to transmitting data off the device in a way
that allows you and/or your third-party partners to access it
for a period longer than what is necessary to service the transmitted request in real time."
On-device processing is not collection, and an opt-in improvement programme is optional to disclose only if,
among other conditions, it is not linked to identity, which a persistent installation identifier is (inference).
[Guideline 5.1.1(ii)][apple-arg] requires consent even for data "considered to be anonymous at the time of
or immediately following collection".
Apple's [required-reason categories][apple-api-types] are file timestamps, boot time, disk space, active keyboards,
and user defaults, and the [rules][apple-reason] count a dependency's calls against the bundle that holds it.
Rust's [file metadata call][rust-meta] "currently corresponds to the stat function on Unix"
(std 1.100.1),
which is on the file-timestamp list,
so a core that reads file sizes or dates on iOS needs that reason in the [manifest][apple-manifest]
(inference; [`R3-03`][r303-priv] had this from memory).
The App Store collects [crash reports][apple-crash] from users who share diagnostics,
and TestFlight from every tester regardless of that setting.
Rust's [monotonic clock][rust-instant] uses `clock_gettime` with `CLOCK_UPTIME_RAW` on Darwin
(std 1.100.1),
which the boot-time category, naming `systemUptime` and `mach_absolute_time`, does not list,
so on the documents measuring time needs no declared reason (inference).

Play's [data safety form][play-ds] is required of every app beyond internal testing, even one that collects nothing,
and covers what its libraries send; data held only in memory to serve a request is entered but not shown,
and collection is "optional" only if every user can opt out.
The [User Data policy][play-ud] requires a privacy policy on a public web page, linked in the app and Play Console,
even from apps that access no personal data, and deletion in the app and on the web for apps that create accounts.
Every app declares its [target ages][play-fam], content ratings come from the [IARC questionnaire][play-iarc],
and [Android vitals][and-vitals] (updated 2026-10-19) give crash data from users who agreed to share it,
kept 90 days in the console ([vitals help][play-vitals]).
F-Droid flags apps that report activity by default and apps
that depend on a proprietary service ([anti-features][fdroid-af]).

### Privacy law, recorded as risks

These are findings, not legal advice.
The [GDPR][gdpr] does not apply to "a purely personal or household activity"
(Article 2(2)(c)),
but Recital 18 keeps it for controllers or processors "which provide the means for processing personal data
for such personal or household activities".
Personal data includes online identifiers, IP addresses among them
(Article 4(1); Recital 30),
and pseudonymised data stays personal
(Recital 26), so a hashed installation identifier and the IP address a server sees are personal data (inference).
A controller outside the Union that offers services to people in it is covered
(Article 3(2)(a)),
must name a representative unless processing is occasional, excludes large-scale special-category data,
and is unlikely to put people's rights at risk (Article 27(2)), and must process by default only what each purpose needs
(Article 25(2)).
The [UK GDPR][ukgdpr3] mirrors the territorial rule, and sets a child's consent age at 13 ([Article 8][ukgdpr8]).
The [ePrivacy Directive][eprivacy] (Article 5(3), consolidated to 2009) requires consent to store
or read information on a device unless strictly necessary for a service the user asked for,
which optional telemetry is not (inference).
The [COPPA rule][coppa] (16 CFR 312.2, current text) binds operators of services run for commercial purposes;
a free emulator with no server is plausibly outside it (inference).
An app whose data never leaves the device gives the project no processing to control,
while any server Rustalgia runs brings a policy, retention, a representative question,
and store disclosures (inference).

## Options and trade-offs

The six options form three pairs, one per area, not exclusive within a pair:
[`R3-10`][r310-rec]'s hybrid already uses both accessibility routes.

### 1. Platform-native accessibility through native interfaces

- **What:** SwiftUI and Compose shells, with any desktop toolkit's own native widgets,
  so the platform supplies the tree, text scaling, contrast, and right-to-left layout
  ([what each platform gives](#what-each-platform-gives-an-interface)).
- **Costs:** a shell per platform; nothing for the drawn overlay or the touch controls,
  which still need their own route; and on desktops a native toolkit needs a C++ or C binding ([`R3-10`][r310-rec]).
- **Gains:** the makers' checkers and store labels apply directly ([testing](#testing-accessibility-and-translations));
  Android 14's font curve, and Windows' scale under WinUI, come for free (inference).
- **Used by:** Delta and Provenance on Apple, Dolphin and DuckStation's Android apps ([`R3-10`][r310-opt2]);
  none is recorded with a screen-reader feature ([`R1-92`][r92-class]).

### 2. A Rust toolkit with AccessKit

- **What:** the drawn layer and the desktop toolkit build an AccessKit tree, which adapters hand to UI Automation,
  AT-SPI, AppKit, UIKit, and Android ([AccessKit][accesskit]).
- **Costs:** text scale, contrast, and reduced motion read by the toolkit itself
  ([platforms](#what-each-platform-gives-an-interface); inference);
  no toolkit read enables the Android adapter; and a stable identifier per element.
- **Gains:** one tree on every host, pure Rust on Linux, and visible to every maker's checker (inference).
- **Used by:** egui, Slint, Masonry, and Freya ([`R3-10`][r310-a11y]); no studied emulator.

### 3. Fluent

- **What:** Fluent files for every string Rust draws, through fluent-bundle,
  with sys-locale for the locale and fluent-pseudo
  for tests ([formats](#formats-rust-libraries-and-the-platforms-catalogues)).
- **Costs:** pre-1.0 crates last released in May 2025; Apple's catalogues and Android resources stay separate formats;
  fewer translators know Fluent than gettext (from memory).
- **Gains:** CLDR plurals and per-locale logic, pure Rust on every target, and a format Weblate reads.
- **Used by:** no studied emulator.

### 4. gettext

- **What:** PO catalogues, extracted and merged by the GNU tools, read through gettext-rs or the pure-Rust crate.
- **Costs:** gettext-rs links a C library, a burden on iOS and Android;
  the pure-Rust crate has had no release since 2019
  (inference from the table); and the native shells still need their own formats.
- **Gains:** mature tools that keep every file in step with the source, plural headers, and Weblate support.
- **Used by:** Dolphin ([how they translate](#how-the-studied-emulators-translate-and-who-keeps-it-up)).

### 5. No data collection at all

- **What:** nothing leaves the device unless the user starts it for a feature;
  saves sync to the user's own cloud account, and achievements use the user's own account.
- **Costs:** no field data beyond the stores' crash channels and what users send by hand;
  sideloaded and desktop builds get no automatic crash data (inference).
- **Gains:** "Data Not Collected" on Apple, a Play form declaring no collection, no F-Droid tracking flag,
  and no controller duties ([law](#privacy-law-recorded-as-risks); inference).
- **Used by:** Delta ([`R1-65`][r65-sync]).

### 6. Opt-in crash reports and services

- **What:** a question at first run (Dolphin) or a setting the user turns on (PPSSPP), off by default,
  and a project server for crash or compatibility reports ([what they send](#what-the-studied-emulators-send)).
- **Costs:** a server, a privacy policy with retention and deletion, store declarations kept true,
  a possible EU representative, and data that stays personal even when hashed ([law](#privacy-law-recorded-as-risks)).
- **Gains:** data on failing configurations, which Dolphin's dialog gives as its reason.
- **Used by:** Dolphin and PPSSPP.

### Recommendation

The evidence favours both accessibility routes on [`R3-10`][r310-rec]'s split,
native shells on phones and an AccessKit tree with every adapter wired, Android included,
for the drawn layer and desktop toolkit, because no other route reaches the screen readers
and checkers on every host (inference).
It favours Fluent for Rust-drawn text,
which stays pure Rust where gettext brings a C library and which Weblate reads beside the shells' formats,
though not Apple's string catalogues (inference).
It favours collecting nothing, which costs least, keeps every label true, and leaves the stores' crash channels
([store rules](#store-rules-on-data-beyond-r3-03)), with this first-release baseline and these tools (inference):

- **Interface:** a screen-reader tree on every surface, text to 200 percent from the system's scale, 4.5:1 contrast,
  44 pt and 48 dp targets, and reduced motion honoured; SwiftUI, Compose, and AccessKit.
- **Touch overlay:** marked for direct interaction under VoiceOver, with the Android route found first.
- **Game:** remapping, turbo and hold toggles, chords with a hold delay, and speed from slow motion up,
  with the limits that hardcore and netplay impose stated beside each.
- **Text and translation:** Fluent catalogues through fluent-bundle, English with per-string fallback,
  the locale from sys-locale, right-to-left layout, fluent-pseudo in CI, Weblate when a translator arrives,
  and translations declared GPL-3.0-or-later.
- **Fonts:** one bundled OFL font with its notices, and system fonts for CJK chosen by locale.
- **Privacy and crashes:** no project server, network features off until asked and over HTTPS only, a policy page,
  labels, and a manifest; crash data from the store channels and a local file the user may send,
  written by a Rust panic hook ([panic hook][rust-hook]).
- **Later, on request:** a frame-reading speech or translation hook with a local service by default,
  a colour-vision filter, and any opt-in service, on Dolphin's shape without a persistent identifier.

## Implications for Rustalgia

- **[`R4-07`][n407]** adds to [`R3-10`][r310-impl]'s criteria that the toolkit read the system's text scale
  (Android's non-linear curve, Windows' factor),
  contrast, and reduced-motion settings, and render Fluent text with bidirectional layout
  ([platforms](#what-each-platform-gives-an-interface); option 2).
- **[`R3-10`][r310-impl]'s drawn layer** carries an AccessKit tree and Fluent strings;
  the native shells keep their own catalogues in the same Weblate project ([Recommendation](#recommendation)).
  [`R5-09`][ph5] tests the Android adapter and a playable overlay under TalkBack.
- **[`R6-02`][ph6]** takes measurable targets: text to 200 percent, 4.5:1 contrast, the makers' target sizes,
  zero clipped strings in pseudolocales, and zero network requests in a default session
  ([guidelines](#guidelines-store-labels-and-law-on-accessibility); [testing](#testing-accessibility-and-translations)).
- **[`R6-04`][ph6]** takes the baseline list as seed requirements,
  with the game-layer features stated per session mode ([`R2-10`][r210-modes]) and core messages routed through Fluent
  ([`R2-10`][r210-err]; inference).
- **[`R3-03`][r303-priv] and [`R3-06`][ph3]** take the store work:
  Accessibility Nutrition Labels only for features passing the common-task test, "Data Not Collected",
  a data safety form declaring no collection, a public policy page, the file-timestamp reason,
  and honest age and IARC answers, all from one inventory of endpoints checked in CI
  (inference from [what they send](#what-the-studied-emulators-send)).
- **The contributor terms of [ADR 0004][adr4]** extend to translations, stated in Weblate per component,
  with machine-made strings marked as PPSSPP does ([platforms and terms](#translation-platforms-and-their-terms)).

## Open questions

- How does an Android touch overlay stay playable under TalkBack?
  No property was found in the reference read; [`R5-09`][ph5] can test it on a device.
- Does App Store processing flag Rust's monotonic clock in practice, though the documents do not list it?
  Only an upload of a built app answers it, which phase 5 can do with an app such as [`R5-01`][ph5]'s.
- How can CI detect clipped text in a drawn layer under a pseudolocale?
  [`R4-10`][n410] can settle the method.

## Sources

Every outside source was read on 2026-12-04; a commit in an address, a crate version,
or a page's own date fixes its version, and a page with none is fixed by the read date.
Apple's documentation pages were read as their JSON data on the same host.

- Notes of this repository: [`R0-03`][r003-contrib], [`R0-06`][r006-ai], [`R1-91`][r91-rel], [`R1-92`][r92-class],
  [`R2-09`][r209-net], [`R2-10`][r210-modes], [`R2-13`][r213-a11y], [`R2-14`][r214-hc], [`R3-03`][r303-priv],
  [`R3-10`][r310-a11y], and the studies of [DuckStation][r40-hist], [RetroArch][r63-net], and [Delta][r65-sync];
  [ADR 0004][adr4] and [ADR 0006][adr6].
- Open-tier files, pinned: Dolphin [README][dol-readme], [extraction][dol-src] and [merge][dol-tr] scripts,
  [PO folder][dol-po], [Arabic file][dol-ar], [settings][dol-settings], [default track][dol-track],
  [start-up][dol-main], [dialog][dol-prompt], [analytics][dol-analytics], and [updater][dol-update];
  PPSSPP [translator README][pp-lang-readme], [English strings][pp-en], [Hebrew strings][pp-he],
  [shader list][pp-shaders], [text drawer][pp-fonts], and [reporting][pp-report];
  RetroArch [accessibility settings][ra-a11y-set], [strings][ra-msg], [changelog][ra-changes], [intl README][ra-intl],
  [Crowdin file][ra-crowdin], [daily workflow][ra-daily], [thumbnail task][ra-thumb], and [paths][ra-paths];
  libretro guides [AI service][ra-ai], [accessibility][lr-a11y], and [screen-reader guide][lr-a11y-guide];
  PCSX2 [Crowdin file][pcsx2-crowdin], [job][pcsx2-cron], and [script][pcsx2-script]; Azahar [job][az-tx],
  [languages][az-lang], [README][az-readme], and [releases][az-rel] (2127.1);
  mGBA [README][mgba-readme] and [catalogues][mgba-ts].
- Open-tier prose: [PCSX2 2.0][pcsx2-2] (2024-07-12); PPSSPP [privacy policy][pp-privacy];
  RetroArch [privacy policy][ra-privacy].
- Apple: [HIG accessibility][hig-a11y], [direct interaction][apple-direct], [nutrition labels][apple-anl],
  [privacy details][apple-privacy], [App Review Guidelines][apple-arg], [privacy manifest][apple-manifest],
  [required reasons][apple-reason], [API categories][apple-api-types], [crash reports][apple-crash],
  [string catalogues][apple-xcstrings], [Accessibility Inspector][apple-inspector], [audit][apple-audit],
  [audit types][apple-audit-types], and the [Delta listing][delta-store].
- Google: Android [accessibility][and-a11y], [Android 14][and-14], [node reference][and-node], [localisation][and-l10n],
  [pseudolocales][and-pseudo], [accessibility testing][and-a11y-test], and [vitals][and-vitals];
  [colour correction][g-colour]; Play Console Help [data safety][play-ds], [User Data][play-ud], [families][play-fam],
  [ratings][play-iarc], and [vitals][play-vitals]; Play data safety entries of [Dolphin][dol-play], [PPSSPP][pp-play],
  and [RetroArch][ra-play].
- Microsoft: [UI Automation][ms-uia], [text scaling][ms-textscale], [pseudolocalisation][ms-pseudo],
  [accessibility testing][ms-a11y-test], [XAG][xag], and [XAG 107][xag107].
- Other prose: [at-spi2-core README][atspi], [desktop portal][portal], [AccessKit README][accesskit], [WCAG 2.2][wcag],
  [WCAG2ICT][wcag2ict], [Game Accessibility Guidelines][gag] and [game speed][gag-speed], [GNOME freezes][gnome-freeze],
  [Weblate hosting][weblate-host], [projects][weblate-proj], [formats][weblate-fmt], and [Qt][weblate-qt],
  [Crowdin][crowdin], [Transifex][transifex], [Project Fluent][fluent], [fluent-bundle][fluent-bundle], [ICU4X][icu],
  [gettext-sys][gettext-sys], [sys-locale][sys-locale], [fontique][fontique], [crates.io][crates],
  [GNU licence list][gnu-list] (2026/04/22), [OFL FAQ][ofl-faq], [CLDR plurals][cldr],
  [F-Droid anti-features][fdroid-af], Rust std [metadata][rust-meta], [Instant][rust-instant],
  and [panic hook][rust-hook].
- Law: [Directive (EU) 2019/882][eaa], [Directive 2006/123/EC][services-dir], [GDPR][gdpr]
  (original text),
  [ePrivacy Directive][eprivacy] (consolidated to 2009-12-19), UK GDPR [Article 3][ukgdpr3] and [Article 8][ukgdpr8],
  [COPPA rule][coppa], and the FCC's [CVAA guide][cvaa].

[adr4]: ../../../adr/0004-take-contributions-on-the-outbound-licence.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r003-contrib]: ../policy/R0-03-licence-strategy.md#contributor-terms
[r006-ai]: ../policy/R0-06-provenance-controls.md#how-other-projects-treat-and-record-ai-involvement
[r91-rel]: ../synthesis/R1-91-development-patterns.md#releases-slow-while-commits-continue-and-forks-keep-projects-alive
[r92-class]: ../synthesis/R1-92-feature-baseline.md#features-common-in-one-class
[r209-net]: ../techniques/R2-09-netplay.md#transport-discovery-and-nat
[r210-modes]: ../techniques/R2-10-core-and-frontend.md#states-memory-regions-and-session-modes
[r210-err]: ../techniques/R2-10-core-and-frontend.md#errors-threads-and-versioning
[r213-a11y]: ../techniques/R2-13-input-and-peripherals.md#haptics-and-accessibility
[r213-map]: ../techniques/R2-13-input-and-peripherals.md#mapping-layers-in-the-studied-frontends
[r214-hc]: ../techniques/R2-14-debugging-and-tools.md#hardcore-mode-and-its-enforcement
[r303-priv]: R3-03-ios-distribution.md#privacy-export-and-age-ratings
[r310-a11y]: R3-10-user-interface.md#accessibility-text-and-controller-navigation-in-drawn-interfaces
[r310-rec]: R3-10-user-interface.md#recommendation
[r310-opt2]: R3-10-user-interface.md#2-a-native-interface-for-each-platform
[r310-impl]: R3-10-user-interface.md#implications-for-rustalgia
[r40-hist]: ../../emulators/sony/R1-40-duckstation.md#history-and-maintenance
[r63-net]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-netplay
[r65-sync]: ../../emulators/multi-system/R1-65-delta.md#sync
[hig-a11y]: https://developer.apple.com/design/human-interface-guidelines/accessibility
[apple-direct]: https://developer.apple.com/documentation/uikit/uiaccessibilitytraits/allowsdirectinteraction
[apple-anl]: https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels
[apple-privacy]: https://developer.apple.com/app-store/app-privacy-details/
[apple-arg]: https://developer.apple.com/app-store/review/guidelines/
[apple-manifest]: https://developer.apple.com/documentation/bundleresources/privacy-manifest-files
[apple-reason]: https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api
[apple-api-types]: https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitype
[apple-crash]: https://developer.apple.com/documentation/xcode/acquiring-crash-reports-and-diagnostic-logs
[apple-xcstrings]: https://developer.apple.com/documentation/xcode/localizing-and-varying-text-with-a-string-catalog
[apple-inspector]: https://developer.apple.com/documentation/accessibility/accessibility-inspector
[apple-audit]: https://developer.apple.com/documentation/xcuiautomation/xcuiapplication/performaccessibilityaudit(for:_:)
[apple-audit-types]: https://developer.apple.com/documentation/xcuiautomation/xcuiaccessibilityaudittype
[delta-store]: https://apps.apple.com/us/app/id1048524688
[and-a11y]: https://developer.android.com/guide/topics/ui/accessibility/apps
[and-14]: https://developer.android.com/about/versions/14/features
[and-node]: https://developer.android.com/reference/android/view/accessibility/AccessibilityNodeInfo
[and-l10n]: https://developer.android.com/guide/topics/resources/localization
[and-pseudo]: https://developer.android.com/guide/topics/resources/pseudolocales
[and-a11y-test]: https://developer.android.com/guide/topics/ui/accessibility/testing
[and-vitals]: https://developer.android.com/topic/performance/vitals
[g-colour]: https://support.google.com/accessibility/android/answer/6151850
[play-ds]: https://support.google.com/googleplay/android-developer/answer/10787469
[play-ud]: https://support.google.com/googleplay/android-developer/answer/10144311
[play-fam]: https://support.google.com/googleplay/android-developer/answer/9893335
[play-iarc]: https://support.google.com/googleplay/android-developer/answer/9859655
[play-vitals]: https://support.google.com/googleplay/android-developer/answer/9844486
[dol-play]: https://play.google.com/store/apps/datasafety?id=org.dolphinemu.dolphinemu&hl=en
[pp-play]: https://play.google.com/store/apps/datasafety?id=org.ppsspp.ppsspp&hl=en
[ra-play]: https://play.google.com/store/apps/datasafety?id=com.retroarch&hl=en
[ms-uia]: https://learn.microsoft.com/en-us/windows/win32/winauto/uiauto-uiautomationoverview
[ms-textscale]: https://learn.microsoft.com/en-us/windows/apps/design/input/text-scaling
[ms-pseudo]: https://learn.microsoft.com/en-us/globalization/methodology/pseudolocalization
[ms-a11y-test]: https://learn.microsoft.com/en-us/windows/apps/design/accessibility/accessibility-testing
[xag]: https://learn.microsoft.com/en-us/gaming/accessibility/guidelines
[xag107]: https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/107
[atspi]: https://gitlab.gnome.org/GNOME/at-spi2-core/-/blob/0a784ebd176cab8156a73770de41f76afe5ef2ea/README.md
[portal]: https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.Settings.html
[accesskit]: https://github.com/AccessKit/accesskit/blob/0977e030f2c162d52ec844335a5ea454b2cb4326/README.md#L25-L53
[ra-a11y-set]: https://github.com/libretro/RetroArch/blob/5e6cef9e1f70adaa8711faf0a890b4613e9da378/settings/settings_def_accessibility.h#L11-L28
[ra-msg]: https://github.com/libretro/RetroArch/blob/5e6cef9e1f70adaa8711faf0a890b4613e9da378/intl/msg_hash_us.h
[ra-changes]: https://github.com/libretro/RetroArch/blob/5e6cef9e1f70adaa8711faf0a890b4613e9da378/CHANGES.md
[ra-intl]: https://github.com/libretro/RetroArch/blob/5e6cef9e1f70adaa8711faf0a890b4613e9da378/intl/README.md
[ra-crowdin]: https://github.com/libretro/RetroArch/blob/5e6cef9e1f70adaa8711faf0a890b4613e9da378/intl/crowdin.yaml
[ra-daily]: https://github.com/libretro/RetroArch/blob/5e6cef9e1f70adaa8711faf0a890b4613e9da378/.github/workflows/crowdin-daily.yml
[ra-thumb]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/tasks/task_pl_thumbnail_download.c#L225-L259
[ra-paths]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/file_path_special.h#L49-L56
[ra-ai]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/ai-service.md
[lr-a11y]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/accessibility.md
[lr-a11y-guide]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/retroarch-accessibility-guide.md
[ra-privacy]: https://www.retroarch.com/privacy.html
[pp-en]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/assets/lang/en_US.ini
[pp-he]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/assets/lang/he_IL.ini
[pp-lang-readme]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/assets/lang/README.md
[pp-shaders]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/assets/shaders/defaultshaders.ini
[pp-fonts]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/Common/Render/Text/draw_text_sdl.cpp#L142-L350
[pp-report]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/Core/Reporting.cpp
[pp-privacy]: https://www.ppsspp.org/privacy/
[dol-readme]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Readme.md
[dol-src]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Languages/update-source-strings.sh#L8-L32
[dol-tr]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Languages/update-translated-strings.sh#L3-L10
[dol-po]: https://github.com/dolphin-emu/dolphin/tree/ab643b93f698f8d5b26b491db6e408d83edf33b1/Languages/po
[dol-ar]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Languages/po/ar.po#L1-L22
[dol-settings]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/Core/Config/MainSettings.cpp#L459-L463
[dol-track]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/Core/Config/MainSettings.cpp#L523-L524
[dol-main]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/DolphinQt/Main.cpp#L281-L299
[dol-prompt]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/DolphinQt/QtUtils/AnalyticsPrompt.cpp#L21-L41
[dol-analytics]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/Core/DolphinAnalytics.cpp
[dol-update]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/UICommon/AutoUpdate.cpp#L146-L222
[pcsx2-2]: https://pcsx2.net/blog/2024/pcsx2-2-release
[pcsx2-crowdin]: https://github.com/PCSX2/pcsx2/blob/ea17ec7c262e9102a789b80d27d17973596ff46d/crowdin.yml
[pcsx2-cron]: https://github.com/PCSX2/pcsx2/blob/ea17ec7c262e9102a789b80d27d17973596ff46d/.github/workflows/cron_update_base_translation.yml
[pcsx2-script]: https://github.com/PCSX2/pcsx2/blob/ea17ec7c262e9102a789b80d27d17973596ff46d/.github/workflows/scripts/common/update_base_translation.sh#L7-L13
[az-tx]: https://github.com/azahar-emu/azahar/blob/e1dc327f9cac186b2cf37d6fc9ef59db98613998/.github/workflows/transifex.yml
[az-lang]: https://github.com/azahar-emu/azahar/tree/e1dc327f9cac186b2cf37d6fc9ef59db98613998/dist/languages
[az-readme]: https://github.com/azahar-emu/azahar/blob/e1dc327f9cac186b2cf37d6fc9ef59db98613998/README.md#L93-L98
[az-rel]: https://github.com/azahar-emu/azahar/releases
[mgba-readme]: https://github.com/mgba-emu/mgba/blob/134f58970928c8459f628e931f8ce00e70c4912f/README.md
[mgba-ts]: https://github.com/mgba-emu/mgba/tree/134f58970928c8459f628e931f8ce00e70c4912f/src/platform/qt/ts
[wcag]: https://www.w3.org/TR/WCAG22/
[wcag2ict]: https://www.w3.org/TR/wcag2ict-22/
[gag]: https://gameaccessibilityguidelines.com/full-list/
[gag-speed]: https://gameaccessibilityguidelines.com/include-an-option-to-adjust-the-game-speed/
[gnome-freeze]: https://handbook.gnome.org/release-planning/freezes.html
[weblate-host]: https://weblate.org/en/hosting/
[weblate-proj]: https://docs.weblate.org/en/latest/admin/projects.html
[weblate-fmt]: https://docs.weblate.org/en/latest/formats.html
[weblate-qt]: https://docs.weblate.org/en/latest/formats/qt.html
[crowdin]: https://crowdin.com/page/open-source-project-setup-request
[transifex]: https://www.transifex.com/open-source/
[fluent]: https://projectfluent.org/
[fluent-bundle]: https://docs.rs/fluent-bundle/0.16.0/fluent_bundle/
[icu]: https://docs.rs/icu/2.4.0/icu/
[gettext-sys]: https://docs.rs/gettext-sys/latest/gettext_sys/
[sys-locale]: https://docs.rs/sys-locale/latest/sys_locale/
[fontique]: https://docs.rs/fontique/0.14.0/fontique/
[crates]: https://crates.io/
[gnu-list]: https://www.gnu.org/licenses/license-list.html#Unicodev3
[ofl-faq]: https://openfontlicense.org/ofl-faq/
[cldr]: https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html
[fdroid-af]: https://f-droid.org/docs/Anti-Features/
[rust-meta]: https://doc.rust-lang.org/std/fs/fn.metadata.html
[rust-instant]: https://doc.rust-lang.org/std/time/struct.Instant.html
[rust-hook]: https://doc.rust-lang.org/std/panic/fn.set_hook.html
[eaa]: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32019L0882
[services-dir]: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32006L0123
[gdpr]: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32016R0679
[eprivacy]: https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02002L0058-20091219
[ukgdpr3]: https://www.legislation.gov.uk/eur/2016/679/article/3
[ukgdpr8]: https://www.legislation.gov.uk/eur/2016/679/article/8
[coppa]: https://www.ecfr.gov/api/renderer/v1/content/enhanced/current/title-16?part=312&section=312.2
[cvaa]: https://www.fcc.gov/consumers/guides/21st-century-communications-and-video-accessibility-act-cvaa
[n407]: ../rust-stack/R4-07-ui-toolkits.md
[n410]: ../rust-stack/R4-10-testing.md
