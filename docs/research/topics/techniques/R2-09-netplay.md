---
title: Netplay and local multiplayer links
roadmap_item: R2-09
status: approved
date: 2026-12-03
---

# Netplay and local multiplayer links

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the notes already record](#what-the-notes-already-record)
  - [Lockstep and host-authoritative input](#lockstep-and-host-authoritative-input)
  - [Rollback: the libraries and what they ask](#rollback-the-libraries-and-what-they-ask)
  - [What rollback costs](#what-rollback-costs)
  - [Desyncs, handshakes, and spectators](#desyncs-handshakes-and-spectators)
  - [Link hardware and its timing](#link-hardware-and-its-timing)
  - [Links between instances in one process](#links-between-instances-in-one-process)
  - [Transport, discovery, and NAT](#transport-discovery-and-nat)
  - [Mobile hosts](#mobile-hosts)
  - [Untrusted input from peers](#untrusted-input-from-peers)
- [Options and trade-offs](#options-and-trade-offs)
  - [Lockstep with input delay](#lockstep-with-input-delay)
  - [Rollback with prediction](#rollback-with-prediction)
  - [Host-authoritative streaming of state](#host-authoritative-streaming-of-state)
  - [Links emulated between instances in one process first](#links-emulated-between-instances-in-one-process-first)
  - [Real-time link traffic over a network](#real-time-link-traffic-over-a-network)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should offer play over a network and emulated link cables,
and what the core has to guarantee for them.

The evidence favours running every console of a session on every peer
and sending only inputs through one rollback library,
whose prediction window set to zero gives lockstep with input delay;
linked consoles run as several cores in one process, stepped together in short slices,
so a link cable never crosses the network and netplay of a link-cable game carries inputs only,
as Dolphin does with its integrated Game Boy Advance.
The owner decides.

The core has to meet R2-08's guarantees from the first system, state owned by value,
a frame that can run without output, and no host time, randomness, or thread timing in emulated results,
so that rollback is a frontend feature.
A detected desync has to be repaired by sending the host's state, which neither GGPO nor GGRS does,
and on phones suspended hosts, carrier NAT, and local-network permissions make a relay and a vanished peer normal cases,
not errors.

## Scope

- Question: how should Rustalgia offer online play and emulated link cables, and what must the core guarantee for them?
  Researched on 2026-12-03.
  Left to other items: the core interface ([`R2-10`][ph2]), pacing
  and dynamic rate control ([`R2-07`][ph2]), firmware ([`R2-12`][ph2]), input devices ([`R2-13`][ph2]),
  the host platforms ([`R3-01` to `R3-12`][ph3]), Rust crates ([`R4-13`][n413]),
  and the cross-host replay test ([`R5-06`][ph5]).
- Built on, by link and not repeated: [`R2-08`][r08] for state capture and determinism;
  the emulator studies [`R1-30`][n30], [`R1-32`][n32-other], [`R1-34`][n34-wl], [`R1-35`][n35], [`R1-36`][n36-rooms],
  [`R1-41`][n41-time], [`R1-51`][n51], [`R1-52`][n52-state], [`R1-53`][n53-state], [`R1-61`][n61-state],
  [`R1-63`][n63-net], [`R1-64`][n64], [`R1-65`][n65-mp], and [`R1-67`][n67-gopher]; the surveys [`R1-04`][p04-online],
  [`R1-11`][f11], [`R1-12`][f12], and [`R1-24`][f24]; [`R0-02`][r02-bnetd] and [`R0-03`][r03-deps];
  and the syntheses [`R1-90`][n90-areas] and [`R1-92`][n92-core].
  All were read on `main` at commit `9888518`.
  An emulator's licence, tier, closed parts, and hazards are in its study and are not restated.
- Outside sources, each checked against the [register][reg] before use.
  Open tier, code read one file at a time at a pinned commit, with nothing copied or ported: RetroArch, Dolphin,
  MesenCE, mGBA, melonDS, and Azahar's room server.
  Open tier, prose: the libretro documentation, Pan Docs, the GBATEK GBA copy, Dolphin's blog through existing captures
  (a capture takes its page's tier, and the register has `dolphin-emu.org` as open),
  the PCSX-Redux documentation site, the melonDS FAQ, and TASVideos.
  Tier "other": GGPO (guide and code), GGRS
  (documentation and code),
  crate pages on crates.io and docs.rs, Apple's and Android's developer documentation, the GNU licence list,
  and the RFC texts at rfc-editor.org.
  Walled tier, prose only: the release notes of Flycast and gopher64, and gpSP's README.
  Evaluated in this change from their prose as tier "other", with register lines proposed: matchbox, backroll,
  fortress-rollback and its documentation site, and the GDC Vault session page;
  GGRS's line is updated now that its code was read.
  No reader session was asked for: BizHawk's linked cores would add a second in-process design beside mGBA's, and mGBA,
  Dolphin, and melonDS already cover that ground in open code.
- Not examined, because [ADR 0006][adr6-closed] closes replacement system software and the register closes keys
  and firmware; these are code spans, not links, because a reader bound by ADR 0006 must not open them.
  A folder stands for its files, spelled as the register spells it.
  - Dolphin: `source/core/core/hle`, `source/core/core/ios`, `data/sys/gc`. mGBA: `src/gba/hle-bios`. melonDS:
    `freebios`, `src/spi_firmware`.
  - Azahar: `src/core/hle`, which holds the 3DS local-wireless service, and `src/network/artic_base`.
    PPSSPP: `core/hle`, which holds PSP ad hoc play.
  - RetroArch: `core_signing_keys`, `libretro-common/net/cacert`.
  - Skipped inside open files under the hazard rule: Dolphin `NetPlayServer.cpp` at `44a1e006`, L1718-L2200,
    save-data and cheat-code sync, following [`R1-53`][n53-state]'s skip,
    because save sync can carry console system data; the GBATEK GBA copy at `1d9af549`, `index.md` from L3206,
    the Wireless Adapter's login and command sections, which may hold handshake data;
    Dolphin `GBACore.cpp` at `44a1e006`, L232 and L355-L370, BIOS loading, read only as far as "loads a user file";
    the PCSX-Redux SIO1 page from its first embedded schema to the end, its "Example" included, as embedded code;
    and the paragraph of Dolphin's integrated-GBA article on the GBA BIOS, not recorded.
- How the claims were checked: four evidence gatherers read the sources on 2026-12-03;
  this writer worked from their reports alone and fetched nothing;
  three independent verifiers who saw only this note checked it,
  and a fix pass re-read each disputed source on the same day and applied their findings.
  Markers follow the [research guide][guide-claims]; a claim that restates a linked note carries that note's marker.
  Nothing was built or run.
  Research log: the guard blocked BizHawk's README (walled) and listings of matchbox
  and fortress-rollback (unregistered), whose READMEs alone were then read;
  Dolphin's wiki answered with a bot challenge; fortress-rollback's documentation site returned 404.
  None was retried in another form.

## Findings

### What the notes already record

- RetroArch's rollback ring, single forwarding server, checksum resync, lockstep fallback above 32 MiB,
  core packet interface, and version problems are in [`R1-63`][n63-net];
  its two-process loopback test is in [`R2-08`][r08-tests].
- Dolphin's lockstep netplay, deterministic mode,
  and the roughly seventy settings the host pushes are in [`R1-53`][n53-state] and [`R2-08`][r08-det];
  Flycast's GGPO rollback and its list of features turned off for it are in [`R1-52`][n52-state];
  gopher64's move to GGRS and build-hash matching are in [`R1-67`][n67-gopher].
- Snes9x calls its own netplay poor and added validation to its messages in 2026, and they went unchecked before that
  (inference, [`R1-51`][n51]).
  BizHawk has no netplay: [`R1-64`][n64] and the [TASVideos BizHawk FAQ][tv-faq] were searched for "netplay", "network",
  "online", "multiplayer", "lockstep", and "link", with no mention of netplay or link play.
- mGBA links up to four cores in one process under a shared clock ([`R1-32`][n32-other]);
  SameBoy's libretro adapter steps two machines, whichever is behind, until both reach vertical blank ([`R1-30`][n30]);
  melonDS holds up to 16 consoles in one process and calls local multiplayer unstable ([`R1-34`][n34-wl]);
  DeSmuME's never became usable ([`R1-35`][n35]); Azahar's rooms relay emulated wireless frames ([`R1-36`][n36-rooms]).
- [`R1-90`][n90-tech] records one machine per process for eight studied emulators, several by inference,
  while mGBA and melonDS own all state per instance.
  Online or link play is in 10 of 12 popular emulators, one partially, and placed "Later" (inference, [`R1-92`][n92]).
- [`R2-08`][r08-rec] already requires owned state, a frame kind of kept, speculative, or replayed, output suppression,
  and the split of settings that change emulation, and names the rollback-every-frame sync test.

### Lockstep and host-authoritative input

Dolphin ([`NetPlayServer.cpp`][do-nps]) is lockstep with a fixed input delay.
A joiner must report the host's exact build revision, and nobody joins while a game runs (L435-L446).
The pad buffer, Dolphin's input delay, starts at 5 and is set by the host for everyone
(L170, L685-L700; its unit was not read).
In the normal mode each pad's data goes to the server,
which disconnects a sender that does not own that pad (L829-L833) and forwards the data to every other client
(L858-L860, L2228-L2238).
In host input authority, inputs go only to the host, or in golf mode to one player at a time,
which sends the inputs it used to everyone (L703-L719, L849-L870, L937-L990, observed).
Each client reports a time-base value per frame;
on a difference the server names the player who differs when exactly one does,
and stops checking until the next game starts, with no repair (L1069-L1112, L1585; searched the file for "desync").

MesenCE is host-authoritative, not symmetric lockstep, read in full in three files.
The host never waits: for each port it uses the latest input received from that port's owner
([`GameServer.cpp`][mc-gs] L57-L85), and after each frame it sends every client the inputs it used (L87-L97).
A client replays that stream, waiting for a queue that starts at 3 frames and grows by one at each stall up to 10,
a trade of fewer freezes for more lag, as a comment there notes ([`GameClientConnection.cpp`][mc-gcc] L25, L152-L205).
At 60 Hz that is 50 ms to 167 ms of buffer on top of a round trip, so a client sees its own press late
(calculated; the round trip is an inference).
The host re-sends settings, the ROM name and CRC32, and a full state on join and on any pause, reset, state load,
cheat change, or settings change ([`GameServerConnection.cpp`][mc-gsc] L50-L59, L179-L214).
No checksum or desync check exists in the three files (searched for "crc", "hash", "desync").

RetroArch's lockstep mode cannot run ahead, so it adds a frame of input latency at each wait,
up to 8 or the user's configured maximum if that is higher, and gives one back after 300 frames of early input
([`netplay_frontend.c`][ra-npf] L8402-L8408, L9253-L9275; [`netplay_private.h`][ra-npp] L50-L56, observed).
It hashes only check frames, from the state or, for a core without states, from system RAM (L2699-L2760, observed).

### Rollback: the libraries and what they ask

GGPO's [guide][ggpo-guide] has every peer run a full copy and exchange only inputs (L17),
and asks three things of the game: determinism, a fully serialisable state, and the ability "to load, save,
and execute a single simulation frame without rendering the result of that frame" (L21).
Effects and sounds made during a rollback are deferred until it ends (L202-L224),
which for an emulator means replayed frames produce no video or audio, R2-08's frame kind "replayed" (inference).
GGPO predicts a missing input by repeating the player's last one, saves a state after every frame into ten slots,
and on a wrong prediction loads the first wrong frame and replays to the present
([`input_queue.cpp`][ggpo-iq] L150-L167; [`sync.cpp`][ggpo-sync] L137-L170, L257-L275; [`sync.h`][ggpo-synch] L18, L74;
observed).
Eight frames past the last confirmed one it refuses new input and the game stalls
(L57-L64; guide L89, observed): rollback degrades to a pause, not a desync (inference).

[GGRS][ggrs-readme] is a reimagining of GGPO in safe Rust that returns ordered requests
(save, load, advance) for the caller to fulfil instead of calling back (L8).
It holds the caller's state as a typed value rather than bytes, cloned on load where the type allows it
([`requests-and-events.md`][ggrs-req] L43, observed),
so a core that owns its state by value, as R2-08 recommends, needs no serialiser for it (inference).
It has three session kinds: peer-to-peer, a spectator session fed by a host, and a local sync test
([`sessions.md`][ggrs-sess] L7-L17).
Its defaults are an input delay of 0, a prediction window of 8, desync detection off, and a disconnect after 2 s;
a window of 0 gives "conservative lockstep mode: no prediction, no rollbacks" (L68-L80).
Input delay can change in a running session (L100-L104), and since 0.12.0 the predictor can be replaced
([`CHANGELOG.md`][ggrs-chg] L75-L78, observed).
The predictor's [docs.rs page][ggrs-pred] advises quantising analogue input,
because a raw stick value rarely repeats and so mispredicts (observed);
Flycast zeroed or digitised analogue inputs for rollback ([`R1-52`][n52-state]).

Neither library carries a game identity or version in its handshake: GGPO syncs with a random nonce
([`udp_proto.cpp`][ggpo-udp] L81-L82, L268-L283, observed),
and a search of GGRS's [`protocol.rs`][ggrs-proto] for "version" found nothing.
GGRS's own wire format changed in 0.12.0 and again since 0.13.0 ([`CHANGELOG.md`][ggrs-chg] L8, L71).
Neither supplies the start state; GGPO saves frame 0 at the first local input
([`sync.cpp`][ggpo-sync] L66-L68, observed).
GGPO fixes the player set per session
([`ggponet.h`][ggpo-h] L314-L316, observed),
and GGRS leaves addresses and NAT traversal to the caller ([`setup.md`][ggrs-setup] L21-L23, observed).

RetroArch's [design document][ra-readme] combines input delay with prediction: the host shares a latency range
(L392-L401), and remote input is predicted "in a simplistic manner" (L67-L68).
Its ring holds 62 states on a client, 60 stall frames plus 2, and twice that on the server
([`netplay_frontend.c`][ra-npf] L8188-L8199).
A header word carries endianness and two type sizes,
and a core that declares its states platform-dependent or endian-dependent connects only to a matching peer
(L895-L920, L1326-L1345, observed).

Rust options, from crates.io records and READMEs read on 2026-12-03 (observed):

| Library | Licence | Latest release | State | Read |
|---|---|---|---|---|
| [ggrs][ggrs-readme] | MIT OR Apache-2.0 | 0.13.0, 2026-06-26 | head commit 2026-11-30 | code, docs at `5ad0e634` |
| [backroll][backroll] | ISC | 0.6.0, 2022-11-13 | "early beta" | README |
| [fortress-rollback][fortress] | MIT OR Apache-2.0 | 0.13.0, 2026-08-25 | GGRS fork, "alpha software" | README |
| [matchbox_socket][matchbox] | MIT OR Apache-2.0 | 0.15.0, 2026-10-29 | WebRTC transport, not rollback | README |

fortress-rollback states: "The project uses substantial AI assistance for code, documentation, tests,
and formal specifications, with human review for architecture and final approval." (README, "Project Notes").
The [GNU licence list][gnu-list] calls Apache-2.0 compatible with version 3 of the GPL,
and Expat and ISC compatible with the GPL (observed).

### What rollback costs

GGPO's guide combines a chosen delay with prediction
and says "any frame delay larger than 1 can be noticed by most intermediate players",
while puzzle games may tolerate 4 or 5 frames (L174-L178).
Its worked example, 4 frames of transit and 1 of delay, gives a rollback of about 3 frames (L180),
so depth is about one-way latency in frames less the delay (inference from the example).
A talk at GDC 2018 by NetherRealm is titled "8 Frames in 16ms" and its abstract describes "rolling back
and simulating up to 8 game frames in 16ms" ([GDC Vault][gdc]; abstract only).

All rows are calculated at 60 Hz from the figures named:

| Case | Result |
|---|---|
| Depth 8 (both libraries' default window) | 9 emulated frames per 16.7 ms: 9 times full speed, about 1.85 ms a frame |
| Window 8, delay 0 | hides about 133 ms one way (267 ms round trip); beyond it the game stalls |
| Window 8, delay 2 | hides about 167 ms one way (333 ms round trip) |
| 100 ms round trip, delay 1 | about 2 replayed frames per misprediction |
| States kept, window 8 | 9 slots: about 45 MB for a 5 MB state, under 1 MB for an NES state of tens of KB |
| RetroArch's ring at 32 MiB per state | client 62 x 32 MiB = 1,984 MiB; host 124 x 32 MiB = 3,968 MiB |

The ring sizes are a reason for RetroArch's lockstep fallback above 32 MiB (reason inferred).
The NES state size comes from [`R2-08`][r08-ra], which also estimates a 5 MB copy at about 0.5 ms at an assumed 10 GB/s,
so nine copies beside nine frames do not fit for large consoles, which is why Flycast saves changed memory only
([`R1-52`][n52-state]; inference as there).
GGRS's sparse saving saves only at the last confirmed frame, trading saves for longer replays,
and cannot run with the sync test ([`sparse-saving.md`][ggrs-sparse] L5-L38, observed).

Time sync: GGPO averages frame advantage over 40 frames and suggests the leader sleep half the difference
([`timesync.cpp`][ggpo-ts] L53-L84, observed);
GGRS raises a wait suggestion when 3 or more frames ahead for at least 60 consecutive frames,
and prefers that the leader run slightly slower, because skipping frames stutters
([`time-synchronization.md`][ggrs-time] L7-L56, observed).
A speed nudge changes the audio rate, so it meets dynamic rate control in [`R2-07`][ph2] (inference).

### Desyncs, handshakes, and spectators

| Program | Detects a desync | Repairs it |
|---|---|---|
| Dolphin | time-base value per frame, until the first mismatch | no; reports and stops checking |
| MesenCE | no | re-sends state on any event that could make a client differ |
| RetroArch | host CRC on check frames | yes; the client loads the host's state, zlib-compressed where both support it |
| GGPO | single-machine sync test only | no |
| GGRS | optional checksums every N frames, off by default | no; raises an event that "indicates a determinism bug" |

Sources: [`NetPlayServer.cpp`][do-nps] L1069-L1112; [`GameServerConnection.cpp`][mc-gsc] L194-L201;
RetroArch [design document][ra-readme] L289-L318;
GGPO [`udp_proto.cpp`][ggpo-udp] and [`p2p.cpp`][ggpo-p2p] searched for "checksum", none (observed);
GGRS [`requests-and-events.md`][ggrs-req] L89; its README, change log, and the six docs pages read
(sessions, setup, sparse saving, time synchronisation, requests and events, main loop)
searched for "resync" and "recover", none.
RetroArch decides from the first comparison after loading the host's state whether a core's CRCs are comparable,
and turns checks off for the session if not ([`netplay_frontend.c`][ra-npf] L3904-L3950, observed).
GGRS checksums are optional, and with none supplied neither its sync test nor its detection compares anything
([`requests-and-events.md`][ggrs-req] L30, observed).
At an interval of 10, its 32 kept checksums
([`protocol.rs`][ggrs-proto] L40) cover 320 frames, about 5.3 s at 60 Hz (calculated).
Its sync test stops with a mismatched-checksum error ([`sync_test_session.rs`][ggrs-sts] L112, L129; observed).

Peers are matched by exact build in Dolphin
([`NetPlayServer.cpp`][do-nps] L437-L440)
and gopher64 ([`R1-67`][n67-gopher]), and by exact emulator and protocol version in MesenCE
([`GameServerConnection.cpp`][mc-gsc] L95; [`HandShakeMessage.h`][mc-hs] L35-L38);
RetroArch's version strings do not track compatibility ([`R1-63`][n63-net]).

Spectators are cheap wherever they exist, because they consume only confirmed inputs.
A RetroArch spectator "receives all the same data but sends none", with up to 32 clients
([design document][ra-readme] L98-L111);
MesenCE treats spectating as a port ([`GameServerConnection.cpp`][mc-gsc] L155-L177);
GGRS has a spectator session that catches up when more than 10 frames behind
([`sessions.md`][ggrs-sess] L11-L13, L78-L79).
That stream is what a replay file holds, so spectating and replay can share a format (inference).

gopher64's walled [release notes][gopher-rel] show the path taken: netplay arrived in v0.1.20 (2025-01-22), with rooms,
registration, save sync, and input sync; v1.1.24 (2026-06-09) moved to GGRS with lobby-chosen delay,
saying that inputs "no longer go through the server", and stating "Gopher64 does not support rollback
(yet, maybe one day)"; v1.1.26 to v1.1.32 fixed netplay; and v1.2.0 (2026-11-12) says "Rollback netplay is now enabled."
One library thus carried delay-only play and later rollback without a further rewrite (inference).

Online services: Flycast's [release notes][flycast-rel] add an emulated VF.Net server and a ranking server (v2.2),
DCNet, "a free dedicated VPN service for Dreamcast games" (v2.5), and a match-code server (v2.6).
Delta uses community Nintendo WFC servers ([`R1-65`][n65-mp]), melonDS's libretro core uses Kaeru WFC ([`R1-12`][f12]),
and xemu supports a replacement for Xbox Live ([`R1-24`][f24]).
[`R1-04`][p04-online] recommends leaving online features out at first.
Legal risk: [`R0-02`][r02-bnetd] records Davidson v Jung, where a free emulated Battle.net server lost its defence;
a server that emulates a maker's service sits on that line,
while a relay or matchmaker for Rustalgia's own protocol emulates no maker's service (inference).

### Link hardware and its timing

| Link | Timing | Source |
|---|---|---|
| Game Boy serial | 8192 Hz on DMG; on CGB up to 524288 Hz | [Pan Docs][pandocs], "Internal Clock" |
| GBA Normal mode | 256 kbit/s; 2 Mbit/s only for devices in the port | [GBATEK][gbatek], "SIO Normal Mode" |
| GBA Multi-Player | 9600 to 115200 bit/s, up to four units, 16 bits each | [GBATEK][gbatek], "SIO Multi-Player Mode" |
| DS local wireless | command, reply, ack, with a tight reply window | [`MPInterface.h`][m-mpi] L41; [`R1-12`][f12] |
| GameCube to GBA | over 200 commands a frame in some games | [Dolphin, integrated-GBA article][d-igba] |
| PS1 link | serial port SIO1 | [PCSX-Redux SIO1 page][pcsx-sio1] |

A Game Boy byte takes 0.98 ms at 8192 Hz, about 17 bytes a 59.73 Hz frame, the figure SameBoy's author gives
([`R1-30`][n30]); at 524288 Hz about 1,097 bytes a frame (calculated).
With an external clock the Game Boy waits for ever: Pan Docs accepts "1 bit per month",
and a transfer with no partner "will never complete",
so the clocked side sets the pace and an emulated slave can be stalled safely (inference).
A GBA Multi-Player exchange among four units needs at least 0.56 ms at 115200 bit/s and 6.7 ms at 9600 bit/s,
and between two units half that (calculated from 16 bits per unit, start and stop bits left out, a lower bound);
its parent sends without waiting for the children, so a game may need to add delays and checks ([GBATEK][gbatek]).
Two hundred GameCube-to-GBA round trips in one frame leave about 83 microseconds each (calculated),
and Dolphin's article says its TCP link had problems even over a LAN of under a millisecond
([integrated-GBA article][d-igba], observed).
The GBA Wireless Adapter is unsupported in mGBA ([`R1-11`][f11]);
libretro gpSP's [README][gpsp] claims networked Wireless Adapter play.

### Links between instances in one process

mGBA's lockstep driver, rewritten for 0.11 ([`lockstep.c`][mg-ls], read for structure):

- The first attached player owns a shared clock, runs one interval past it, and wakes the others;
  the others run up to the shared clock, at most one interval behind the owner, and then sleep
  (L686-L696, L905-L932, L996-L1012).
- The interval is 4096 GBA cycles, 244 microseconds, linked or alone
  (L13-L14; calculated at 16,777,216 Hz);
  a hard sync every 524,288 cycles, 31.25 ms, waits for every player (L15, L864-L873).
- Events per player are ordered by timestamp, and a transfer start carries the cycle at which it ends,
  so every core completes it at the same emulated time (L542-L576, L875-L992).
- An offset per player aligns a core that joins late; on detach the clock can pass to another player,
  and a mode switch aborts a transfer (L225, L705-L826, L973-L982).
- The driver's state has its own version inside save states (L11-L12, L302-L469).
- Transfer times are computed from baud rate and player count, not waited for ([`sio.c`][mg-sio] L351-L369).

Its [change log][mg-changes] shows the cost: local link in 0.2.0 (2015),
"Improved lockstep driver reliability" in 0.8.0,
fixes such as "Fix hanging on starting a second multiplayer window" through 0.10,
and the 0.11 rewrite "for improved stability".
The older Game Boy driver steps 512 cycles, one bit time at 8192 Hz
([`gb/sio/lockstep.c`][mg-gbls] L11, L109-L165; calculated).

melonDS puts local, LAN, and netplay transports behind one packet interface with a 25 ms receive timeout
([`MPInterface.h`][m-mpi] L29-L73).
In one process, a shared buffer and a semaphore per instance let a console sleep until a peer posts
([`LocalMP.cpp`][m-local] L41-L47, L160-L204).
The host drops a reply stamped more than 32 timestamp units before its command
(the unit is not given in the files read),
so a slow peer becomes lost packets for the game's own retries
([`LAN.cpp`][m-lan] L837-L870, L1040-L1090; [`MPInterface.h`][m-mpi] L43; consequence inferred).
Its FAQ says more than two instances "will likely not function correctly" ([melonDS FAQ][m-faq]).
Its unfinished [netplay][m-np] runs mirror instances of every player's console on every machine,
fed with inputs tagged by frame; a mirror client is built to load a cartridge, save, and initial state from the host,
but the host's sending of them is disabled in this file (L69-L71, L473-L496, L524-L550, L606, L815; observed).

Dolphin's history, from its [integrated-GBA article][d-igba]
(observed unless quoted):
TCP bridges to VBA-M and later mGBA failed over networks,
with wired LAN "cutting it extremely close" and each side able to hang waiting for the other.
Since 5.0-14690 (2021) mGBA is built in as a library, and "during netplay every player will emulate every GBA instance",
so a four-player session runs five emulators on each machine.
The GBA core runs on its own thread ([`GBACore.cpp`][d-gbacore] L278-L280),
gets a time sync every millisecond of GameCube time
([`SI_DeviceGBAEmu.cpp`][d-sigbae] L27-L29, L36-L60, L155-L161),
and the GameCube blocks only until a command is answered
([`GBACore.cpp`][d-gbacore] L542-L583);
the conversion carries the remainder of the clock division, so no drift accumulates (L585-L610).
GBA buttons travel in the GameCube pad data, so movies and netplay carry them
([`SI_DeviceGBAEmu.cpp`][d-sigbae] L124-L139).
The integrated GBA takes the location of a GBA BIOS in its settings
([integrated-GBA article][d-igba], observed),
so this link needs a firmware file the user supplies: a legal-risk finding for [`R2-12`][ph2].
A [progress report][d-pr2104] records a game whose handshake race, also lost on a console but more briefly,
was lost repeatedly in Dolphin "due to timing differences".

BizHawk's [release history][tv-prh] on TASVideos shows Game Boy link from 1.11.7, four-player link in GBHawk by 2.4.1,
and in Gambatte by 2.8, which "stopped using fine-grained timing for link play when the link is disconnected";
one core holding all machines gives one movie and one state (inference).
Dolphin's broadband adapter forwards Ethernet frames through several back ends,
among them a 2025 channel between processes on one machine
([`EXI_Device.h`][d-exih] L32-L43; [`IPC.cpp`][d-bbaipc] L1-L25, observed),
without synchronising clocks, which Ethernet games tolerate (inference).
PCSX-Redux relays SIO1 bytes over TCP, by default to link two of its own instances ([SIO1 page][pcsx-sio1]).

### Transport, discovery, and NAT

| Program | Transport | Discovery or rendezvous |
|---|---|---|
| RetroArch | TCP, Nagle off; port 55435 | LAN broadcast; plain-HTTP lobby; four hosted relays plus a custom one |
| Dolphin | ENet over UDP, chunked data on its own channel | optional session index; traversal, no relay |
| MesenCE | TCP, Nagle off | port mapping by Universal Plug and Play |
| melonDS LAN | ENet, two channels, up to 16 peers | UDP broadcast beacons |
| Azahar | ENet room server | the room relays every frame |
| GGPO, GGRS | UDP; GGRS's socket replaceable | none; matchbox suggested for WebRTC |

Sources: [Netplay FAQ][lr-faq] L12; [`netplay_frontend.c`][ra-npf] L98-L107, L218-L224, L345-L856, L4049-L4270;
[`file_path_special.h`][ra-fps] L51; [`NetPlayServer.cpp`][do-nps] L121-L267, L2549-L2562;
[`TraversalClient.cpp`][do-trav] L92-L400; [`Socket.cpp`][mc-sock] L49-L128; [`LAN.cpp`][m-lan] L61-L75;
[`room.cpp`][az-room] L852-L893; [GGPO guide][ggpo-guide] L33; [GGRS README][ggrs-readme] L54-L59; all observed.

Over TCP one lost packet holds back every later input;
over UDP a sender can repeat its unacknowledged inputs in each datagram, as GGPO does
([`udp_proto.cpp`][ggpo-udp] L104-L156, observed), so a loss costs nothing (inference).
RetroArch sends states and inputs on one stream, so a state transfer delays input; Dolphin separates them (inference).
QUIC runs over UDP with TLS 1.3 built in and keeps a loss to the streams it carried
([RFC 9000][rfc9000] §1, §13),
and [RFC 9221][rfc9221] adds secure unreliable datagrams and names gaming among their uses.

NAT: [RFC 4787][rfc4787] makes endpoint-independent mapping a requirement (REQ-1)
and sets a UDP mapping timer of at least two minutes (REQ-5); input at 60 packets a second refreshes it,
so keep-alives matter only when idle (calculated).
STUN "is not a NAT traversal solution by itself" ([RFC 8489][rfc8489]); TURN relays when no direct path exists
([RFC 8656][rfc8656]); ICE combines them ([RFC 8445][rfc8445]).
Carrier-grade NAT adds a second translation layer
([RFC 6888][rfc6888] L80-L85),
which port mapping on a home router cannot open (inference); mobile networks commonly use it (from memory).
Dolphin's traversal opens the host's mapping with a reduced-TTL packet and has no relay,
so two peers behind address-dependent NATs cannot connect
(inference from RFC 4787);
RetroArch's relay always connects but carries play unencrypted (no TLS found in the netplay file; inference).

### Mobile hosts

- iOS suspends an app shortly after it moves to the background
  ([Apple, background execution][apple-bg]),
  and a suspended app's sockets can be reclaimed
  ([TN2277][apple-tn2277], 2011, no longer updated): an iOS host cannot keep a session while switched away (inference).
- iOS 14 and later ask permission at the first local-network operation;
  broadcast and multicast also need the multicast entitlement, and Bonjour browsing needs declared service types
  ([TN3179][apple-tn3179] L40-L126, observed).
- Android's Doze suspends network access outside maintenance windows
  ([Doze and App Standby][and-doze]),
  and receiving multicast needs a multicast lock ([MulticastLock][and-mcl]); active play keeps the screen on,
  so Doze bears on a backgrounded host (inference).

### Untrusted input from peers

- RetroArch grows its receive buffer for a large command only in lockstep mode, and to at most 1 GiB,
  checks fixed payload sizes, refuses a state from a client or spectator,
  and outside lockstep refuses a state larger than its own buffer
  ([`netplay_frontend.c`][ra-npf] L6167-L6178, L6817-L6860, L6925-L6944, observed);
  it checks a received state only for size before the core loads it (inference).
  Its password uses a salted SHA-256 compared in constant time, while inputs and states travel unencrypted
  (L937-L961, L1757-L1807, observed; the second part inferred).
- MesenCE closes a connection whose declared length exceeds its 1,500,000-byte buffer
  ([`GameConnection.cpp`][mc-gc] L36-L42; [`GameConnection.h`][mc-gch] L12; observed).
- Azahar's room reads a frame's destination but does not compare its sender field with the member's address
  ([`room.cpp`][az-room] L852-L860, observed), so a member could forge a sender (inference).
- Dolphin's traversal client sends a packet to any address the server names
  ([`TraversalClient.cpp`][do-trav] L165-L175, observed), so the traversal server is trusted (inference).
- A state sent to a peer holds guest RAM, which may hold game code:
  sending states only between peers who each proved the same game hash, and never to a spectator without the game,
  limits that legal risk (inference).

## Options and trade-offs

### Lockstep with input delay

- **What:** every peer runs the whole session and waits for every input of a frame;
  a fixed or adaptive delay hides the round trip.
  Dolphin's model, RetroArch's fallback, and GGRS with a window of 0.
- **Costs:** felt latency equals the worst peer's delay, and RetroArch raises it under stalls to at least 8 frames,
  or to the configured maximum if that is higher; GGPO says more than one frame is noticeable in fighting games.
- **Gains:** no states per frame and no replay budget, so it suits large 3D cores; simple to reason about.
- **Used by:** Dolphin, RetroArch (fallback), gopher64 from v1.1.24 until v1.2.0.

### Rollback with prediction

- **What:** local input applies at once; remote input is predicted and wrong frames are replayed from a saved state,
  with a small input delay to shorten replays.
- **Costs:** up to 9 times full speed at depth 8, a state per frame, suppressed output on replayed frames,
  mispredicted analogue input, and visible corrections on long replays; GGRS can detect desyncs
  (off by default) and GGPO only in its local sync test, and neither repairs them.
- **Gains:** no felt delay up to about 133 ms one way at window 8; the sync test finds determinism bugs on one machine.
- **Used by:** RetroArch, Flycast (GGPO), gopher64 from v1.2.0 (GGRS).

### Host-authoritative streaming of state

- **What:** the host runs the game and sends clients the inputs it used,
  with a full state on join and on every event that could make a client differ;
  clients replay and never diverge in input order.
- **Costs:** clients see their own input after a round trip plus 3 to 10 frames;
  state transfers cost bandwidth and send guest RAM to peers; no desync check in MesenCE.
- **Gains:** late joins come free, and a drifted client is corrected at the next state re-send,
  though nothing detects the drift (inference); trivial spectators.
- **Used by:** MesenCE; RetroArch's resync as a repair path.
  Dolphin's host input authority shares only the host-chosen inputs, with no state streaming.

### Links emulated between instances in one process first

- **What:** several owned cores in one process, stepped together by a clock owner in short slices,
  with transfers completed at computed emulated times; netplay of link games runs every linked console on every peer.
- **Costs:** each core must own its state with no process-wide globals; slices of 244 microseconds cost throughput
  (inference); mGBA needed years of fixes at attach, window closing, and link-mode changes ([CHANGES][mg-changes],
  0.3.2, 0.10.1, 0.10.2, observed).
- **Gains:** exact, deterministic links that save into states and movies; netplay carries inputs only.
- **Used by:** mGBA, melonDS (local), SameBoy's libretro adapter, BizHawk, Dolphin's integrated GBA.

### Real-time link traffic over a network

- **What:** each peer emulates only its own console and forwards serial or radio traffic.
- **Costs:** link timing of microseconds to a millisecond cannot survive network latency;
  Dolphin's TCP bridge and melonDS LAN degrade, and melonDS drops stale replies.
- **Gains:** no determinism needed; fits Ethernet, which tolerates milliseconds (inference), and Azahar's room relay.
- **Used by:** melonDS LAN, Azahar rooms, PCSX-Redux SIO1, Dolphin's broadband adapter back ends.

### Recommendation

The evidence favours one netplay path: every peer runs the full session and exchanges inputs through GGRS,
pinned to one version, with the window set per system from measured frame cost
(0 for lockstep on slow cores, up to 8 for rollback on fast ones),
Rustalgia's own handshake, and RetroArch's repair of periodic checksums and the host's state sent on a mismatch,
because only this path keeps play exact, recovers from desyncs, and lets one engine serve every system.
Link cables are built first as instances in one process under an mGBA-style clock owner,
with netplay of link games running every linked console on every peer, because link timing cannot survive a network;
real-time link traffic over a network is offered only where the protocol tolerates latency, labelled best effort.
The owner decides, and the core guarantees and build order this needs are under "Implications for Rustalgia".

## Implications for Rustalgia

- [`R2-10`][ph2]: the core meets R2-08's guarantees ([`R2-08`][r08-rec]), state owned by value, a frame kind with
  output suppressed on replay, no host time, randomness, or thread timing in emulated results, settings split by effect,
  and the sync test in CI; and this note adds clone and restore at the interface,
  a per-frame state checksum over a canonical encoding, declared platform traits,
  a link-driver state with its own version inside the save state, and no process-wide state,
  so several instances share one process and links between them are calls, not sockets
  ("Rollback: the libraries and what they ask"; "Links between instances in one process").
- Build order, for the plan that follows the ADR: two linked Game Boy instances in one process with a sync test;
  a two-process loopback test that compares checksums every frame, as RetroArch's does ([`R2-08`][r08-tests]);
  lockstep over GGRS with input delay and resync; then rollback once frame cost is measured ("Recommendation").
- An ADR on netplay: GGRS as the one engine; the handshake contents
  (core and determinism-contract versions, GGRS version, game hash, firmware identity, settings that change emulation,
  platform traits); resync on desync; and matchmaking or relay for Rustalgia's protocol only,
  with no maker's service emulated ("Recommendation"; "Desyncs, handshakes, and spectators");
  the GGRS dependency is checked under [`R4-13`][n413] against [`R0-03`][r03-deps].
- [`R2-07`][ph2]: time sync by a slight slow-down of the leading peer meets dynamic rate control
  ("What rollback costs").
- [`R3-01` to `R3-12`][ph3]: iOS and Android need a host that survives suspension, local-network permission and the
  multicast entitlement or lock, and a relay for carrier NAT; the transport
  (UDP with input redundancy, or QUIC with datagrams)
  and encryption end to end are platform-wide choices ("Transport, discovery, and NAT"; "Mobile hosts").
- [`R5-06`][ph5]: the cross-host replay is also the netplay test, since peers on different hosts must agree frame by
  frame; a two-instance link test belongs beside it ("Desyncs, handshakes, and spectators").
- Security, area 21 of [`R1-90`][n90-areas]: bound lengths before allocating, check roles and ownership of inputs,
  and validate every received state as fully as a state file before the core loads it ("Untrusted input from peers").

## Open questions

- How long one frame, a clone, and a checksum take for each core, which sets the rollback window per system:
  phase 5 measurement with [`R4-09`][n409].
- Whether input delay and resync keep sessions playable across ordinary home and cellular links: a phase 5 spike,
  after [`R5-06`][ph5].

## Sources

All sources were read on 2026-12-03.
Repository files are pinned to the commit examined: RetroArch at `321fc955`, Dolphin at `44a1e006`,
MesenCE at `77565162`, mGBA at `c4fe856f`, melonDS at `ff972523`, Azahar at `c5177f30`, GGPO at `7ddadef8`,
GGRS at `5ad0e634` (0.13.0), libretro docs at `f184db43`, GBATEK's GBA copy at `1d9af549`, and gpSP at `5819380c`.
The READMEs of backroll, fortress-rollback, and matchbox were read at the default branch; their commits were not fixed,
because the guard blocked their listings.

- Notes of this repository, on `main` at `9888518`, linked in Scope.
- RetroArch: [netplay design document][ra-readme], [`netplay_frontend.c`][ra-npf], [`netplay_private.h`][ra-npp],
  [`file_path_special.h`][ra-fps]; libretro [Netplay FAQ][lr-faq].
- Dolphin: [`NetPlayServer.cpp`][do-nps], [`TraversalClient.cpp`][do-trav], [`SI_DeviceGBAEmu.cpp`][d-sigbae],
  [`GBACore.cpp`][d-gbacore], [`EXI_Device.h`][d-exih], [`IPC.cpp`][d-bbaipc];
  [Progress Report, April and May 2021][d-pr2104], capture of 2025-11-21 08:57:24;
  ["mGBA Integration: Introducing the Integrated GBA"][d-igba], 2021-07-21, capture of 2026-02-14 12:19:46,
  open as its site is, with its paragraph on the GBA BIOS not recorded (Scope).
- MesenCE: [`GameServer.cpp`][mc-gs], [`GameServerConnection.cpp`][mc-gsc], [`GameClientConnection.cpp`][mc-gcc],
  [`GameConnection.cpp`][mc-gc], [`GameConnection.h`][mc-gch], [`HandShakeMessage.h`][mc-hs], [`Socket.cpp`][mc-sock].
- mGBA: [`src/gba/sio/lockstep.c`][mg-ls], [`src/gba/sio.c`][mg-sio], [`src/gb/sio/lockstep.c`][mg-gbls],
  [CHANGES][mg-changes].
- melonDS: [`MPInterface.h`][m-mpi], [`LocalMP.cpp`][m-local], [`LAN.cpp`][m-lan], [`Netplay.cpp`][m-np]; [FAQ][m-faq],
  undated.
- Azahar: [`room.cpp`][az-room].
- GGPO: [Developer Guide][ggpo-guide], [`ggponet.h`][ggpo-h], [`sync.cpp`][ggpo-sync], [`sync.h`][ggpo-synch],
  [`input_queue.cpp`][ggpo-iq], [`timesync.cpp`][ggpo-ts], [`udp_proto.cpp`][ggpo-udp], [`p2p.cpp`][ggpo-p2p].
- GGRS: [README][ggrs-readme], [`CHANGELOG.md`][ggrs-chg], [`sessions.md`][ggrs-sess], [`setup.md`][ggrs-setup],
  [`sparse-saving.md`][ggrs-sparse], [`time-synchronization.md`][ggrs-time], [`requests-and-events.md`][ggrs-req],
  [`protocol.rs`][ggrs-proto], [`sync_test_session.rs`][ggrs-sts]; [docs.rs predictor page][ggrs-pred], 0.13.0.
- [backroll README][backroll], [fortress-rollback README][fortress], [matchbox README][matchbox];
  crates.io records for [ggrs][cr-ggrs], [backroll][cr-backroll], [fortress-rollback][cr-fortress],
  and [matchbox_socket][cr-matchbox].
- Walled, prose: [Flycast releases][flycast-rel] v1.3 to v2.7; [gopher64 releases][gopher-rel] v0.1.20 to v1.2.2;
  [gpSP README][gpsp].
- TASVideos: [BizHawk release history][tv-prh] and [BizHawk FAQ][tv-faq], last edited 2025-08-27.
- [Pan Docs, "Serial Data Transfer (Link Cable)"][pandocs], live site; [GBATEK, GBA copy][gbatek];
  [PCSX-Redux, SIO1 networking][pcsx-sio1], live page.
- [GDC Vault session 1025471][gdc], GDC 2018, abstract only; [GNU licence list][gnu-list], stamp 2026/04/22.
- RFCs: [4787][rfc4787] (January 2007), [6888][rfc6888], [8445][rfc8445], [8489][rfc8489], [8656][rfc8656],
  [9000][rfc9000], [9221][rfc9221], plain text at rfc-editor.org.
- Apple: [background execution][apple-bg], [TN2277][apple-tn2277] (updated 2011-03-30), [TN3179][apple-tn3179].
  Android: [Doze and App Standby][and-doze] (updated 2026-10-22), [MulticastLock][and-mcl] (updated 2026-08-03).

[reg]: ../../../../.claude/hooks/source-register.txt
[guide-claims]: ../../README.md#claim-status
[adr6-closed]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r02-bnetd]: ../policy/R0-02-legal-baseline.md#console-checks-and-use-after-circumvention
[r03-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[p04-online]: ../systems/overview/R1-04-primer-modern.md#online-services-1
[f11]: ../systems/nintendo/R1-11-game-boy-advance-family.md
[f12]: ../systems/nintendo/R1-12-nintendo-ds-family.md
[f24]: ../systems/microsoft/R1-24-xbox-family.md
[n90-areas]: ../synthesis/R1-90-functional-area-map.md#the-functional-areas
[n90-tech]: ../synthesis/R1-90-functional-area-map.md#technique-by-emulator-and-area
[n92]: ../synthesis/R1-92-feature-baseline.md
[n92-core]: ../synthesis/R1-92-feature-baseline.md#features-that-constrain-core-design
[r08]: R2-08-save-states.md
[r08-ra]: R2-08-save-states.md#run-ahead
[r08-det]: R2-08-save-states.md#what-breaks-determinism
[r08-tests]: R2-08-save-states.md#how-determinism-is-tested
[r08-rec]: R2-08-save-states.md#recommendation
[n30]: ../../emulators/nintendo/R1-30-sameboy.md
[n32-other]: ../../emulators/nintendo/R1-32-mgba.md#other-features
[n34-wl]: ../../emulators/nintendo/R1-34-melonds.md#wireless-and-debugging
[n35]: ../../emulators/nintendo/R1-35-desmume.md
[n36-rooms]: ../../emulators/nintendo/R1-36-azahar.md#rooms
[n41-time]: ../../emulators/sony/R1-41-pcsx-redux.md#how-time-advances
[n51]: ../../emulators/nintendo/R1-51-snes9x.md
[n52-state]: ../../emulators/sega/R1-52-flycast.md#how-state-is-saved-and-rollback-netplay
[n53-state]: ../../emulators/nintendo/R1-53-dolphin.md#save-states-movies-netplay-and-storage
[n61-state]: ../../emulators/multi-system/R1-61-mesen.md#save-states-rewind-movies-and-netplay
[n63-net]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-netplay
[n64]: ../../emulators/multi-system/R1-64-bizhawk.md
[n65-mp]: ../../emulators/multi-system/R1-65-delta.md#multiplayer
[n67-gopher]: ../../emulators/multi-system/R1-67-rust-emulators.md#hindsight-and-gaps-1
[ra-readme]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/network/netplay/README
[ra-npf]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/network/netplay/netplay_frontend.c
[ra-npp]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/network/netplay/netplay_private.h
[ra-fps]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/file_path_special.h
[lr-faq]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/netplay-faq.md
[do-nps]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/NetPlayServer.cpp
[do-trav]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Common/TraversalClient.cpp
[d-sigbae]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/SI/SI_DeviceGBAEmu.cpp
[d-gbacore]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/GBACore.cpp
[d-exih]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/EXI/EXI_Device.h
[d-bbaipc]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/EXI/BBA/IPC.cpp
[d-pr2104]: https://web.archive.org/web/20251121085724/https://dolphin-emu.org/blog/2021/06/06/dolphin-progress-report-april-and-may-2021/
[d-igba]: https://web.archive.org/web/20260214121946/https://dolphin-emu.org/blog/2021/07/21/integrated-gba/
[mc-gs]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Netplay/GameServer.cpp
[mc-gsc]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Netplay/GameServerConnection.cpp
[mc-gcc]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Netplay/GameClientConnection.cpp
[mc-gc]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Netplay/GameConnection.cpp
[mc-sock]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Utilities/Socket.cpp
[mc-gch]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Netplay/GameConnection.h
[mc-hs]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Netplay/HandShakeMessage.h
[mg-ls]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/gba/sio/lockstep.c
[mg-sio]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/gba/sio.c
[mg-gbls]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/gb/sio/lockstep.c
[mg-changes]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/CHANGES
[m-mpi]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/net/MPInterface.h
[m-local]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/net/LocalMP.cpp
[m-lan]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/net/LAN.cpp
[m-np]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/net/Netplay.cpp
[m-faq]: https://melonds.kuribo64.net/faq.php
[az-room]: https://github.com/azahar-emu/azahar/blob/c5177f309d4f4efac669623dddeb08e2e5262da1/src/network/room.cpp
[ggpo-guide]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/doc/DeveloperGuide.md
[ggpo-h]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/src/include/ggponet.h
[ggpo-sync]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/src/lib/ggpo/sync.cpp
[ggpo-synch]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/src/lib/ggpo/sync.h
[ggpo-p2p]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/src/lib/ggpo/backends/p2p.cpp
[ggpo-iq]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/src/lib/ggpo/input_queue.cpp
[ggpo-ts]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/src/lib/ggpo/timesync.cpp
[ggpo-udp]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/src/lib/ggpo/network/udp_proto.cpp
[ggrs-readme]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/README.md
[ggrs-chg]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/CHANGELOG.md
[ggrs-sess]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/docs/sessions.md
[ggrs-setup]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/docs/setup.md
[ggrs-sparse]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/docs/sparse-saving.md
[ggrs-time]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/docs/time-synchronization.md
[ggrs-req]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/docs/requests-and-events.md
[ggrs-proto]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/src/network/protocol.rs
[ggrs-sts]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/src/sessions/sync_test_session.rs
[ggrs-pred]: https://docs.rs/ggrs/0.13.0/ggrs/trait.InputPredictor.html
[backroll]: https://github.com/HouraiTeahouse/backroll-rs
[fortress]: https://github.com/wallstop/fortress-rollback
[matchbox]: https://github.com/johanhelsing/matchbox
[cr-ggrs]: https://crates.io/crates/ggrs
[cr-backroll]: https://crates.io/crates/backroll
[cr-fortress]: https://crates.io/crates/fortress-rollback
[cr-matchbox]: https://crates.io/crates/matchbox_socket
[flycast-rel]: https://github.com/flyinghead/flycast/releases
[gopher-rel]: https://github.com/gopher64/gopher64/releases
[gpsp]: https://github.com/libretro/gpsp/blob/5819380c2ffb0900219d700a382ee68c464ebb99/README.md
[tv-prh]: https://tasvideos.org/Bizhawk/PreviousReleaseHistory
[tv-faq]: https://tasvideos.org/Bizhawk/FAQ
[pandocs]: https://gbdev.io/pandocs/Serial_Data_Transfer_(Link_Cable).html
[gbatek]: https://github.com/rust-console/gbatek-gbaonly/blob/1d9af549ebad29afe012f50ebeb510b145089b3f/index.md
[pcsx-sio1]: https://pcsx-redux.consoledev.net/sio1_networking/
[gdc]: https://www.gdcvault.com/play/1025471/8-Frames-in-16ms-Rollback
[gnu-list]: https://www.gnu.org/licenses/license-list.html
[rfc4787]: https://www.rfc-editor.org/rfc/rfc4787.txt
[rfc6888]: https://www.rfc-editor.org/rfc/rfc6888.txt
[rfc8445]: https://www.rfc-editor.org/rfc/rfc8445.txt
[rfc8489]: https://www.rfc-editor.org/rfc/rfc8489.txt
[rfc8656]: https://www.rfc-editor.org/rfc/rfc8656.txt
[rfc9000]: https://www.rfc-editor.org/rfc/rfc9000.txt
[rfc9221]: https://www.rfc-editor.org/rfc/rfc9221.txt
[apple-bg]: https://developer.apple.com/documentation/uikit/extending-your-app-s-background-execution-time
[apple-tn2277]: https://developer.apple.com/library/archive/technotes/tn2277/_index.html
[apple-tn3179]: https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy
[and-doze]: https://developer.android.com/training/monitoring-device-state/doze-standby
[and-mcl]: https://developer.android.com/reference/android/net/wifi/WifiManager.MulticastLock
[n409]: ../rust-stack/R4-09-performance.md
[n413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
