---
title: "iOS: App Store policy and other distribution routes"
roadmap_item: R3-03
status: approved
date: 2026-12-04
---

# iOS: App Store policy and other distribution routes

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [The guidelines an emulator meets](#the-guidelines-an-emulator-meets)
  - [How the rule has moved](#how-the-rule-has-moved)
  - [What reviewed emulator apps show](#what-reviewed-emulator-apps-show)
  - [Payment and the agreement's code rules](#payment-and-the-agreements-code-rules)
  - [Apple's terms and the GPL, re-read](#apples-terms-and-the-gpl-re-read)
  - [Notarization and the EU routes](#notarization-and-the-eu-routes)
  - [Japan, Brazil, the UK, and the US](#japan-brazil-the-uk-and-the-us)
  - [Sideloading, TestFlight, and enterprise certificates](#sideloading-testflight-and-enterprise-certificates)
  - [The account and EU trader status](#the-account-and-eu-trader-status)
  - [Privacy, export, and age ratings](#privacy-export-and-age-ratings)
  - [Review, updates, and removal](#review-updates-and-removal)
  - [Corrections to approved notes](#corrections-to-approved-notes)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. The App Store with interpreters only](#1-the-app-store-with-interpreters-only)
  - [2. An EU, Japanese, and Brazilian marketplace (AltStore PAL)](#2-an-eu-japanese-and-brazilian-marketplace-altstore-pal)
  - [3. Sideloaded builds for advanced users](#3-sideloaded-builds-for-advanced-users)
  - [4. No iOS build until the policy settles](#4-no-ios-build-until-the-policy-settles)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia can reach iPhone and iPad users, and what each route demands and risks;
it is not legal advice, and legal risks are recorded as findings.

Two routes are open to a free, open-source emulator run by one person,
and one interpreter-only build can serve both (inference): the App Store, which has allowed emulators since April 2024
([MacRumors][mr-2024]; secondary)
and lists RetroArch, PPSSPP, Delta, Provenance, Gamma, and Folium, and AltStore PAL, which reaches the European Union,
Japan, and Brazil for the USD 99 membership and a 5% commission that is zero on a free app (calculated).
Sideloading through AltStore Classic or SideStore is the only route with JIT that needs no jailbreak or exploit,
at the cost of a seven-day refresh; Web Distribution, running a marketplace,
and enterprise certificates are out of reach.

Three points matter most to Rustalgia: review is discretionary on intellectual property,
as PPSSPP's removal and its paid twin's refusal show, so an original name, no console marks,
and no catalogue of games are the price of a listing;
[`LICENSE-EXCEPTIONS`][lic-ex] cures Apple's terms for Rustalgia's own code on stores and marketplaces (inference),
but every GPL library in the package needs its holders' matching permission, and non-commercial code cannot ship;
and a listing needs a public seller name, an EU trader declaration, a privacy label,
a privacy manifest where covered interfaces are used, an age rating, and export answers.

The note recommends one interpreter-only build on the App Store and AltStore PAL, free and with no purchases at first,
with a sideloaded JIT variant optional and later, as [`R3-01`][r301] recommends; the owner decides.

## Scope

- Question: by which routes can Rustalgia reach iOS users, and what does each demand and risk?
  Covered: App Review and its emulator rules, Apple's terms as they meet GPL-3.0, alternative distribution in the EU,
  Japan, and Brazil, sideloading, TestFlight, enterprise certificates, the account, trader status, privacy, export,
  age ratings, review, and removal.
  Left to others: execution without JIT ([`R3-01`][r301]); graphics, files,
  and lifecycle ([`R3-02`][ph3]); Android ([`R3-06`][ph3]); privacy
  as a feature ([`R3-11`][ph3]); dependency licences ([`R4-04`][n404]); which systems ship ([`R6-01`][ph6]).
- Versions, read on 2026-12-04: App Review Guidelines of 16 October 2026;
  Developer Program License Agreement (DPLA) of 29 October 2026; Apple Media Services Terms of 14 September 2026;
  Apple's EU terms from 1 October 2026; Japan's changes with iOS 26.2 and Brazil's with iOS 26.5; iOS 27.2 announced,
  not shipped.
  Apple's support pages carry no date; the date read fixes them.
- Sources: the approved notes, linked and not repeated
  ([`R0-03`][r03-apple], [ADR 0003][adr3], [`R0-02`][r02-take], [`R1-92`][r92-store], [`R2-01`][r201-host],
  [`R2-10`][r210-rec], [`R3-01`][r301], the family surveys, and the studies of [Delta][r65-dist], [Provenance][r66-jit],
  and [RetroArch][r63], whose Scopes give tiers and closed parts); then, under [ADR 0006][adr6] and the [register][reg],
  Apple's maker material (other), open-tier prose and pinned files of PPSSPP, RetroArch, and libretro,
  prose of walled Delta and UTM and of AltStore (other), press (secondary), the FSF's blog,
  and court and regulator pages.
  Prose of sources not yet in the register, for which the pull request proposes lines: SideStore's README,
  Signal's blog, KDE Connect's licence file, AltStore's developer site, LWN, and the UK CMA's page.
- Not examined: `faq.deltaemulator.com/llms-full` and `faq.deltaemulator.com/~gitbook`
  (closed in the register);
  PPSSPP's homebrew store; TrollStore and AltJIT, which rely on a bug or a debugger; the EU decision `DMA.100109`,
  the CADE agreement, and Attachment 14's text, which [`R0-03`][r03-out] read.
  Blocked or refused (research log): the commit look-up for `sidestore/sidestore`, so its README is cited unpinned;
  `mobile-shell/mosh`, whose iOS statement is not used; the GNU GPL FAQ
  (HTTP 403),
  so [`R0-03`][r03-apple]'s finding of no FAQ entry on stores stands;
  `https://www.jftc.go.jp/en/about_jftc/index_3_251217.html`, refused, so not linked; a guessed Apple page (404).
  No section of an open file was skipped under the hazard rule; no key, firmware, or game page was met.
- How claims were checked: four evidence gatherers read the notes and sources;
  this writer worked from their reports alone; three independent verifiers who saw only this note tested its claims;
  a fix pass fetched each disputed source again and applied the corrections.
  A claim that restates a note carries that note's markers; nothing was built, run, or submitted to Apple.

## Findings

### What the approved notes already settle

[`R0-03`][r03-apple] records the licence conflict: Exhibit B's non-transferable licence, the Standard EULA,
the FOSS clauses of the DPLA, GNU Go in 2010, VLC in 2011, SameBoy's store reservation,
and that Attachment 14 drops Exhibit B for EU alternative distribution ([`R0-03`][r03-out]).
[ADR 0003][adr3] grants the open section 7 permission in [`LICENSE-EXCEPTIONS`][lic-ex] and leaves the routes here.
[`R2-01`][r201-host] and [`R1-92`][r92-store] record that store builds get no JIT,
and that RetroArch's store build cannot add cores;
[`R3-01`][r301] finds that no Apple-signed build can recompile and recommends interpreters in the store build.
[Delta][r65-store] and [Provenance][r66-jit] show what a store build trims: purchase links by storefront,
systems hidden, and, in an unreleased Provenance change, the JIT entitlement.
[`R1-20`][r20-stores] asks this note to record Apple's actions against PPSSPP,
and [`R0-02`][r02-take] holds iGBA's removal and Adobe's complaint against Delta's icon.

### The guidelines an emulator meets

The rules below are from the [App Review Guidelines][guide] last updated 16 October 2026.

- **Guideline 4.7.**
  Its title names "game emulators", and it lets an app offer software not in its binary: "Additionally,
  retro game console and PC emulator apps can offer to download games.
  You are responsible for all such software offered in your app,
  including ensuring that such software complies with these Guidelines and all applicable laws."
  Guidelines 4.7.1 to 4.7.5 then ask, for software an app offers, privacy compliance, filtering and reporting,
  in-app purchase for sales, no exposure of native interfaces, an index with universal links,
  and an age restriction "based on verified or declared age".
  An emulator that opens only the user's files offers nothing in this sense; a homebrew store, downloadable content,
  or skins catalogue takes on all five duties (inference).
- **No word for emulator internals.**
  The page never says "JIT", "ROM", "BIOS", or "firmware" (searched the raw text for each).
- **Code.**
  Guideline 2.5.2 bars apps that "download, install,
  or execute code which introduces or changes features or functionality of the app, including other apps",
  and 2.5.1 allows public interfaces only.
  So every core is compiled into the app and none is downloaded (inference); [`R3-01`][r301] owns JIT.
- **Hidden features.**
  Guideline 2.5.19, added on 16 October 2026, bars hidden, dormant, or undocumented features:
  "Attempting to hide undocumented features in your app binary, such as through code obfuscation or other methods,
  is grounds for removal of your app from the App Store and termination of your developer account."
  Apple's [news item][news-2026] calls it a restatement of long-standing policy.
  Delta's remote flags ([`R1-65`][r65-tests])
  and its 2023 obfuscation commit ([`R1-65`][r65-store]) are the kind of practice it names
  (inference; whether Delta documents its switches was not checked).
- **Other platforms.**
  Guideline 2.3.10 bars names or imagery of "other mobile platforms or alternative app marketplaces" in an app
  or its metadata, so a store build that points to an AltStore build or an Android version risks refusal (inference).
- **Names and marks.**
  Guideline 4.1(c), added on 13 November 2025 ([news][news-2025b]), says "You cannot use another developer's icon,
  brand, or product name in your app's icon or name, without approval from the developer."
  Apple's [4.1 reference page][guide-41] (undated) adds advice against "references to popular app names
  or trademarked terms in any metadata field", which sits badly with a listing
  that must say what it emulates (inference).
  Guideline 5.2.1 bars third-party trade marks and "copycat representations, names, or metadata".
- **Duplicates.**
  Guideline 4.3(a) treats several bundle identifiers of one app as spam
  and suggests one app with in-app purchase; 4.3(b) refuses apps indistinguishable from those widely available.
- **Content and services.**
  Guideline 5.2.2 asks an app that uses
  or displays content from a third-party service to be "specifically permitted to do
  so under the service's terms of use", with authorisation on request; Apple has applied it to game files (below).
  Guideline 5.2.3 bars facilitating illegal file sharing.

### How the rule has moved

Apple's own April 2024 announcement was not found
(research log: its news feed starts at 2024-12-06, one guessed address failed, and two searches returned only press).
[MacRumors][mr-2024] reported on 17 April 2024 that Apple allowed emulators that load files
when they emulate retro console games, without saying which consoles count (secondary).

| Date | Change | Source |
|---|---|---|
| June 2024 | UTM SE refused: "PC is not a console" (4.7); 2.5.2 for notarization | [MacRumors][mr-utm] (secondary) |
| July 2024 | UTM SE approved after technical changes | [MacRumors][mr-utm] (secondary) |
| 2024-08-01 | 4.7 allows PC emulators to offer games; 4.7, 4.7.2, 4.7.3 added to notarization | [Apple][news-2024] |
| 2025-05-01 | US storefront: links to other ways to pay allowed after a court decision | [Apple][news-2025a] |
| 2025-11-13 | 4.7 reaches HTML5 mini apps; 4.7.2 and 4.7.5 clarified; 4.1(c) added | [Apple][news-2025b] |
| 2026-10-16 | 2.5.19 added; link entitlements consolidated | [Apple][news-2026] |

From April 2024 to October 2026, 30 months, the guidelines changed four times in ways that touch an emulator
(counted from the table), so every rule this note states carries the guidelines' date.

### What reviewed emulator apps show

| App | First release | Version and date | Price | Seller |
|---|---|---|---|---|
| Delta | 2024-04-17 | 2.0.2, 2026-11-23 | free, in-app purchases | individual |
| UTM SE | 2024-04-30 | 5.0.9, 2026-11-20 | free | company |
| Gamma (PS1) | 2024-05-11 | 2.5.0, 2026-11-28 | free, advertising, in-app purchases | company |
| RetroArch | 2024-05-15 | 1.22.2, 2025-11-18 | free | Libretro |
| PPSSPP | 2024-05-15 | 1.20.4, 2026-05-19 | free, in-app purchase | company |
| Folium | 2024-05-31 | 2.2, 2026-10-04 | USD 2.99 | individual |
| Provenance | 2025-01-06 | 3.3.0, 2026-01-29 | free, in-app purchases | individual |

The table is from Apple's [lookup service][lookup] for the US storefront (observed);
the link holds five of the seven identifiers, and Folium's and UTM SE's were looked up the same way.
UTM SE's release date predates its reported refusal; the lookup may date an earlier record (not resolved).

**PPSSPP's removal.**
On 2024-05-30 Apple removed PPSSPP, citing 5.2.2: "The app appears to contain copyrighted video game files,
located in the Homebrew Store", and the message said the specialist "may have used automation"
([PPSSPP, 1.17.2][pp-1172]; [PPSSPP, temporarily down][pp-down]).
The paid Gold app, with the same store, stayed up.
The author removed most homebrew items and the app returned on 2024-06-04 ([`R1-20`][r20-stores]).
The items were freely distributable by the author's account, yet the developer carried the burden of proof
(inference from the posts, guideline 5.2, and DPLA 3.3.4).

**PPSSPP Gold's refusal.**
In November 2024 Apple refused Gold under 4.1, 4.3(a), and 5.2.2:
including "trademarked terms such as 'PSP' in a non-referential way is still not appropriate",
the binary and concept duplicated another app,
and "the app can open video games files without the appropriate authorisation from the right holder"
([PPSSPP, stuck in review][pp-stuck]).
The free app, with the same name pattern and binary, passed in a few hours, and an appeal gave no result (same post).
Gold became a purchase inside the free app ([PPSSPP, iOS changes][pp-changes]), the fix 4.3(a) suggests.
The 5.2.2 reasoning would reach every emulator
if applied generally; Apple applied it to one of two near-twins (inference).

**Naming in live listings.**
PPSSPP ("PSP emulator") and Gamma ("PS 1 Game Emulator") carry a console mark in the app name and are live;
Delta and RetroArch name consoles only in the description, beside a statement of non-affiliation
([lookup][lookup]; observed).
iGBA was removed in April 2024 as an ad-supported copy of GBA4iOS after Apple had approved its function
([MacRumors][mr-igba]; secondary),
enforcement under 4.1 and 5.2 rather than against emulation (inference); [`R0-02`][r02-take] has TechCrunch's account.

**Cores in the binary.**
RetroArch has been on the store since 15 May 2024
([libretro blog][ra-blog]),
and the lookup returns it on the US, German, and Japanese storefronts ([lookup][lookup]; observed).
Its [iOS guide][ra-ios] (unversioned) says "We only include cores we maintain in-house
or whose upstream teams have given us explicit approval to distribute it via marketplaces" and
that JIT is not enabled in the store version; sideloaded builds get more cores and JIT.
UTM SE uses "a threaded interpreter"
([UTM README][utm-readme], at `3d4b8d8`)
and is on the store and on alternative marketplaces, while full UTM needs sideloading ([UTM iOS][utm-ios]).
No Switch emulator by a known project is listed ([`R1-14`][r14-stores]),
and Dolphin-based apps stay off for want of JIT ([`R1-17`][r17-forks]).

### Payment and the agreement's code rules

- **Unlocks and tips.**
  Guideline 3.1.1 requires in-app purchase to unlock features or content, and allows tips through it.
  Guideline 3.2.1(vii) lets a gift between people skip it only if nothing digital is tied to it,
  so a Patreon tier that unlocks a beta needs in-app purchase (inference).
  Outside the US storefront an app may not link to other ways to pay without a link entitlement in named regions
  (3.1.1(a), 3.1.3).
- **What the others sell.**
  Delta sells four supporter purchases from USD 5 to 30 ([listing][delta-us]);
  Gamma sells ad removal at USD 4.99 and tips,
  and shows third-party advertising in its privacy label ([listing][gamma-us]); PPSSPP sells Gold at USD 3.99
  ([listing][ppsspp-us]); Provenance sells Plus from USD 3.99 ([listing][prov-us]) (all observed).
- **Executable code.**
  DPLA section 3.3.1(B): an app "may not download or install executable code",
  while interpreted code may be downloaded if it does not change the app's advertised purpose,
  bypass signing or the sandbox, or create a storefront for other apps ([DPLA][dpla]).
  A game is data run by an interpreter in the app, which fits; a downloadable core or a JIT does not (inference).
  The in-app purchase interface may not add executable code
  (Attachment 2, section 2.4), so a paid tier cannot unlock a downloaded core (inference).
- **Content.**
  DPLA 3.3.4(A)(ii) requires owning or having permission for all content in the app, which binds bundled homebrew,
  artwork, and skins (inference).

### Apple's terms and the GPL, re-read

[`R0-03`][r03-apple] records the conflict; the re-read on 2026-12-04 adds the following.

- **Usage Rules.**
  The [Media Services Terms][amst] (14 September 2026), whose Usage Rules are still section F (observed),
  add to what R0-03 records bans on scraping, analysing, or training AI models on Content,
  and on circumventing its security; Content includes apps.
  Apple is a third-party beneficiary of every app's EULA "and may therefore enforce such agreement".
- **Standard EULA.**
  The [Standard EULA][eula] page lets open-source terms override its copying and modification limits only;
  its sentence barring transfer and redistribution has no exception.
  The copy inside the Media Services Terms adds "except as expressly permitted in this Agreement" (observed),
  and neither exempts open-source licences from the transfer ban.
- **DPLA 5.1.**
  The developer warrants that the app's licence, and any FOSS in it, "will not purport to require Apple
  (or its agents)
  to disclose or make available any of the keys, authorization codes, methods, procedures,
  data or other information related to the Security Solution, digital signing or digital rights management mechanisms",
  and on a conflict Apple may cease distribution at once ([DPLA][dpla]).
  The list tracks GPL-3.0's "Installation Information", "methods, procedures, authorization keys, or other information"
  ([`LICENSE`][lic], lines 310 to 316); Apple gives no reason (inference).
  That duty arises only when a device changes hands with the software
  ([`LICENSE`][lic], lines 318 to 327),
  so a download to a phone the user owns does not meet it ([`R0-03`][r03-user]);
  a reseller who sold iPhones with the app installed would (inference).
- **The FSF's reading.**
  Its [2010 blog post][fsf] says the Usage Rules are imposed "no matter how the software is licensed"
  and are "exactly the kind of 'further restrictions' that are prohibited by the GPL"; the rules still apply
  (inference from the Terms above).
  A holder's permission waives the holder's condition but cannot change Apple's rules (inference).
- **Precedents.**
  When the Wesnoth iPhone port drew an objection in 2010,
  the lead developer said the port acted within the GPL because others could build it from source
  ([LWN][lwn]; secondary): one holder can object whatever the lead intends (inference).
  [Signal][signal] announced in 2016 that GPL-compliant apps "are now explicitly authorized to be distributed through
  the Apple App Store", which confirms from the maker what [`R0-03`][r03-s7] took from a transcription.
  [KDE Connect for iOS][kde] uses a non-assertion instead, naming DPLA 5.1 and warning that Apple may still object.
- **Emulators.**
  PPSSPP's [`LICENSE.TXT`][pp-lic] holds the GPL version 2 text and no store permission
  (searched "apple", "app store", "exception", "additional permission"), which closes a gap R0-03 left.
  RetroArch's App Store packaging list names about 130 cores
  ([update-cores.sh][ra-cores], lines 176 to 310, read for names only),
  among them Genesis Plus GX, PicoDrive, Opera, and Snes9x,
  which libretro's [licence table][lr-lic] marks "Non-commercial"; whether each ships today was not checked.
  Delta's [README][delta-readme] states AGPL-3.0 for its code; the rest is in [`R1-65`][r65-lic].
  No emulator read grants a store permission, so Rustalgia's would be the first found (inference).

What [`LICENSE-EXCEPTIONS`][lic-ex] covers and leaves (inference from its text at commit `6c1a809`):

| Question | Answer |
|---|---|
| Apple's EULA, Usage Rules, signing, and encryption | Covered: "terms of that service, or of the devices it serves" |
| App Store, TestFlight, AltStore PAL, the web | Covered: "application store or a similar distribution service" |
| A self-hosted IPA that users sign | Covered only if AltStore Classic or SideStore counts as a similar service |
| A fork or another conveyor | Covered, unlike SameBoy's reservation |
| GPL code of other holders in the package | Not covered unless they grant the same |
| Non-commercial code | Not curable; GPL-3.0 cannot take it in, and ADR 0006 closes it |
| Apple's Usage Rules on users | Unchanged; users keep GPL rights through the published source |
| Installation Information against DPLA 5.1 | Not named; a reseller case is unclear |
| Recipients who choose a later GPL version | Not stated |

### Notarization and the EU routes

- **Fees.**
  Apple's unified EU terms took effect on 1 October 2026 ([Apple, EU][eu]).
  "The Core Technology Fee ... has been replaced by the Core Technology Commission,
  a simple 5% commission on digital transactions in apps distributed outside the App Store",
  charged on sales in the app, sales needed to access it, and sales within seven days of a link out.
  Apple's fee-waiver page still names the old fee ([waiver][waiver]; observed).
  A free app with no sales owes 5% of zero (calculated); the page does not mention donations
  (searched "donat" and "tip").
- **Notarization.**
  It is "a baseline review that applies to all apps, regardless of their distribution channel", automated and human,
  against a subset of the guidelines.
  Under its security heading, apps "cannot download executable code, read outside of the container,
  or direct users to lower the security on their system or device" ([Apple, EU][eu]).
  Apple encrypts and signs every such app, checks the source at install, and can stop a known-malware app.
- **Which guidelines bind it.**
  The [guidelines][guide] mark items that apply to notarization with an "ASR & NR" icon: among them 2.5.1, 2.5.2,
  2.5.19, 4.1(b) on impersonation, 4.3(a) on duplicate bundle identifiers,
  4.7 with its paragraph letting emulators offer games, 4.7.2, 4.7.3, 4.7.5, 5.2.4(a), and 5.2.5
  (observed in the markup), as Apple's [2024 news][news-2024] said for 4.7.
  Unmarked are 2.2, 3.1, 4.1(a) and (c), 4.3(b), 4.7.1, 4.7.4, and 5.2.1 to 5.2.3 (observed).
  A marketplace build escapes the trade-mark name rule, the copycat and saturation rules, payment,
  and third-party content, but not the bans on impersonation, duplicate identifiers, and downloaded code,
  or the age mechanism for offered software (inference).
- **AltStore PAL.**
  A developer adds a marketplace in App Store Connect with a token from it, as Account Holder or Admin;
  no page read limits this to organisations ([App Store Connect][asc-amp]; [Apple, EU][eu]).
  [AltStore's developer site][alt-dev] lists for PAL: notarization, no JIT, a paid account,
  the 5% commission and 0% for AltStore ([fees][alt-fees]), apps that never expire, and all entitlements.
  The developer notarizes, fetches the package through AltStore's interface, hosts it, and publishes a "source" file,
  so bandwidth is the developer's (inference).
  The [PAL guidelines][alt-guide] (5 March 2025) require Apple's notarization rules
  and "all necessary intellectual property rights, licenses, and permissions", and let AltStore block an app.
  PAL is offered in the European Union, Japan, and Brazil ([AltStore][alt]).
- **Out of reach.**
  Web Distribution needs "your organization" to meet one financial or standing test, among them a fee-waiver non-profit,
  a credit score, a listing, funding, a USD 1,000,000 letter of credit, or an audit
  ([Web Distribution][web-dist]; [marketplace operation][amp-op]); running a marketplace needs the same.
  An individual owner without these can use neither (inference; [`R0-03`][r03-out] agrees).
- **Coming.** iOS 27.2 is announced to add an in-app start for web downloads and 90 days of use
  while travelling outside the EU ([Apple, EU][eu]; future tense on the day read).

### Japan, Brazil, the UK, and the US

- **Japan.** iOS 26.2 brought marketplaces, alternative payments,
  and browser engines under the Mobile Software Competition Act,
  with the same notarization bar on downloaded code and a 5% commission, and no Web Distribution
  ([Apple, Japan][japan]; searched for "Web Distribution").
  JIT is granted to alternative browser engines there too, as [`R2-01`][r201-host] now records.
- **Brazil.** iOS 26.5 brought marketplaces after an agreement with the regulator CADE,
  with the same commission and no Web Distribution ([Apple, Brazil][brazil]).
- **United Kingdom.**
  The [CMA][cma] designated Apple with strategic market status on 22 October 2025; its programme
  (updated 20 October 2026)
  covers review commitments, steering, and NFC, and names no alternative store or sideloading
  (searched "sideload", "alternative app store", "web distribution").
- **United States.**
  The Ninth Circuit affirmed Apple's civil contempt over in-app links on 11 December 2025
  ([opinion][ca9], staff summary; secondary),
  and the [Supreme Court][scotus] granted review limited to one question, with argument set for 11 January 2027.
- Neither the UK nor the US opens an install route as of 2026-12-04; both concern payment and links,
  which change nothing for a free app (inference).
  The EU's fine of EUR 500 million on Apple's steering rules
  ([MacRumors][mr-dma]; secondary) is not shown by anything read to be closed by the 2026 terms.

### Sideloading, TestFlight, and enterprise certificates

- **Free signing.**
  A free Personal Team installs up to 3 apps on a device, with profiles
  that "expire 7 days from issuance" ([memberships][members]).
  The paid membership is USD 99 a year ([program][program])
  and allows Ad Hoc installs on 100 registered devices per product family ([devices][devices]),
  a channel for a known circle (inference).
- **AltStore Classic.**
  Worldwide, no notarization, no paid account, JIT available, limited entitlements, a refresh every 7 days,
  3 apps at a time, and a helper on macOS 11 or Windows 10
  ([AltStore developers][alt-dev]; [AltStore][alt]), the Personal Team limits (inference).
- **SideStore.**
  An AGPL-3.0 fork of AltStore for iOS 14 or later that re-signs apps "with your personal development certificate"
  and installs them untethered through an on-device VPN tunnel, with a plain Apple ID
  ([SideStore README][sidestore], default branch; commit look-up refused; observed).
  It rests on Apple keeping free signing and that tunnel (inference);
  [`R2-01`][r201-host] records that StikDebug's JIT method changed at iOS 26, and [`R3-01`][r301] owns it.
- **TestFlight.**
  Up to 10,000 external testers; the first build to a group is reviewed; builds expire after 90 days
  ([TestFlight][tf]; [overview][tf-help]).
  Guideline 2.2 bars giving TestFlight access "in exchange for compensation of any kind,
  including as a reward for crowd-sourced funding" ([guidelines][guide]),
  so a supporter beta cannot run there (inference); Delta's Patreon beta comes "via AltStore PAL or AltStore Classic"
  ([Delta FAQ][delta-patreon]).
- **Enterprise.**
  The [Enterprise Program][enterprise]
  (USD 299 a year) needs 100 employees and a legal entity, and serves "proprietary, in-house apps for internal use".
  Rustalgia fails every test, and a public emulator on such a certificate would breach it (inference).
  That Apple has revoked certificates used this way is from memory and was not checked.

### The account and EU trader status

- **Enrolment.**
  An individual uses a legal name, and "Your name will be displayed as the seller name of your apps on the App Store";
  an organisation must be a legal entity with a D-U-N-S Number, its own domain, and a website,
  and trade names are refused ([enrol][enrol]; [D-U-N-S][duns]).
  The fee waiver excludes individuals and anyone selling digital goods ([waiver][waiver]).
- **Lapse and transfer.**
  An expired membership removes the apps from sale; renewal restores free apps within 24 hours ([renewal][renewal]).
  An app can move to another account with its reviews, identifier, and users ([transfer][transfer]),
  so an owner can start as an individual and move to an organisation later (inference).
  Guideline 5.6 lets Apple terminate an account for conduct, and 5.6.2 requires accurate details.
- **Trader status.**
  Apple says the Digital Services Act requires it to publish a trader's "address, phone number,
  and email address" on EU product pages, verified; every developer must declare a status, settable per app
  ([DSA page][dsa]; secondary for the law).
  Apple cannot decide it for the developer; its factors are revenue, commercial practice, VAT, and trade,
  and "if you're a hobbyist and you developed your app with no intention of commercializing it,
  you may not be considered a trader."
  A non-trader's EU customers are told consumer-protection rights do not apply.
  Since 2025-02-17 apps without a status are removed from EU storefronts ([upcoming requirements][upcoming]).
  Distribution only outside the App Store in the EU is not trading on the App Store ([DSA page][dsa]).
- **Practice.**
  Delta's German page shows trader status declared, with an individual as seller
  ([listing][delta-de]; observed; contact details not recorded).
  Provenance's German page shows none declared while it sells Plus
  ([listing][prov-de]; observed), a listed trader factor (inference).
- A free app with no purchases is the case Apple describes as likely non-trader;
  an owner who declares trader status publishes a postal address or box, a phone, and an email (inference).

### Privacy, export, and age ratings

- **Privacy.**
  Every app needs a privacy policy link (guideline 5.1.1(i)).
  The [privacy label][privacy] covers data the developer
  or "third-party partners whose code you integrate" send off the device, and can be changed without an update.
  Delta shows "Data Not Collected", and its sync goes to the user's own cloud
  ([listing][delta-us]; [`R1-65`][r65-dist]);
  Provenance shows purchase data used for analytics ([listing][prov-de]) (both observed).
- **Privacy manifest.**
  An app or SDK "can contain" a [manifest][manifest] that records data and "required reason" interfaces;
  the bundle of each executable or dynamic library that uses a required reason interface needs one, and "Starting May 1,
  2024, apps that don't describe their use of required reason API in their privacy manifest file aren't accepted by App
  Store Connect" ([required reasons][reqreason]).
  The covered categories are file timestamps, boot time, disk space, active keyboards, and user defaults
  ([Apple's page of covered API categories][api-cats]; observed).
  Rust's monotonic clock on Apple systems uses a call not in that list
  ([Instant][rust-instant], std 1.100.1);
  file metadata reached through the standard library would need the file-timestamp reasons
  (inference; that the standard library reaches the covered call is from memory).
  One statically linked binary needs one manifest, if it uses a covered interface (inference).
  SDL and libretro are not on Apple's [list of SDKs][sdk-list] that need signatures (searched).
- **Export.**
  An app uploaded to Apple, which goes to a US server,
  and distributed outside the US or Canada is subject to US export law "regardless of where your legal entity is based";
  encryption through the system's HTTPS stack is typically exempt from documents, "proprietary encryption is not",
  and exempt use may still need a year-end report ([export][export]).
  A bundled Rust TLS library is encryption the app contains (inference);
  whether open-source encryption is excluded under US rules is from memory and not checked.
- **Age ratings.**
  Ratings are 4+, 9+, 13+, 16+, 18+, or Unrated, and an Unrated app cannot be on the App Store
  ([age ratings][ages]); answers to the new questions were due by 2026-01-31 ([upcoming requirements][upcoming]).
  Delta is 4+, Provenance 9+ for mild cartoon violence, and RetroArch 9+ for mild cartoon violence and mild crude humour
  ([lookup][lookup]; observed);
  no source says why, and a rating describes the app rather than the games loaded (inference).

### Review, updates, and removal

- **Speed and appeal.**
  "App Review works around the clock,
  typically reviewing at least 50% of submissions in less than 24 hours and 90% in less than 48 hours"
  ([App Review][review]).
  One appeal is allowed per rejection, and expedited review exists for critical fixes.
  Bug fixes are not delayed for guideline problems "except for those related to legal
  or safety issues" ([guidelines][guide]), and emulator refusals have cited 5.2 (inference).
- **Forced work.**
  Since 2026-04-28 uploads must use Xcode 26 and the iOS 26 SDK; the earlier floors listed came in April 2021 to 2024,
  with none listed for 2025 ([upcoming requirements][upcoming]), so the floor moves about once a year (inference).
- **Cadence in practice.**
  Provenance shipped twelve store versions in about 13 months and none in the 10 months since ([listing][prov-de]);
  RetroArch's store version is over a year old ([lookup][lookup]); Delta's notes record fixes for iOS 16 to 27
  ([Delta release notes][delta-rn]) (all observed).
  Both apps keep a beta channel beside the store (inference from [`R1-65`][r65-dist] and [`R1-66`][r66-ios]).
- **Removal.**
  The grounds found are copycat names, spam, trade marks, third-party content, offered software, conduct,
  missing EU trader status, and a lapsed membership (sections above).
  No note records a console maker acting against an App Store listing
  (searched [`R0-02`][r02-take], [`R1-20`][r20-legal], [`R1-65`][r65-store], [`R1-66`][r66-jit]).

### Corrections to approved notes

- [`R1-65`][r65-dist] and [`R1-92`][r92-store] say Delta is on the App Store outside the EU only.
  On 2026-12-04 the lookup returns it on the German, French, and Italian storefronts, with trader status declared
  ([listing][delta-de]; observed), while its [FAQ][delta-get] still says "App Store (Outside EU)".

## Options and trade-offs

The first three routes can be combined; the fourth is a choice of timing.
Every route assumes the interpreter-first execution [`R2-01`][r201-host] recommends.

### 1. The App Store with interpreters only

- **What:** one free app worldwide, every core compiled in, no JIT, no catalogue of games or homebrew,
  an original name and icon, consoles named only in the description beside a non-affiliation statement.
- **Costs:** USD 99 a year; the owner's legal name as seller unless an organisation is formed;
  Apple's Usage Rules over every copy,
  cured for Rustalgia's code by [`LICENSE-EXCEPTIONS`][lic-ex] but not for others' GPL code;
  discretionary refusals under 4.1 and 5.2.2, as PPSSPP met; JIT-only systems left out;
  the yearly SDK floor and review time on every release.
- **Gains:** the widest reach, ordinary installs and updates, and the review that PPSSPP, RetroArch, Delta,
  and Provenance pass; the same interpreter-only cores can serve route 2 (inference).
- **Used by:** App Store builds without JIT from RetroArch, Delta, Folium, UTM SE, PPSSPP, and Gamma,
  the last two keeping a homebrew store or a console mark in the name;
  Provenance's store build ships one core that needs JIT ([`R1-66`][r66-jit]).

### 2. An EU, Japanese, and Brazilian marketplace (AltStore PAL)

- **What:** the same interpreter-only cores, notarized and published as a self-hosted AltStore source.
- **Costs:** the same account; notarization's bar on downloaded code; no JIT
  ([AltStore developers][alt-dev]);
  the 5% commission on any sale, hosting the package, and AltStore's right to block; three regions only.
- **Gains:** escapes 4.1(a) and (c), 4.3(b), payment (3.1), and third-party content
  (5.2.1 to 5.2.3),
  though 4.1(b) on impersonation and 4.3(a) on duplicates still apply
  ([guidelines][guide]; observed);
  Exhibit B falls away ([`R0-03`][r03-out]); a supporter beta is possible where TestFlight bars one, as Delta's
  ([Delta FAQ][delta-patreon]); no EU trader declaration on the App Store for apps shipped only here.
- **Used by:** Delta (AltStore PAL); UTM SE (alternative marketplaces, not named; [UTM iOS][utm-ios]).

### 3. Sideloaded builds for advanced users

- **What:** a build users sign with their own certificate through AltStore Classic or SideStore,
  with JIT where a debugger-based enabler allows it.
- **Costs:** a refresh every seven days, three apps per device, a computer or an on-device VPN tunnel,
  methods that change with iOS releases, and no help from Apple; a store build may not mention it (2.3.10);
  a self-hosted package is covered by the licence permission only if these count
  as a similar distribution service (inference).
- **Gains:** JIT and systems that the store cannot carry; no review; no account for the user beyond a free one.
- **Used by:** Provenance's sideloaded builds
  (a separate JIT variant is unreleased, [`R1-66`][r66-jit]), RetroArch's sideloaded build, full UTM, and Delta's beta.

### 4. No iOS build until the policy settles

- **What:** ship Android and desktop first and revisit iOS later.
- **Costs:** leaves out every iPhone and iPad user; the policy has not settled, with four changes in 30 months,
  so there is no clear point to wait for (inference).
- **Gains:** no account, no review, no trader decision, and no licence exposure until later.
- **Used by:** no studied project states it as a policy;
  [`R1-92`][r92-store] finds no iOS frontend among the six Rust emulators, and mGBA, PCSX2, Mesen, jgenesis,
  and BizHawk have no Android build either.

### Recommendation

The evidence favours routes 1 and 2 together, from one set of interpreter-only cores in two shells,
with route 3 left optional and later, as [`R3-01`'s recommendation][r301-rec] has it,
with [`R5-07`][ph5] measuring which systems need JIT; the owner decides.
The code rules for review and notarization are the same, so only the shell differs, as in Delta's store and PAL kinds
([`R1-65`][r65-dist]; inference);
PAL removes the trade-mark and third-party-content grounds
(4.1(c), 5.2.2)
of PPSSPP Gold's refusal, though not 4.3(a), in three regions (inference);
and waiting gains nothing while the rules keep moving.
The licence permission must cover the App Store and PAL, which its text does (inference),
and the project must set up an account, a trader declaration, and the privacy, rating,
and export answers listed under Implications.

## Implications for Rustalgia

- The core contract's capability table ([`R2-10`][r210-rec]) gains a channel field:
  each core declares whether it needs JIT, and a build leaves out what its channel cannot carry,
  decided at build time as [Provenance][r66-impl] recommends and [`R3-01`][r301] plans.
  This feeds [`R4-08`][n408].
- Set-up for the owner to decide, from the account and privacy findings: one paid individual membership,
  movable to an organisation later; a non-trader declaration while the app is free and sells nothing; a privacy policy,
  a "Data Not Collected" label, and a privacy manifest if a covered interface is used; honest age-rating answers;
  and export answers that rest on the system's HTTPS stack.
- R0-03's follow-ups become release requirements: an About screen with the legal notices, the licence text,
  and a notice file, and a source archive of the exact commit beside each store build ([`R0-03`][r03-impl]); and,
  from its [Open questions][r03-open], a trade-mark search before any listing.
  This note adds a licence report of every core in the package and its holders' permissions ([`R4-04`][n404]),
  and the owner's choice on a sentence in [`LICENSE-EXCEPTIONS`][lic-ex]
  that it does not require disclosing Apple's signing keys or methods (DPLA 5.1), as KDE names it.
- [`R6-01`][ph6] weighs each system by channel: a system that needs JIT reaches iOS only by sideloading,
  and a system whose name must appear in metadata carries the 4.1 risk PPSSPP met.
- An ADR on distribution records the routes, the account type, trader status, the no-purchases stance,
  and the store-shell rules: original name and icon, no catalogue, no hidden or remote features (2.5.19),
  no mention of other routes in the store build (2.3.10).
- [`R3-11`][ph3] takes privacy as a requirement: nothing sent off the device by default,
  cloud sync to the user's own account,
  and achievements and other HTTP services over the system's HTTPS stack to keep the export case simple
  ([`R2-14`][r214]); encrypted netplay, over QUIC or end to end, would bring encryption into the app and change the
  export answer ([`R2-09`][r209]; inference).
- [`R3-06`][ph3] can reuse the permission analysis; Apple's EU, Japan,
  and Brazil pages and the guidelines are re-read before each submission, since every fact here carries a date.

## Open questions

- Will App Review accept a Rustalgia build, and under which names?
  Only a submission can answer it, after a build exists in phase 5 ([`R5-01`][ph5]).
- Will the US link rules change after the Supreme Court hears Apple's petition against Epic Games
  (No. 25-1311) on 11 January 2027?
  The ruling answers it.
- Will iOS 27.2 ship the travel and in-app web-install changes as announced?
  Its release answers it.

## Sources

Every outside source was read on 2026-12-04; a date or commit beside it fixes its version.
The approved notes and repository files were read at commit `2925a48` of `main`.

- Notes and files of this repository: [`R0-02`][r02-take], [`R0-03`][r03-apple], [`R1-14`][r14-stores],
  [`R1-17`][r17-forks], [`R1-20`][r20-stores], [`R1-63`][r63], [`R1-65`][r65-dist], [`R1-66`][r66-jit],
  [`R1-92`][r92-store], [`R2-01`][r201-host], [`R2-09`][r209], [`R2-10`][r210-rec], [`R2-14`][r214], [`R3-01`][r301];
  [ADR 0003][adr3]; [`LICENSE`][lic] and [`LICENSE-EXCEPTIONS`][lic-ex] at commit `6c1a809`.
- Apple, guidelines and agreements: [App Review Guidelines][guide]
  (16 October 2026);
  [4.1 reference][guide-41] (undated); [DPLA][dpla] (29 October 2026); [Media Services Terms][amst]
  (14 September 2026);
  [Standard EULA][eula] (undated); news of [2024-08-01][news-2024], [2025-05-01][news-2025a], [2025-11-13][news-2025b],
  and [2026-10-16][news-2026]; [upcoming requirements][upcoming] (to 2026-09-09).
- Apple, distribution: [EU][eu], [Web Distribution][web-dist], [marketplace operation][amp-op],
  [marketplace distribution][asc-amp], [Japan][japan] (iOS 26.2), [Brazil][brazil]
  (iOS 26.5),
  [TestFlight][tf], [TestFlight overview][tf-help], [memberships][members], [program][program], [devices][devices],
  [Enterprise][enterprise], [enrolment][enrol], [D-U-N-S][duns], [fee waiver][waiver], [renewal][renewal],
  [app transfer][transfer], [DSA traders][dsa], [App Review][review]; all undated.
- Apple, privacy and ratings: [privacy details][privacy], [privacy manifest][manifest], [required reasons][reqreason],
  [covered API categories][api-cats], [SDK requirements][sdk-list], [export][export], [age ratings][ages]; undated.
- App Store records: [lookup][lookup]; listings of Delta ([US][delta-us], [DE][delta-de]), Provenance
  ([US][prov-us], [DE][prov-de]), [PPSSPP][ppsspp-us], and [Gamma][gamma-us].
- Projects: PPSSPP news ([down][pp-down], [1.17.2][pp-1172], [review][pp-stuck], [iOS changes][pp-changes])
  and [`LICENSE.TXT`][pp-lic] at `35d5a3a`; libretro's [blog][ra-blog] (2024-05-15), [iOS guide][ra-ios] (unversioned),
  [licence table][lr-lic] at `f25e7dd`, and RetroArch's [update-cores.sh][ra-cores] at `321fc95`;
  Delta's [README][delta-readme] at `8d76891`, [FAQ][delta-get], [Patreon benefits][delta-patreon],
  and [release notes][delta-rn]; [AltStore][alt], [developers][alt-dev], [fees][alt-fees],
  and [PAL guidelines][alt-guide] (5 March 2025); [SideStore README][sidestore]
  (default branch; commit look-up refused);
  [UTM README][utm-readme] at `3d4b8d8`; [UTM iOS][utm-ios]; [Signal][signal]
  (13 June 2016); [KDE Connect licence][kde] at `2dd884e`; [Rust Instant][rust-instant] (std 1.100.1).
- Law, policy, and press: [FSF blog][fsf] (26 May 2010); [CMA][cma] (20 October 2026); [Ninth Circuit][ca9]
  (11 December 2025);
  [Supreme Court docket][scotus]; [LWN][lwn]
  (21 July 2010); MacRumors on [iGBA][mr-igba], [emulators][mr-2024], [UTM SE][mr-utm], and [the DMA fine][mr-dma].

[adr3]: ../../../adr/0003-permit-conveying-through-app-stores.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[lic]: ../../../../LICENSE
[lic-ex]: ../../../../LICENSE-EXCEPTIONS
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r02-take]: ../policy/R0-02-legal-baseline.md#takedown-and-enforcement-history
[r03-apple]: ../policy/R0-03-licence-strategy.md#apples-app-store
[r03-out]: ../policy/R0-03-licence-strategy.md#apple-outside-the-app-store
[r03-user]: ../policy/R0-03-licence-strategy.md#the-user-product-clause
[r03-s7]: ../policy/R0-03-licence-strategy.md#additional-permissions-and-terms-under-section-7
[r03-impl]: ../policy/R0-03-licence-strategy.md#implications-for-rustalgia
[r03-open]: ../policy/R0-03-licence-strategy.md#open-questions
[r14-stores]: ../systems/nintendo/R1-14-nintendo-switch-family.md#stores-and-distribution
[r17-forks]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphins-forks-and-ports
[r20-stores]: ../systems/sony/R1-20-psp-and-vita-family.md#frontends-and-stores
[r20-legal]: ../systems/sony/R1-20-psp-and-vita-family.md#legal-exposure
[r63]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md
[r65-dist]: ../../emulators/multi-system/R1-65-delta.md#distribution-and-build-variants
[r65-store]: ../../emulators/multi-system/R1-65-delta.md#store-rules-as-a-design-constraint
[r65-tests]: ../../emulators/multi-system/R1-65-delta.md#tests-and-the-quality-process
[r65-lic]: ../../emulators/multi-system/R1-65-delta.md#licence-position
[r66-jit]: ../../emulators/multi-system/R1-66-provenance.md#jit-and-the-store-build
[r66-ios]: ../../emulators/multi-system/R1-66-provenance.md#what-ios-and-tvos-impose
[r66-impl]: ../../emulators/multi-system/R1-66-provenance.md#implications-for-rustalgia
[r92-store]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r201-host]: ../techniques/R2-01-cpu-execution.md#host-rules-for-generated-code
[r209]: ../techniques/R2-09-netplay.md#implications-for-rustalgia
[r210-rec]: ../techniques/R2-10-core-and-frontend.md#recommendation
[r214]: ../techniques/R2-14-debugging-and-tools.md#achievements-rcheevos-and-what-a-host-supplies
[r301]: R3-01-ios-execution.md
[r301-rec]: R3-01-ios-execution.md#recommendation
[guide]: https://developer.apple.com/app-store/review/guidelines/
[guide-41]: https://developer.apple.com/help/app-review/guideline-reference/4-1-prevent-copycat-rejection
[news-2024]: https://developer.apple.com/news/?id=ty0avr2s
[news-2025a]: https://developer.apple.com/news/?id=9txfddzf
[news-2025b]: https://developer.apple.com/news/?id=ey6d8onl
[news-2026]: https://developer.apple.com/news/?id=92th7e5i
[upcoming]: https://developer.apple.com/news/upcoming-requirements/
[dpla]: https://developer.apple.com/support/terms/apple-developer-program-license-agreement/
[amst]: https://www.apple.com/legal/internet-services/itunes/us/terms.html
[eula]: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
[eu]: https://developer.apple.com/support/dma-and-apps-in-the-eu/
[web-dist]: https://developer.apple.com/support/web-distribution-eu/
[amp-op]: https://developer.apple.com/support/alternative-app-marketplace-in-the-eu/
[asc-amp]: https://developer.apple.com/help/app-store-connect/managing-alternative-distribution/manage-distribution-on-an-alternative-app-marketplace
[japan]: https://developer.apple.com/support/app-distribution-in-japan/
[brazil]: https://developer.apple.com/support/app-distribution-in-brazil/
[tf]: https://developer.apple.com/testflight/
[tf-help]: https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview
[members]: https://developer.apple.com/help/account/basics/about-your-developer-account
[program]: https://developer.apple.com/programs/
[devices]: https://developer.apple.com/help/account/devices/devices-overview
[enterprise]: https://developer.apple.com/programs/enterprise/
[enrol]: https://developer.apple.com/programs/enroll/
[duns]: https://developer.apple.com/support/D-U-N-S/
[waiver]: https://developer.apple.com/support/membership-fee-waiver/
[renewal]: https://developer.apple.com/support/renewal/
[transfer]: https://developer.apple.com/help/app-store-connect/transfer-an-app/overview-of-app-transfer/
[dsa]: https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/
[review]: https://developer.apple.com/distribute/app-review/
[privacy]: https://developer.apple.com/app-store/app-privacy-details/
[manifest]: https://developer.apple.com/documentation/bundleresources/privacy-manifest-files
[reqreason]: https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api
[api-cats]: https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitype
[sdk-list]: https://developer.apple.com/support/third-party-SDK-requirements/
[export]: https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations
[ages]: https://developer.apple.com/help/app-store-connect/reference/age-ratings-values-and-definitions/
[lookup]: https://itunes.apple.com/lookup?id=1048524688,6499539433,6496972903,1596862805,6499106870&country=us
[delta-us]: https://apps.apple.com/us/app/id1048524688
[delta-de]: https://apps.apple.com/de/app/id1048524688
[prov-us]: https://apps.apple.com/us/app/id1596862805
[prov-de]: https://apps.apple.com/de/app/id1596862805
[ppsspp-us]: https://apps.apple.com/us/app/id6496972903
[gamma-us]: https://apps.apple.com/us/app/id6499106870
[pp-down]: https://www.ppsspp.org/news/temporarily-down-ios/
[pp-1172]: https://www.ppsspp.org/news/ppsspp-ios-1.17.2/
[pp-stuck]: https://www.ppsspp.org/news/stuck-in-app-store-review/
[pp-changes]: https://www.ppsspp.org/news/ios-changes/
[pp-lic]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/LICENSE.TXT
[ra-blog]: https://www.libretro.com/index.php/retroarch-on-apple-app-store/
[ra-ios]: https://docs.libretro.com/guides/install-ios/
[ra-cores]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/pkg/apple/update-cores.sh#L176-L310
[lr-lic]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/development/licenses.md
[delta-readme]: https://github.com/rileytestut/Delta/blob/8d768919b1fb6bf99ec2899b6e8e0146a8268637/README.md
[delta-get]: https://faq.deltaemulator.com/getting-started/get-delta.md
[delta-patreon]: https://faq.deltaemulator.com/getting-started/access-patreon-benefits.md
[delta-rn]: https://faq.deltaemulator.com/release-notes.md
[alt]: https://altstore.io/
[alt-dev]: https://developer.altstore.io/
[alt-fees]: https://faq.altstore.io/developers/fees
[alt-guide]: https://altstore.io/app-guidelines.html
[sidestore]: https://github.com/SideStore/SideStore/blob/HEAD/README.md
[utm-readme]: https://github.com/utmapp/UTM/blob/3d4b8d8cb1ce93a8b1a9610695c12487685f0c15/README.md
[utm-ios]: https://docs.getutm.app/installation/ios/
[signal]: https://signal.org/blog/license-update/
[kde]: https://invent.kde.org/network/kdeconnect-ios/-/blob/2dd884ed76164fb99e5f9cc54bb2df0c5ef28856/License.md
[rust-instant]: https://doc.rust-lang.org/std/time/struct.Instant.html
[fsf]: https://www.fsf.org/blogs/licensing/more-about-the-app-store-gpl-enforcement
[lwn]: https://lwn.net/Articles/396535/
[cma]: https://www.gov.uk/guidance/the-cmas-programme-of-work-across-mobile-platforms
[ca9]: https://cdn.ca9.uscourts.gov/datastore/opinions/2025/12/11/25-2935.pdf
[scotus]: https://www.supremecourt.gov/docket/docketfiles/html/public/25-1311.html
[mr-igba]: https://www.macrumors.com/2024/04/15/apple-further-explains-igba-removal/
[mr-2024]: https://www.macrumors.com/2024/04/17/what-to-know-about-iphone-app-store-emulators/
[mr-utm]: https://www.macrumors.com/2024/07/15/apple-approves-first-retro-pc-emulator-ios/
[mr-dma]: https://www.macrumors.com/2025/04/23/apple-breach-digital-markets-act-eu/
[n404]: ../rust-stack/R4-04-rust-with-c-and-cpp.md
[n408]: ../rust-stack/R4-08-recompilation-in-rust.md
