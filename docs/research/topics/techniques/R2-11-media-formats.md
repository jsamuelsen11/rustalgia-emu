---
title: Media and storage formats
roadmap_item: R2-11
status: approved
date: 2026-12-03
---

# Media and storage formats

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [Formats the studied emulators read](#formats-the-studied-emulators-read)
  - [Cartridge images and their headers](#cartridge-images-and-their-headers)
  - [Disc images: BIN/CUE and CHD](#disc-images-bincue-and-chd)
  - [GameCube, Wii, and PSP containers](#gamecube-wii-and-psp-containers)
  - [Archives, compression, and their terms](#archives-compression-and-their-terms)
  - [Patches](#patches)
  - [Save data](#save-data)
  - [Audio, video, and executable formats in the software](#audio-video-and-executable-formats-in-the-software)
  - [Rust and C libraries, and their licences](#rust-and-c-libraries-and-their-licences)
  - [Keys, checks, and provenance by format](#keys-checks-and-provenance-by-format)
  - [How files reach the core on each host](#how-files-reach-the-core-on-each-host)
  - [Streaming, mapping, and file contracts](#streaming-mapping-and-file-contracts)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Rustalgia's own reader for every format](#1-rustalgias-own-reader-for-every-format)
  - [2. Existing Rust crates where licences allow](#2-existing-rust-crates-where-licences-allow)
  - [3. A Rust reimplementation of CHD](#3-a-rust-reimplementation-of-chd)
  - [4. Binding libchdr](#4-binding-libchdr)
  - [5. A virtual file system supplied by the frontend](#5-a-virtual-file-system-supplied-by-the-frontend)
  - [6. Host paths in the core](#6-host-paths-in-the-core)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks which media and storage formats Rustalgia should read and write, through which libraries and interface.

The answer: for a first release, cartridge images with their community headers, zip archives holding them,
BIN/CUE and CHD for discs, IPS, BPS, and UPS patches applied in memory, and raw save files; RVZ, CSO, WOZ,
and the key-free homebrew formats follow with the systems that need them.
CHD is read through chd-rs, the only Rust CHD reader in the register, and not through libchdr,
whose descent from MAME code older than 0.172 is unsettled ([R0-03][r03-dep]).
RAR, the SPS library for IPF, and every container that needs a console key stay out.

The file interface matters as much as the formats.
On Android, Google Play leaves an emulator only the Storage Access Framework for game files the user picks (inference),
and the framework hands out descriptors, not paths; on iOS a grant can be revoked at any time;
on the web storage is small and can be evicted.
Each of the three path-based Android ports examined had to add a translation layer later.
So the core should read media through a seekable byte source that the frontend supplies,
stream discs through a block cache rather than load them whole, and hand saves to the frontend as bytes.

Formats also carry legal weight: some hold a key in clear,
and some community pages describe a format as a way past a protection.
This note recommends; the owner decides.
It is not legal advice.

## Scope

- Question: which media and storage formats should Rustalgia read and write, through which libraries and interface?
- Covered: cartridge and disc images, containers and archives, patches, save files, their libraries and licences,
  the keys and checks formats carry, and how files reach the core on Android, iOS, and the web.
  Left to other items: the core contract ([`R2-10`][ph2]), save states ([`R2-08`][ph2]), firmware ([`R2-12`][ph2]),
  the host studies ([`R3-02`][ph3], [`R3-04`][ph3]), C libraries ([`R4-04`][n404]), and all runs ([`R5-11`][ph5]).
- Builds by link on the approved notes: [`R1-90`][r90-bound], [`R1-92`][r92-rare], [`R0-02`][r002-rec],
  [`R0-03`][r03-dep], the primers, the family surveys, and the studies cited below, whose Scopes give their tiers.
- Outside sources, read on 2026-12-02 by tier under [ADR 0006][adr6] and the [register][reg]: open-tier code,
  pinned and described at the level of parts
  (RetroArch's `libretro-common` read in its tree, as [R1-63][r63-api] did);
  open-tier wikis; prose only of walled sources and of those not yet in the register,
  for which the pull request proposes lines; crates.io and docs.rs metadata; and makers' documentation.
  No reader session was used; the one question it would settle, libchdr's licence history, stays with [`R4-04`][n404].
- Blocked (research log): the guard blocked commit look-ups for libchdr, ZArchive, ooz, Flips, xdelta, zstd, lzma-rust2,
  and unrar.rs, so their prose is cited unpinned, by section; a listing of `jmacd/xdelta/xdelta3`;
  the licence files of `powzix/ooz` and `muja/unrar.rs`; and Xenia's FAQ on the wiki host.
  3dbrew and SwitchBrew returned a Cloudflare challenge, so their revision IDs are missing.
- Closed paths not examined (a folder stands for its files): ares `thirdparty`;
  RetroArch `libretro-common/formats/libchdr`, `libretro-common/formats/7z`, and `libretro-common/formats/rar`;
  Dolphin's disc, title, NAND, and save decryption paths under `Source/Core/DiscIO` and `Source/Core/Core`
  that the register closes; PPSSPP's `Core/HLE`; PCSX2's memory-card authentication path ([R1-42][r42-state]);
  Xenia `src/xenia/cpu/xex_module`; the WiiBrew "Wii Disc" page that Dolphin's document links;
  and the Pan Docs header page, which holds the Game Boy logo's bytes.
- Skipped inside open files under the hazard rule: N64brew "ROM Header"
  (revision 5943),
  raw lines about 300 to 316, a table row that mentions a seed, and the four-byte header value at lines 50 to 55,
  not recorded; PPSSPP `Core/FileSystems/BlockDevices.h` at `1cd06ff`, from about line 168 to the end of that class,
  decryption of encrypted PBP content; the "BIOS" section of docs.libretro.com's Beetle PSX HW page,
  a firmware table with checksums, not read
  (of that page only lines matching SBI, LibCrypt, subchannel, PBP, and CHD were shown);
  Dolphin `docs/WiaAndRvz.md` lines 206 to 247 at `44a1e006`, a padding generator given as code;
  that document's lines 96 to 106 and 131 to 159, which [R1-53][r53-scope] skipped as key-handling sections,
  were read here for field descriptions only: they hold no key bytes,
  and only the title-key field's description and the hash layout are recorded;
  Dolphin `Source/Core/DiscIO/Blob.h` lines 90 to 95 at `44a1e006`, hooks for reading decrypted Wii partitions,
  not described; and jgenesis `segacd-core/src/api.rs` lines 64 to 106 and 339 to 370, which [R1-62][r62-parts] skipped.
- How claims were checked: four evidence gatherers read the notes and outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against its sources;
  a fix pass re-read each disputed source and applied the corrections.
  A claim that restates a note carries that note's marker.
  Nothing was built or run.

## Findings

### Formats the studied emulators read

The table is built for this note from the studies named; it lists disc and container formats, not every cartridge type.

| Emulator | Disc and container formats recorded | Source |
|---|---|---|
| ares | CUE or CHD, whole in memory; BPS or IPS beside the ROM or in a zip | [R1-60][r60-games]; [pak.cpp][ares-pak] |
| jgenesis | CUE/BIN; CHD via `chd`; ROMs in zip, 7z | [R1-62][r62-parts]; [archive.rs][jg-arch]; [lock][jg-lock] |
| PCSX-Redux | ISO and BIN with CUE; PPF patches | [R1-41][r41-disc] |
| Play | ISO, MDS, ISZ, CSO, CUE, and CHD | [R1-43][r43-media] |
| Flycast (libretro) | CDI, GDI, CHD, and CUE with BIN | [R1-52][r52-disc] |
| DuckStation | Images with subchannel data, CHD, SBI files beside an image | [R1-40][r40-state] |
| Dolphin | GCM/ISO, GCZ, CISO, WBFS, WIA, RVZ, NFS | [R1-17][r17-dol] |
| PPSSPP | PBP, ELF, ISO, CSO, discs in zip or 7z; RAR identified, not read | [Loaders.h][pp-load] (observed) |

- PPSSPP's row rests on [Loaders.h][pp-load], L28-L63 and L180-L183, and on [BlockDevices.h][pp-block], L21, for CSO.
- CHD is the format most of them share: five of the eight read it (counted from the table).
- Save states are zip files in PCSX2, Play, and BizHawk, and movies in BizHawk and Mesen; jgenesis writes a zstd stream
  ([R1-42][r42-state]; [R1-43][r43-media]; [R1-64][r64-states]; [R1-61][r61-states]; [R1-62][r62-state]).
- PPSSPP also identifies PS1, PS2, PS3, and UMD-video images
  ([Loaders.h][pp-load], L47-L50; observed), presumably to tell the user they belong to another system (inference).

### Cartridge images and their headers

- **NES.** iNES is the de facto `.nes` format: a 16-byte header, an optional 512-byte trainer,
  then program and character ROM in 16 KiB and 8 KiB units ([NESdev, "iNES"][nesdev-1]).
  Old tools wrote signatures into unused header bytes, corrupting the mapper number;
  the wiki says to mask the upper mapper bits or refuse the file when those bytes are not zero
  and the header is not NES 2.0 (same page).
  NES 2.0 is identified by a two-bit marker in byte 7, stays loadable by iNES-only emulators,
  and was made to remove "the need to use ROM checksums, or other information outside the header,
  to disambiguate emulation behavior not encoded by iNES" ([NESdev, "NES 2.0"][nes-20]).
  It declares battery and RAM sizes, so save detection needs no database (same page).
- **SNES.**
  Files are `.sfc` or `.smc`; a "headered" file carries 512 bytes of copier data first,
  detected by file size modulo 1024 being 512 or by finding the internal header only at a 512-byte offset
  ([SNESdev, "ROM file formats"][snes-fmt]).
  The internal header's file offset differs between the LoROM, HiROM, and ExHiROM layouts,
  so a loader guesses the layout by scoring checksum, map mode, sizes, reset vector, and title
  ([SNESdev, "ROM header"][snes-hdr]).
  bsnes takes a game's description from its database, then a manifest, then heuristics,
  and hashes the ROM after soft patching and after removing any copier header ([R1-50][r50-games]).
- **Nintendo 64.**
  N64brew asks emulators to "make sure that your emulator can load a ROM with arbitrary values in these first 4 bytes,
  and assume the ROM is in plain 'big-endian' format
  (not byte swapped, not endian swapped)",
  because many emulators use those bytes to detect a byte-swapped dump, and calls the other orders obsolete
  ([N64brew, "ROM Header"][n64-hdr], raw lines 55 to 57).
  The `.z64`, `.v64`, and `.n64` names for the three orders are from memory.
  The "Advanced Homebrew ROM Header" uses unused fields to declare save type, real-time clock, and controllers,
  and six emulators, ares among them, read its save type
  (same page, "Support by emulators");
  commercial games still need a database keyed by checksum (same page; [R1-02][r102-save]).
- **Game Boy and Game Boy Advance.**
  The Game Boy header names the cartridge controller and the models it supports ([R1-01][r101-hdr]).
  SameBoy writes cartridge memory followed by a clock trailer in the layout other emulators use,
  so saves move between emulators ([R1-30][r30-state]).
  The GBA header has no save-type field: detection is by an identifier string from Nintendo's library
  or by heuristics ([R1-02][r102-save]), and mGBA settles the type on the first access
  that reveals it ([R1-32][r32-mem]).
- **Mega Drive and Genesis.**
  Raw `.bin` and `.md` images and the interleaved `.smd` copier format both circulate
  (from memory; no page read today confirms the `.smd` layout).
- Pattern (inference): where a header was written for the console or a copier,
  emulators fall back on heuristics and databases; where a community gave spare fields agreed meanings,
  as NES 2.0 and the N64 homebrew header did, the file describes itself.

### Disc images: BIN/CUE and CHD

- **BIN/CUE.**
  A cue sheet is a plain-text track list that CDRWIN introduced, paired with `.bin` files of raw 2,352-byte sectors;
  it is one of the few formats that hold mixed-mode discs ([Wikipedia, "Cue sheet (computing)"][wp-cue]; secondary).
  No formal specification beyond a vendor's user guide was found (inference from that article's sources).
  The same article reports a code-execution flaw in October 2023 in a cue-sheet parser on GNOME systems (secondary):
  cue sheets are untrusted input (inference).
- jgenesis parses FILE, TRACK, INDEX, PREGAP, and POSTGAP lines,
  accepts BINARY files and WAVE files only as 16-bit stereo 44.1 kHz PCM, fills gaps absent from the file with zeros,
  and returns a full 2,352-byte sector for every read
  ([cuebin.rs][jg-cue], L151-L152, L197-L315, L497-L540; [reader.rs][jg-reader], L180-L263).
  Compressed audio in a cue sheet is not supported (observed; searched its type list).
- **CHD.**
  CHD is MAME's container; its tool chdman makes raw, hard disk, CD-ROM, DVD-ROM, and LaserDisc images
  ([MAME, "chdman"][chdman]).
  Data is split into hunks of 16 bytes to 1 MiB; a "delta" CHD stores only hunks that differ from a parent;
  the header records SHA-1 digests; codecs are zlib, zstd, lzma, huff, flac,
  four CD codecs that compress sector and subchannel data separately, and avhu for LaserDisc
  (same page), and "older software may not support CHD files that use Zstandard compression".
- A CD CHD defaults to eight sectors per hunk of 19,584 bytes
  (same page):
  2,448 bytes per sector, 2,352 of sector data plus 96 of subchannel (calculated; the split is from memory).
  So a CD CHD can carry the subchannel data DuckStation reads for LibCrypt discs
  (inference, with [R1-40][r40-state]); whether a given conversion keeps it was not checked.
- CHD has no specification apart from MAME's code and documentation (inference).
  RetroArch's `FORMAT.md` is a second description, written for its own reader:
  every field but one is "derived from observation of generated files rather than from reading an existing
  implementation"; claims are tested against images chdman 0.264 made from known input and against archived images from
  other versions, and unconfirmed ones are marked as predictions ([FORMAT.md][ra-fmt], L6-L41).
  The exception, the A/V codec's video framing, was read from MAME's code
  and is marked "not clean-room" there (L985-L990).
  Its CD audio section finds FLAC samples stored most significant byte first, which jgenesis's reader also swaps
  ([FORMAT.md][ra-fmt], L841-L847; [chd.rs][jg-chd], L211-L215): two independent sources agree.
- jgenesis rebuilds the table of contents from the CHD's text metadata,
  checks that the track numbers run from 1 without a missing number, caches one decompressed hunk,
  and does not pass subchannel data to the core
  ([chd.rs][jg-chd], L25-L130, L159-L220, L228-L236; observed).
  ares instead holds a whole disc in memory, about 800 MB for a full CD ([R1-60][r60-games]).

### GameCube, Wii, and PSP containers

- **WIA and RVZ.**
  WIA was defined by Wiimm's ISO Tools (wit); Dolphin's document describes WIA 1.00 "as implemented in wit v2.40a",
  with Dolphin's differences ([`docs/WiaAndRvz.md`][dol-wia], L1-L35).
  Data is split into separately compressed chunks for random access, with bzip2, LZMA, and LZMA2;
  the file head carries SHA-1 hashes of itself (same lines).
  Wii partition data is stored decrypted with its hashes removed, `0x7C00` of every `0x8000` bytes (L100),
  so a reader that needs the original hashes must recompute them; the hashes are about 3.1 % of the data
  (calculated: 1,024 of 32,768 bytes).
  LZMA parameters follow the 7-Zip SDK's layout, which must be converted for liblzma (L36-L60; observed).
  Dolphin bounds a list of stored exceptions at 3,328 entries for compressed groups, for memory's sake (L148).
- RVZ is "closely based on WIA": it adds Zstandard, allows chunks from 32 KiB,
  and stores the disc's pseudo-random padding as a seed that a generator expands (L172-L205).
  [R1-53][r53-impl] recommends RVZ as an input format,
  and Lazuli reads it without Dolphin's code ([R1-53][r53-laz]). wit's licence was not read;
  that it is GPL-2.0 is from memory.
- **PSP.**
  PPSSPP reads in fixed 2,048-byte blocks; CSO is a compressed block format, zlib by its buffers' names
  (L87-L88; observed),
  and because "A CSO header can claim any size, independent of how big the file is" the reader caps images at 8 GiB
  ([BlockDevices.h][pp-block], L20-L21, L50, L70-L72).
  No published CSO specification is known (from memory; none was sought).
- **Dreamcast.**
  GDI is a text track list and CDI is DiscJuggler's format; no published specification of either is known
  (from memory; none was sought).
- **Modern containers.**
  NSP and XCI, CIA and CCI, and PKG are encrypted distribution containers.
  [R1-13][r13-rec] and [R1-20][r20-rec] recommend decrypted input with no keys;
  [R1-21][r21-rec] recommends no key in Rustalgia and leaves PS4 and PS5 decrypted input to [`R2-12`][ph2]
  and [`R6-01`][ph6]; [R1-14][r14-rec] leaves the Switch to [`R6-01`][ph6].
  No page on their layout was read.

### Archives, compression, and their terms

- **Zip.**
  PKWARE's APPNOTE 6.3.10 is the specification;
  its terms permit using the document only to make products that read and write zip files, under its conditions,
  and forbid reproducing the document, which also names patented parts such as strong encryption and patching
  ([APPNOTE][appnote], 1.4.1 to 1.4.3, 4.5.8.3, and 7.0.1).
  An emulator that reads stored and deflate members needs none of the patented parts (inference).
- **Zstandard.**
  RFC 8878 describes it for information only, not as a standards-track specification; frames are independent,
  and skippable frames carry metadata that decoders pass over ([RFC 8878][rfc8878], 3.1).
  The C library is dual-licensed BSD or GPL-2.0 ([zstd README][zstd-c], "License").
- **7z and LZMA.**
  7-Zip is LGPL-2.1-or-later for most files with BSD parts, and the LZMA SDK is public domain
  ([7-Zip licence][sz-lic]; [LZMA SDK][sz-sdk]). bsnes and Mesen bundle 7-Zip code ([R1-50][r50-parts]; [R1-61][r61]).
- **RAR.**
  The unRAR licence says "The unRAR sources cannot be used to re-create the RAR compression algorithm,
  which is proprietary" ([7-Zip licence][sz-lic], "unRAR license restriction").
  That is a further restriction GPL-3.0 does not allow, so Rustalgia cannot link unRAR code
  (inference from [R0-03][r03-dep] and the licence's terms).
  The `unrar` crate's wrapper is MIT or Apache-2.0, but the bundled library "uses its own license"
  ([unrar.rs README][unrar-rs], "License").
- In jgenesis, zip and 7z archives are listed and a named file is read whole; for zip,
  the first file with a supported extension is taken, and a zip holding a `.cue` file is declined,
  so discs are not read from zip archives
  ([archive.rs][jg-arch], L71-L260; inference from L208-L236 for zip).
  ares takes the first matching file in a zip
  ([pak.cpp][ares-pak]; observed),
  and mGBA has zip and LZMA layers in its [`src/util/vfs` listing][mgba-vfs]
  (observed; that the LZMA layer reads 7z is inferred from its file name).

### Patches

- **IPS.** ares's applier reads records with three-byte offsets and a run-length kind, grows the target as needed,
  and checks no hash ([ips.hpp][ares-ips], L5-L60; observed).
  Three-byte offsets limit IPS to the first 16 MiB of a file (calculated: 2^24 bytes).
  No published IPS specification is known (from memory, a 1990s community format; none was sought).
- **BPS and UPS.**
  Both are byuu's designs (from memory; byuu's sites are walled and were not opened). ares checks a BPS file's signature
  and sizes and ends with CRC32 checks of source, target, and patch, but reports a mismatch as a warning
  ([apply.hpp][ares-bps], L9-L42, L77-L80; observed);
  mGBA refuses a patch whose own CRC32 does not match ([patch-ups.c][mgba-ups], L36-L54; observed).
- **Policy in practice.** ares applies a `.bps` or `.ips` beside the ROM at load, preferring BPS;
  inside a zip it takes the first patch file listed; and it falls back to the unpatched image if application fails
  (inference from [pak.cpp][ares-pak], L31-L57, L69-L84);
  PCSX-Redux applies a PPF beside an image on every read and skips PPF's verification blocks,
  so it will apply a patch to the wrong image ([R1-41][r41-disc]);
  Mesen's movies record hashes of the game and any patch ([R1-61][r61-states]).
- **Tools and other formats.**
  Flips creates and applies IPS and BPS and is in maintenance mode
  ([Flips README][flips]);
  its licence file gives GPL-3.0 or later ([Flips COPYING][flips-lic]). xdelta 3 writes VCDIFF streams under Apache-2.0
  ([xdelta README][xdelta]);
  VCDIFF is RFC 3284 of June 2002, standards track, with a notice of claimed rights
  ([RFC 3284][rfc3284], sections 13 and 14).
  Any patent filed before that publication has expired (inference from a 20-year term; no claim was looked up).

### Save data

- Battery RAM and EEPROM files are raw dumps of the save chip with no header, by convention `.sav` or `.srm`
  (from memory);
  the Game Boy clock trailer is the exception
  ([Cartridge images and their headers](#cartridge-images-and-their-headers)).
- How the save type is found differs by system: the NES 2.0 header and the SNES internal header give sizes
  ([NESdev, "NES 2.0"][nes-20]; [SNESdev, "ROM header"][snes-hdr]);
  the GBA needs an identifier string or a heuristic; the N64 a checksum database or the homebrew header;
  the DS a count of the address bytes a game sends ([R1-02][r102-save]).
- PS1 memory cards are 128 KiB in sixteen 8 KiB blocks ([R1-02][r102-save]; secondary there).
  PCSX2 offers a file card and a folder card built from host files, and Play keeps one host folder per save
  ([R1-42][r42-state]; [R1-43][r43-media]); some PS2 games fail on cards above 8 MB ([R1-19][r19-hard]).
- Saves need protection from states: Snes9x 1.62.1 erased SRAM when a state was loaded ([R1-51][r51-state]),
  and DuckStation appears to mark a memory card against an older state, though what the mark does is not stated
  ([R1-40][r40-state]; inference there).
  ares writes save memory on unload and, as an option, every 30 seconds ([R1-60][r60-games]).

### Audio, video, and executable formats in the software

[R0-02][r002-oq] asks which audio and video formats each system's software uses;
the approved notes were searched for ADPCM, XA, MDEC, MPEG, ATRAC, AAC, XMA, H.264, and full-motion video.

- A format matters to an emulator when the console decodes it in hardware or in a maker library the emulator replaces;
  one decoded by game code on the emulated processor needs nothing more (inference).
- In hardware: the PS1 plays its own ADPCM and CD-ROM XA audio, and the DS PCM and IMA-ADPCM ([R1-02][r102-audio]);
  PCSX-Redux's prose has only a tool for single MDEC video frames ([R1-41][r41-audio]); the PS2 carries an MPEG decoder
  (secondary there),
  the Xbox 360 an XMA decoder, and the Wii U GamePad receives H.264
  ([R1-03][r103-cpu]; [R1-03][r103-audio]; [R1-03][r103-input]).
- In maker libraries: the PSP's Media Engine modules for MPEG and MP4, high-level in PPSSPP by default,
  and the Vita's AAC and ATRAC9 ([R1-20][r20-ppsspp]; [R1-20][r20-vita]).
- Pools still list H.264 and AAC; MPEG-2's last US patent expired in 2018; for ATRAC
  and ADPCM no pool was found ([R0-02][r002-pat]).
  The detail belongs to each system's study, not the media layer (inference).
- The PS1 executable format, which [R1-02][r102-oq] routes here, has no open-tier description in the register:
  the PS1 notes found none, PCSX-Redux is walled, DuckStation is closed and [R1-40][r40-scope] skipped its loader,
  PSn00bSDK is closed and its README gives no layout, and the tainted references are not used (research log).

### Rust and C libraries, and their licences

Licences are each crate's self-declared field on crates.io for the latest version, read on 2026-12-02,
and not checked against the crate's files.

| Format | Crate | Declared licence | Kind | Note |
|---|---|---|---|---|
| CHD | `chd` 0.4.0 (chd-rs) | BSD-3-Clause | pure Rust | every chdman codec; C zstd optional |
| Zip | `zip` 9.9.0 | MIT | pure Rust | default features pull many codecs and C zstd |
| 7z | `sevenz-rust2` 0.27.0 | Apache-2.0 | pure Rust | maintained fork of `sevenz-rust` 0.6.1 (2024) |
| Zstandard | `zrip` 0.8.32; `ruzstd` 0.9.1 | MIT | pure Rust | `ruzstd` before 0.9.1 has an advisory |
| Zstandard | `zstd` 0.14.5 | BSD-3-Clause | binds C | the C library is BSD or GPL-2.0 |
| Deflate | `flate2` 1.1.11 | MIT OR Apache-2.0 | front end | backends `miniz_oxide` or `zlib-rs` |
| LZMA | `lzma-rust2` 0.26.0 | Apache-2.0 | pure Rust | a port of XZ for Java ([README][lzma2]) |
| FLAC | `claxon` 0.4.3 | Apache-2.0 | pure Rust | last updated 2020-08-09 |
| RAR | `unrar` 0.5.8 | MIT OR Apache-2.0 | binds C++ | bundled UnRAR under its own licence |

- **chd-rs.**
  Its README calls it a "Reimplementation of the CHD file format in pure Safe Rust, drop-in compatible with libchdr",
  aimed at a clean implementation "verifiable against" MAME's `chd.cpp` ([chd-rs README][chdrs], L6-L11).
  It decodes every chdman codec for version 5, and versions 1 to 4 with zlib, marked as less tested (L94-L118).
  Its default backends are pure Rust (`zlib-rs`, `lzma-rust2`, `claxon`, `zrip`), with C zstd and zlib-ng as options;
  default features keep subchannel and raw data sectors, and hunk checksums are verified only when a feature is on
  ([Cargo.toml][chdrs-cargo], L14-L63; README L85-L86).
  It is "a little slower than libchdr" and has a lightly tested libchdr-compatible C interface (README L13, L137).
  The licence names one holder ([LICENSE.md][chdrs-lic]; observed).
  Commit titles of 2021 and 2022 speak of "porting" its Huffman decoder and of a bad port of A/V Huffman decompression,
  naming no source, and a fuzzer was added on 2022-05-17 ([commit list][chdrs-log]; observed).
  So "from-scratch" is the author's claim; the register's "origin not disputed" still holds,
  as no dispute was found in the README, licence, or commit titles (inference).
  A crates.io search for "chd" lists other readers, among them `chdlady`, `rc-chd`, and a second `chd-rs`,
  all first published in 2026 and none evaluated here (crates.io API; research log).
- **libchdr.**
  Walled in the [register][reg]; its README says the code is "based off of MAME's old C codebase",
  with version 5 support backported from MAME's current code, under BSD-3-Clause
  ([libchdr README][libchdr]); its [licence file][libchdr-lic] names one holder and no MAME author (observed).
  MAME's terms do not reach versions before 0.172,
  so code from MAME's older C carries the older terms unless its authors relicensed it ([R0-03][r03-dep]),
  and those terms are non-commercial ([R1-25][r25-mame]).
  If the oldest parts were never relicensed,
  a GPL-3.0 program linking libchdr would carry a non-commercial term that GPL-3.0 section 7 does not allow (inference).
  PCSX2 bundles it and Play takes a fork as a submodule
  ([PCSX2 `3rdparty`][pcsx2-3rd]; [Play `.gitmodules`][play-gm]; observed);
  RetroArch carries a copy ([R1-63][r63-scope]), and the register closes ares's bundled copy ([register][reg]).
- **MAME's CHD code.**
  MAME is walled; its documentation says "A great majority of files
  (over 90% including core files)
  are under the 3-Clause BSD License"
  ([MAME licence][mame-lic]),
  but its CHD files' licence sits in header comments inside walled code and was not read (research log).
- **Advisory.**
  RUSTSEC-2026-0344 records that `ruzstd` before 0.9.1 let a crafted input under 128 KB allocate several gigabytes,
  fixed by bounding each block's output ([RustSec][rustsec]). jgenesis's lock file still resolves `ruzstd` 0.8.3 through
  `chd` 0.3.4, and builds C zstd through both `chd` and `zip` ([jgenesis `Cargo.lock`][jg-lock]; observed); chd-rs moved
  to `zrip` on 2026-10-16 (commit titles; observed).
- All the declared licences above except UnRAR's fall among ADR 0006's GPL-3.0-compatible examples
  or offer one compatible choice ([ADR 0006][adr6], "Open tier"); `libbz2-rs-sys`, pulled by `zip`,
  declares "bzip2-1.0.6", which was not checked against the GNU list (research log).

### Keys, checks, and provenance by format

- The § 1201 claims found against emulators all concern encrypted systems ([R0-02][r002-sys]),
  and R0-02 recommends that, where an encrypted system is taken up, only decrypted input be accepted,
  with no decryption code, keys, or links to tools ([R0-02][r002-rec]).
  So whether reading a format needs a key is the line that sorts formats by risk (inference).
- **Key-free as dumped:** cartridges of the Game Boy, GBA, NES, SNES, Genesis, and N64; discs of the PS1, Saturn,
  GameCube, and retail PS2; and CHD containers of these
  (inference from [R1-15][r15-legal], [R1-16][r16-legal], [R1-17][r17-legal], [R1-18][r18-legal], [R1-19][r19-legal],
  and [R1-23][r23-legal]).
  N64 lock-out seeds are treated as key material and not recorded ([R1-16][r16-tier]).
- **Formats that force key handling:** Switch containers, Wii U `.wud` and `.wux`, retail PSP and Vita content,
  PS3 to PS5 executables, Xbox 360 XEX, DSi content, and encrypted arcade boards
  ([R1-14][r14-opts]; [R1-17][r17-legal]; [R1-20][r20-legal]; [R1-21][r21-legal]; [R1-24][r24-legal];
  [R1-12][r12-legal]; [R1-25][r25-legal]).
- **WIA and RVZ carry a key.**
  Each Wii partition record holds its 128-bit title key in clear for re-encryption, and the document adds:
  "This key can be used directly, without decrypting it using the Wii common key."
  ([`docs/WiaAndRvz.md`][dol-wia], L104).
  A reader that serves decrypted data needs no key operation;
  writing a console-readable image back would mean encrypting with the stored key (inference).
  This corrects [R1-17][r17-legal], which infers that converting an RVZ back implies the common key.
- **Key-free alternatives:** Wii U `.wua` files are ordinary ZArchive files,
  zstd in 64 KiB blocks with a SHA-256 of the whole archive and no key field, under MIT No Attribution
  ([ZArchive README][zarchive]); Cemu says `.wua` needs no keys ([R1-17][r17-legal]).
  The 3DS `.3dsx` and the Switch `.nro` are homebrew executable formats that mention no encryption
  ([3dbrew, "3DSX Format"][3dsx]; [SwitchBrew, "NRO0"][nro]; observed).
- **Logos in titles.**
  The 3DS ExeFS holds a `logo` file of "distribution licensing Binary data"
  ([3dbrew, "ExeFS"][exefs]), an LZ11-compressed archive ending in an HMAC-SHA256 ([3dbrew, "Logo"][logo]).
  So the logo arrives in the user's decrypted title, and drawing it needs no key, while verifying it would (inference);
  this answers the storage question [R1-13][r13-legal] left open.
- **PS1 subchannel data.** libretro's page says
  that protected PAL games need an SBI subchannel file beside the BIN/CUE files,
  in its words to "get past the copy protection"
  ([libretro, "Beetle PSX HW"][lr-bpsx], "Playing PAL copy protected games";
  that page's "BIOS" section holds a firmware checksum table and is not to be read).
  [R1-18][r18-rec] recommends reading the data when the user's image carries it and leaves SBI files here: "never ship,
  link, or describe how to make one".
  An SBI file holds data from the user's own disc, as a subchannel image does,
  and reading either returns what the drive would; the risk lies in shipping, linking,
  or describing SBI files as a way past the protection (inference).
- **Floppy protection.**
  WOZ 2.1 says "To circumvent these kind of copy protection checks, the WOZ format uses a Track Map"
  ([Applesauce, WOZ 2][woz]);
  in context the map reproduces the disk's layout (inference), and the page states no licence or terms
  (searched for "copyright", "licen", "permission", "public domain", and "royalt").
  The SPS IPF library is non-commercial and closed ([R1-27][r27-fmt]),
  and softpres.org is now one page with no IPF document
  ([softpres.org][softpres]; observed), so the IPF specification's terms are unread.
- **Kraken and BCPack.**
  RAD offers Oodle as an evaluation SDK by email and publishes no specification
  ([RAD, "Oodle"][oodle]).
  ooz calls itself an open source decompressor for the Oodle formats, states no licence or origin,
  and suggests taking Oodle's libraries from a free game
  ([ooz README][ooz]);
  if it was reverse engineered from RAD's binaries, ADR 0006's decompilation test may apply (inference).
  Its tier is settled here as walled, for a licence that is not stated
  (ADR 0006), and the pull request proposes that register line.
- **Databases.**
  No-Intro, Redump, and libretro-database differ in licence ([register][reg]);
  checksums and save types are not original works, but the EU database right may still apply ([R0-03][r03-dep]),
  and the project's rules bar copying lists of checksums ([conventions][consts]).

### How files reach the core on each host

- **Android.**
  The Storage Access Framework lets the user grant a directory tree, but not, from Android 11,
  the root of internal storage or of an SD card; a grant lasts until restart unless persisted,
  and is lost when the document moves ([Android, "Access documents"][and-saf]).
  Google Play's policy lists among invalid uses of All files access "Any File selection activity
  where the user manually selects individual files"
  ([Play policy][play-afa]),
  and for files a user selects to import or process it points to the Storage Access Framework,
  with MediaStore for media files (same page); an emulator is not among the permitted uses (inference).
  Azahar's Vanilla build uses a faster file method that "isn't permitted on the Google Play store"
  ([Azahar README][az-readme], L42-L44),
  and its Play manifest removes All files access with the comment "These permissions aren't allowed by Google.
  We asked, and they declined." ([Play manifest][az-gp], L3-L5);
  this names the permission [R1-13][r13-apps] left unnamed.
- Each of the three path-based Android ports examined added a bridge from a grant to a descriptor:
  Dolphin rewrites the paths its core builds into content addresses with a heuristic it admits a provider could break
  ([ContentHandler.kt][dol-ch], L14-L38, L250-L258);
  PPSSPP has a full content-address storage layer
  ([AndroidStorage.h][pp-and], L9-L92)
  and scoped-storage support in 1.12 followed by fixes named in 1.13 and 1.16
  ([history.md][pp-hist], L210, L429, L483);
  RetroArch added the framework in 1.22.1, opens files as POSIX descriptors,
  and documents that a rename which replaces a file is not atomic and that a move between folders needs API level 24
  and a provider that supports moves ([CHANGES.md][ra-changes], L217; [vfs_implementation_saf.h][ra-saf], L36-L110,
  rename at L106-L110).
  The pattern (inference): a descriptor is the narrow waist, not a path.
- Android Auto Backup holds 25 MB per app
  ([Android, "Auto Backup"][and-backup]), less than one PPSSPP state of about 38 MB ([R1-44][r44-states]; calculated).
- **iOS.**
  An app's files sit in its sandbox ([Apple, "File System Basics"][apple-fs], an archived guide of 2018).
  Apple's current backup page says of `tmp` and `Library/Caches`: "The system periodically purges these directories,
  so iCloud Backup excludes them by default"; large re-downloadable files can be marked excludable,
  but files the user imports are not to be excluded ([Apple, "Optimizing your app's data for iCloud Backup"][apple-bk]).
  A document picker can return a folder from any provider as a security-scoped address,
  used under a file coordinator and kept across launches as a bookmark; the user can revoke it in Settings,
  so the app must be ready for access to fail ([Apple, "Providing access to directories"][apple-dirs]).
  Provenance imports games into its own storage through WebDAV, AirDrop, the Files app, and Safari downloads,
  and tvOS can clear app storage at any time ([R1-66][r66-ios]).
  Importing doubles the space a multi-gigabyte disc takes, while a bookmark avoids the copy
  but can fail at any open (inference).
- **Web.**
  The picker that opens a user's file works in Chrome and Edge only
  ([MDN, showOpenFilePicker][mdn-pick]);
  the origin-private file system is widely available, invisible to the user, and lost when site data is cleared
  ([MDN, OPFS][mdn-opfs]);
  local storage is 5 MiB per origin, and with cross-site tracking prevention on,
  Safari deletes script-written data of an origin without user interaction in seven days of use
  ([MDN, quotas][mdn-quota]).
  jgenesis's web build reads the whole file into memory, keeps saves and user-supplied BIOS files in IndexedDB,
  and offers only CHD for discs ([jgenesis-web `lib.rs`][jg-web], L776-L822, L928-L950; [save.rs][jg-save]);
  a single-file picker cannot hand over a cue sheet's BIN files, which is why CHD fits (inference).
  TetaNES stores files in local storage as base64 ([wasm.rs][tn-wasm], L12-L67), so 5 MiB holds about 3.75 MiB of data
  (calculated: 5 x 3/4).

### Streaming, mapping, and file contracts

- **Whole in memory:** ares and jgenesis-web.
  Simple, but a GameCube disc of 1.5 GB or a Switch card of up to 32 GB
  ([R1-07][r107]; [R1-08][r108]) cannot be held on a phone (inference).
- **Chosen at open:** jgenesis's disc reader is opened by path,
  either over a host file it "will read from the filesystem as needed" or over the whole image in memory;
  only its per-format readers accept any seekable source ([reader.rs][jg-reader], L21-L60, L96-L169; observed).
- **Read-ahead:** PCSX2 decompresses on its own thread with two buffers,
  and precaches a whole image only after checking memory and keeping a 2 GiB reserve
  ([ThreadedFileReader.h][pcsx2-tfr-h], L57-L85; [ThreadedFileReader.cpp][pcsx2-tfr], L254-L283).
- **Block cache:** Dolphin reads every disc through one factory,
  with a block cache of settable chunk size in front of compressed images and drives
  ([Blob.h][dol-blob], L6-L14, L107-L186).
- **Mapping is not free:** the libretro header warns that a mapped file shortened by another process faults,
  as can a removable or network drive
  ([libretro.h][ra-h], L4577-L4596),
  and the `memmap2` crate marks file maps unsafe because a file modified "in
  or out of process" makes using the map undefined behaviour ([memmap2][memmap2], "Safety").
- **libretro's file contract** is the fullest found
  (inference; [R1-63][r63-content]):
  paths are opaque strings that may name a drive file, a URL, or an archive member; the interface is versioned,
  from open, read, write, seek, and close up to positional reads callable from several threads, borrowed views,
  and read-only mapping; and every newer call can answer that it cannot serve this file,
  after which the core falls back to plain reads ([libretro.h][ra-h], L3886-L3926, L4272-L4560).
  A core can also take content as a buffer the frontend loads, which lets the frontend patch it ([R1-63][r63-content]).
- The `directories` crate gives locations for Linux, macOS, and Windows only
  ([directories][dirs]; observed), so Android, iOS, and the web need their own save locations.
- Syncing game images and user firmware to a cloud copies them to a third party, a recorded legal risk
  ([R1-65][r65-sync]; [R1-66][r66-saves]); [R1-92][r92-impl] places save sync later.

## Options and trade-offs

The first four options are ways to read formats, and the last two are file interfaces.
They combine: a choice from each group is needed.

### 1. Rustalgia's own reader for every format

- **What:** own readers for headers, cue sheets, CHD, zip, patches, and later RVZ and CSO, with no third-party parser.
- **Costs:** CHD alone needs deflate, LZMA, FLAC, Huffman, and Zstandard decoders
  ([MAME, "chdman"][chdman]);
  CHD has only MAME's documents and RetroArch's measured description, RVZ only Dolphin's document,
  and CSO no published specification (inference; CSO from memory); every parser is new attack surface (inference).
- **Gains:** no licence or provenance question; one error and bounds policy across formats;
  readers built around the byte-source interface from the start (inference).
- **Used by:** jgenesis's own cue-sheet parser ([cuebin.rs][jg-cue]); ares's own IPS and BPS appliers
  ([ips.hpp][ares-ips]; [apply.hpp][ares-bps]);
  RetroArch's own CHD reader, written from measurement ([FORMAT.md][ra-fmt]).

### 2. Existing Rust crates where licences allow

- **What:** own code for headers, cue sheets, and patches, which are small; crates for CHD (`chd`), zip
  (`zip` with deflate only), and later 7z (`sevenz-rust2`).
- **Costs:** default features pull C code and stale decoders, as jgenesis's lock shows ([jg-lock][jg-lock]);
  chd-rs has one licence holder despite commit titles about porting
  ([LICENSE.md][chdrs-lic]; [commits][chdrs-log]),
  and its CHD versions 1 to 4 are less tested
  ([chd-rs README][chdrs], L97-L98); upstream advisories must be tracked ([RustSec][rustsec]).
- **Gains:** every licence in the table except UnRAR's is GPL-3.0-compatible
  (bzip2-1.0.6, pulled in by `zip`, is unchecked);
  chd-rs covers every chdman codec in pure Rust, so mobile and web builds need no C toolchain
  (inference from [Cargo.toml][chdrs-cargo]); it has had a fuzzer since 2022 ([commits][chdrs-log]; observed).
- **Used by:** jgenesis (`chd`, `zip`, `sevenz-rust`; [Cargo.lock][jg-lock], observed), and two studied Rust emulators
  (`zip`, `flate2`) ([R1-67][r67]).

### 3. A Rust reimplementation of CHD

- **What:** read CHD through chd-rs, or an own reader written from chdman's documentation and RetroArch's description.
- **Costs:** chd-rs is slower than libchdr by its own account
  ([chd-rs README][chdrs], L13);
  an own reader repeats work chd-rs has done;
  RetroArch's generated test images come from known input but cover only chdman 0.264 and version 5,
  and its Zstandard and version 1 to 4 checks rest on archived and commercial images of no stated origin
  ([FORMAT.md][ra-fmt], L9-L35, L851; observed).
- **Gains:** no MAME-descended code, by chd-rs's own account
  (inference; see its [commit titles][chdrs-log]);
  an own reader avoids it only if it does not use `FORMAT.md` section 9.4
  ([FORMAT.md][ra-fmt], L985-L990);
  pure Rust on every host; subchannel data kept by default ([Cargo.toml][chdrs-cargo]).
- **Used by:** jgenesis through chd-rs ([Cargo.lock][jg-lock]; observed); RetroArch's own reader ([FORMAT.md][ra-fmt]).

### 4. Binding libchdr

- **What:** link the C library through a `-sys` crate, as PCSX2, Play, RetroArch, and ares bundle it.
- **Costs:** libchdr is walled, and its pre-0.172 MAME lineage could put a non-commercial term into a GPL-3.0 program
  ([R0-03][r03-dep]; [R1-25][r25-mame]); a C toolchain on every host; C parsing of untrusted images (inference).
- **Gains:** the most widely used and fastest CHD reader in the studied emulators
  (inference from the consumers above and [chd-rs README][chdrs], L13).
- **Used by:** PCSX2, Play, RetroArch, and ares
  ([PCSX2 `3rdparty`][pcsx2-3rd]; [Play `.gitmodules`][play-gm]; [R1-63][r63-scope]; [register][reg]).

### 5. A virtual file system supplied by the frontend

- **What:** the core asks the frontend for a byte source by name, with size, positional reads,
  and optional capabilities such as mapping, and hands saves and states back as bytes.
- **Costs:** a contract to design and version; a thin layer over each host's file system;
  companion files such as a cue sheet's BIN files must be requested by name (inference).
- **Gains:** fits Android descriptors, iOS bookmarks, and the web's private file system without path rewriting;
  lets the frontend choose streaming, memory, or mapping per host; lets a core run headless in tests
  (inference from [Streaming, mapping, and file contracts](#streaming-mapping-and-file-contracts)).
- **Used by:** libretro's versioned file interface ([R1-63][r63-content]); the frontend supplies file access in PCSX2,
  Dolphin, Play, and PPSSPP ([R1-90][r90-bound]; inference there).

### 6. Host paths in the core

- **What:** the core opens files by path through the standard library, and each frontend passes a path.
- **Costs:** for a game file the user picks from any folder, Android offers no path outside All files access
  (inference from [Android, "Access documents"][and-saf]),
  which Google Play refused to Azahar
  ([Azahar Play manifest][az-gp]);
  Dolphin and PPSSPP later added translation layers with known faults
  ([ContentHandler.kt][dol-ch]; [history.md][pp-hist]); the web has no paths.
- **Gains:** least code on desktop hosts.
- **Used by:** SameBoy, SkyEmu, and TetaNES keep file access in the core ([R1-90][r90-bound]).

### Recommendation

The owner decides; the pull request lists this.

Take option 2, with option 3 through chd-rs for CHD, and option 5 as the file interface; leave out options 4 and 6.
Option 2 gives open-tier readers for every first-release container;
chd-rs avoids the libchdr question that only a reader session in [`R4-04`][n404] can settle; option 5 serves Android,
iOS, and the web without the translation layers path-based ports needed.
Headers, cue sheets, and patches are Rustalgia's own (option 1).

The first-release format set, for the systems that release covers:

| Class | First release | Later, with its systems | Not supported |
|---|---|---|---|
| Cartridges | raw; iNES, NES 2.0; SNES copier headers; N64 orders | `.3dsx`, `.nro` homebrew | encrypted ones |
| Archives | zip, stored and deflate only | 7z | RAR |
| Discs | BIN/CUE, ISO, CHD with subchannel kept | RVZ, WIA, CSO, GDI, `.wua` | `.wud`, `.wux`, PKG, NSP, XCI |
| Patches | IPS, BPS, UPS in memory; BPS and UPS checksums enforced | xdelta, PPF | none |
| Floppies | none | WOZ | IPF through the SPS library |
| Subchannel | the user's image, or an SBI file beside it | none | shipped or linked SBI files |
| Saves | raw battery files, with the shared clock trailer | memory cards | none |

- Rustalgia writes only saves and its own states; it converts no image (inference: nothing in the evidence needs it).
- An N64 image is read as big-endian, as N64brew asks;
  another order is converted only where something other than a fixed value in the first four bytes identifies it
  ([N64brew][n64-hdr]; inference).
- Discs are never read from archives, as jgenesis decides ([archive.rs][jg-arch]); CHD already compresses.
- RVZ and WIA are read for their decrypted data; the stored title key is never used,
  and no conversion back to an encrypted image is offered (inference from [`docs/WiaAndRvz.md`][dol-wia]).
- An SBI file is described as the disc's own subchannel data, never as a way past a protection,
  and no SBI file is shipped, linked, or explained how to make ([R1-18][r18-rec]).

## Implications for Rustalgia

- **Core boundary ([`R2-10`][ph2]).**
  From option 5: media only through a frontend-supplied byte source with size, positional reads,
  and opens that can fail late; companion files by name; mapping optional, with a fallback;
  saves and states out as bytes, kept apart and guarded against an older state's load
  ([Save data](#save-data); [`R2-08`][ph2]); user firmware through the same interface, never synced ([`R2-12`][ph2]).
  This is likely an ADR on the file contract.
- **iOS ([`R3-02`][ph3]).**
  Choose between importing into the sandbox and keeping security-scoped bookmarks,
  and keep saves out of `tmp` and `Library/Caches`, which the system purges.
- **Android ([`R3-04`][ph3]).**
  Plan for the Storage Access Framework from the start,
  with a descriptor bridge in the frontend and no All files access; do not rely on Auto Backup for saves,
  since one disc-system state exceeds it.
- **Fuzzing ([`R5-11`][ph5]).**
  Fuzz the cue-sheet parser, the patch appliers, and chd-rs first, bounding lengths taken from the file,
  as PPSSPP's 8 GiB cap and RUSTSEC-2026-0344 show is needed
  ([Rust and C libraries](#rust-and-c-libraries-and-their-licences)).
- **Dependencies ([`R4-13`][n413]).**
  Turn off default features of `zip`; keep `chd`'s pure-Rust defaults, including the one that keeps subchannel data;
  deny `unrar`; and gate the tree with cargo-deny's licence list ([R0-03][r03-dep]) and advisories ([RustSec][rustsec]).

## Open questions

- Was the older MAME code that libchdr is based on relicensed, and what licence do MAME's CHD files carry?
  A reader session in [`R4-04`][n404], started by the owner, can compare the histories and read the header comments.
- Is chd-rs fast enough on phones with its pure-Rust codecs,
  and does a CHD made from a LibCrypt disc keep its subchannel data?
  A phase 5 spike can measure both on CHD images that chdman makes from non-game
  or homebrew input with synthesised subchannel data ([`R5-11`][ph5] or a new item); no game image is used.
- What is the PlayStation 1 executable format, as [R1-02][r102-oq] asks?
  No open-tier source in the register describes it
  ([Audio, video, and executable formats](#audio-video-and-executable-formats-in-the-software));
  evaluating a new one, such as an open homebrew toolchain's documentation,
  belongs with direct-load test programs in [`R2-15`][ph2] and the boot path in [`R2-12`][ph2].
- On what terms is the IPF specification published?
  softpres.org is now one page whose only link is a contact page on another host, with no IPF document (observed);
  a reply from its authors would answer it.

## Sources

Every outside source was read on 2026-12-02; a commit in an address fixes its version.
The approved notes were read at commit `77258ce` of `main`.

- Notes of this repository: [`R0-02`][r002-rec], [`R0-03`][r03-dep], [`R1-01`][r101-hdr], [`R1-02`][r102-save],
  [`R1-07`][r107], [`R1-08`][r108], the family surveys [`R1-12`][r12-legal] to [`R1-27`][r27-fmt], [`R1-90`][r90-bound],
  [`R1-92`][r92-rare], and the studies of [SameBoy][r30-state], [mGBA][r32-mem], [DuckStation][r40-state],
  [PCSX-Redux][r41-disc], [PCSX2][r42-state], [Play][r43-media], [PPSSPP][r44-states], [bsnes][r50-games],
  [Snes9x][r51-state], [Flycast][r52-disc], [Dolphin][r53-impl], [ares][r60-games], [Mesen][r61-states],
  [jgenesis][r62-parts], [BizHawk][r64-states], [RetroArch][r63-api], [Delta][r65-sync], [Provenance][r66-ios],
  and [the Rust emulators][r67]; and [ADR 0006][adr6] with the [register][reg].
- Open-tier code and documents, pinned: chd-rs [README][chdrs], [Cargo.toml][chdrs-cargo], [LICENSE.md][chdrs-lic],
  and [commit list][chdrs-log]; jgenesis [reader.rs][jg-reader], [chd.rs][jg-chd], [cuebin.rs][jg-cue],
  [archive.rs][jg-arch], [Cargo.lock][jg-lock], [web lib.rs][jg-web], and [save.rs][jg-save];
  TetaNES [wasm.rs][tn-wasm]; Dolphin [WiaAndRvz.md][dol-wia], [Blob.h][dol-blob], and [ContentHandler.kt][dol-ch];
  PPSSPP [Loaders.h][pp-load], [BlockDevices.h][pp-block], [AndroidStorage.h][pp-and], and [history.md][pp-hist];
  ares [pak.cpp][ares-pak], [ips.hpp][ares-ips], and [apply.hpp][ares-bps];
  mGBA [patch-ups.c][mgba-ups] and [vfs listing][mgba-vfs]; PCSX2 [3rdparty][pcsx2-3rd],
  [ThreadedFileReader.h][pcsx2-tfr-h], and [ThreadedFileReader.cpp][pcsx2-tfr]; Play [.gitmodules][play-gm];
  Azahar [README][az-readme] and [Play manifest][az-gp]; RetroArch [FORMAT.md][ra-fmt], [CHANGES.md][ra-changes],
  [libretro.h][ra-h], and [vfs_implementation_saf.h][ra-saf].
- Open-tier wikis and pages: NESdev [iNES][nesdev-1] (revision 23194) and [NES 2.0][nes-20]
  (revision 24719);
  SNESdev [ROM file formats][snes-fmt] (revision 858) and [ROM header][snes-hdr]
  (revision 1545);
  [N64brew ROM Header][n64-hdr] (revision 5943); 3dbrew [3DSX Format][3dsx], [ExeFS][exefs],
  and [Logo][logo] and [SwitchBrew NRO0][nro]
  (revisions not obtained);
  [libretro Beetle PSX HW][lr-bpsx]; [Applesauce WOZ 2][woz] (2.1); [softpres.org][softpres];
  [Wikipedia, Cue sheet][wp-cue] (revision 1346188450); [MAME chdman][chdman] and [MAME licence][mame-lic]
  (documentation 0.289).
- Walled or unregistered, prose only, default branches: [libchdr README][libchdr] and [licence][libchdr-lic];
  [Flips COPYING][flips-lic]; [Flips README][flips]; [xdelta README][xdelta]; [ZArchive README][zarchive];
  [ooz README][ooz]; [zstd README][zstd-c]; [lzma-rust2 README][lzma2]; [unrar.rs README][unrar-rs].
- Specifications and advisories: [APPNOTE 6.3.10][appnote]; [RFC 8878][rfc8878]; [RFC 3284][rfc3284];
  [7-Zip licence][sz-lic] and [LZMA SDK][sz-sdk]; [RAD Oodle][oodle]; [RUSTSEC-2026-0344][rustsec];
  crates.io API records and its search for "chd"; docs.rs [memmap2 0.9.12][memmap2] and [directories 6.0.0][dirs].
- Makers' documentation: Android [Access documents][and-saf] (2026-12-01) and [Auto Backup][and-backup] (2026-11-18);
  Google Play [All files access policy][play-afa];
  Apple [File System Basics][apple-fs] (2018-04-09) and [Providing access to directories][apple-dirs],
  and [Optimizing your app's data for iCloud Backup][apple-bk]; MDN [showOpenFilePicker][mdn-pick] (2026-09-11),
  [Origin private file system][mdn-opfs] (2025-07-14), and [Storage quotas][mdn-quota] (2026-01-05).

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[consts]: ../../README.md#constants-and-tables
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r002-rec]: ../policy/R0-02-legal-baseline.md#recommendation
[r002-sys]: ../policy/R0-02-legal-baseline.md#which-systems-the-claims-concern
[r002-oq]: ../policy/R0-02-legal-baseline.md#open-questions
[r002-pat]: ../policy/R0-02-legal-baseline.md#patents-recorded-as-risks
[r03-dep]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r101-hdr]: ../systems/overview/R1-01-primer-8-and-16-bit.md#headers
[r102-save]: ../systems/overview/R1-02-primer-32-and-64-bit.md#save-media
[r102-oq]: ../systems/overview/R1-02-primer-32-and-64-bit.md#open-questions
[r102-audio]: ../systems/overview/R1-02-primer-32-and-64-bit.md#audio
[r103-cpu]: ../systems/overview/R1-03-primer-sixth-generation.md#processors
[r103-audio]: ../systems/overview/R1-03-primer-sixth-generation.md#audio
[r103-input]: ../systems/overview/R1-03-primer-sixth-generation.md#timing-synchronisation-and-input
[r107]: ../systems/overview/R1-07-catalogue-sixth-generation.md
[r108]: ../systems/overview/R1-08-catalogue-modern.md
[r12-legal]: ../systems/nintendo/R1-12-nintendo-ds-family.md#legal-exposure
[r13-legal]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#legal-exposure
[r13-rec]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#recommendation
[r13-apps]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#frontends-libretro-cores-and-phone-apps
[r14-opts]: ../systems/nintendo/R1-14-nintendo-switch-family.md#which-r0-02-options-apply
[r14-rec]: ../systems/nintendo/R1-14-nintendo-switch-family.md#recommendation
[r15-legal]: ../systems/nintendo/R1-15-nes-and-snes-family.md#legal-exposure
[r16-legal]: ../systems/nintendo/R1-16-nintendo-64-family.md#legal-exposure
[r16-tier]: ../systems/nintendo/R1-16-nintendo-64-family.md#register-re-check-and-tier-calls
[r17-dol]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphin
[r17-legal]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#legal-exposure
[r18-legal]: ../systems/sony/R1-18-playstation-1-family.md#legal-exposure
[r18-rec]: ../systems/sony/R1-18-playstation-1-family.md#recommendation
[r19-legal]: ../systems/sony/R1-19-playstation-2-family.md#legal-exposure
[r19-hard]: ../systems/sony/R1-19-playstation-2-family.md#how-hard-the-family-is-to-emulate
[r20-legal]: ../systems/sony/R1-20-psp-and-vita-family.md#legal-exposure
[r20-rec]: ../systems/sony/R1-20-psp-and-vita-family.md#recommendation
[r20-ppsspp]: ../systems/sony/R1-20-psp-and-vita-family.md#ppsspp
[r20-vita]: ../systems/sony/R1-20-psp-and-vita-family.md#vita3k-and-its-forks
[r21-legal]: ../systems/sony/R1-21-playstation-3-4-5-family.md#legal-exposure
[r21-rec]: ../systems/sony/R1-21-playstation-3-4-5-family.md#recommendation
[r23-legal]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#legal-exposure
[r24-legal]: ../systems/microsoft/R1-24-xbox-family.md#legal-exposure
[r25-legal]: ../systems/other/R1-25-arcade-family.md#legal-exposure
[r25-mame]: ../systems/other/R1-25-arcade-family.md#mames-libretro-cores-and-forks
[r27-fmt]: ../systems/other/R1-27-home-computers-family.md#which-formats-carry-copy-protected-disks
[r90-bound]: ../synthesis/R1-90-functional-area-map.md#where-the-core-and-frontend-boundary-falls
[r92-rare]: ../synthesis/R1-92-feature-baseline.md#rare-features-and-who-has-them
[r92-impl]: ../synthesis/R1-92-feature-baseline.md#implications-for-rustalgia
[r30-state]: ../../emulators/nintendo/R1-30-sameboy.md#state-rewind-and-debugging
[r32-mem]: ../../emulators/nintendo/R1-32-mgba.md#memory-and-cartridge-hardware
[r40-state]: ../../emulators/sony/R1-40-duckstation.md#how-state-is-saved
[r40-scope]: ../../emulators/sony/R1-40-duckstation.md#scope
[r41-audio]: ../../emulators/sony/R1-41-pcsx-redux.md#how-audio-is-produced
[r41-disc]: ../../emulators/sony/R1-41-pcsx-redux.md#discs-memory-cards-and-system-software
[r42-state]: ../../emulators/sony/R1-42-pcsx2.md#save-states-memory-cards-and-input-recording
[r43-media]: ../../emulators/sony/R1-43-play.md#state-saves-and-media
[r44-states]: ../../emulators/sony/R1-44-ppsspp.md#save-states-and-rewind
[r50-games]: ../../emulators/nintendo/R1-50-bsnes.md#games-options-and-per-game-rules
[r50-parts]: ../../emulators/nintendo/R1-50-bsnes.md#parts-and-the-boundary
[r51-state]: ../../emulators/nintendo/R1-51-snes9x.md#how-state-is-saved
[r52-disc]: ../../emulators/sega/R1-52-flycast.md#discs-persistence-peripherals-and-networking
[r53-impl]: ../../emulators/nintendo/R1-53-dolphin.md#implications-for-rustalgia
[r53-laz]: ../../emulators/nintendo/R1-53-dolphin.md#comparison-lazuli
[r53-scope]: ../../emulators/nintendo/R1-53-dolphin.md#scope
[r60-games]: ../../emulators/multi-system/R1-60-ares.md#games-firmware-and-storage
[r61-states]: ../../emulators/multi-system/R1-61-mesen.md#save-states-rewind-movies-and-netplay
[r61]: ../../emulators/multi-system/R1-61-mesen.md
[r62-parts]: ../../emulators/multi-system/R1-62-jgenesis.md#parts-and-ownership
[r62-state]: ../../emulators/multi-system/R1-62-jgenesis.md#state-rewind-and-saves
[r63-api]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-model-and-entry-points
[r63-scope]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#scope
[r64-states]: ../../emulators/multi-system/R1-64-bizhawk.md#save-states
[r63-content]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-content-timing-video-audio-and-input
[r65-sync]: ../../emulators/multi-system/R1-65-delta.md#sync
[r66-ios]: ../../emulators/multi-system/R1-66-provenance.md#what-ios-and-tvos-impose
[r66-saves]: ../../emulators/multi-system/R1-66-provenance.md#saves-states-and-sync
[r67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[nesdev-1]: https://www.nesdev.org/w/index.php?title=INES&oldid=23194
[nes-20]: https://www.nesdev.org/w/index.php?title=NES_2.0&oldid=24719
[snes-fmt]: https://snes.nesdev.org/w/index.php?title=ROM_file_formats&oldid=858
[snes-hdr]: https://snes.nesdev.org/w/index.php?title=ROM_header&oldid=1545
[n64-hdr]: https://n64brew.dev/wiki/ROM_Header
[3dsx]: https://www.3dbrew.org/wiki/3DSX_Format
[exefs]: https://www.3dbrew.org/wiki/ExeFS
[logo]: https://www.3dbrew.org/wiki/Logo
[nro]: https://switchbrew.org/wiki/NRO0
[lr-bpsx]: https://docs.libretro.com/library/beetle_psx_hw/
[woz]: https://applesaucefdc.com/woz/reference2/
[softpres]: http://www.softpres.org/
[wp-cue]: https://en.wikipedia.org/w/index.php?title=Cue_sheet_(computing)&oldid=1346188450
[chdman]: https://docs.mamedev.org/tools/chdman.html
[mame-lic]: https://docs.mamedev.org/license.html
[chdrs]: https://github.com/SnowflakePowered/chd-rs/blob/c152b6c672d6da4c8ff67512633f91e5e2b99bf5/README.md
[chdrs-cargo]: https://github.com/SnowflakePowered/chd-rs/blob/c152b6c672d6da4c8ff67512633f91e5e2b99bf5/chd-rs/Cargo.toml
[chdrs-lic]: https://github.com/SnowflakePowered/chd-rs/blob/c152b6c672d6da4c8ff67512633f91e5e2b99bf5/LICENSE.md
[chdrs-log]: https://github.com/SnowflakePowered/chd-rs/commits/c152b6c672d6da4c8ff67512633f91e5e2b99bf5
[libchdr]: https://github.com/rtissera/libchdr
[libchdr-lic]: https://github.com/rtissera/libchdr/blob/master/LICENSE.txt
[jg-reader]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/cdrom/src/reader.rs
[jg-chd]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/cdrom/src/reader/chd.rs
[jg-cue]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/cdrom/src/reader/cuebin.rs
[jg-arch]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/archive.rs
[jg-lock]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/Cargo.lock
[jg-web]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-web/src/lib.rs
[jg-save]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-web/src/save.rs
[tn-wasm]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/sys/fs/wasm.rs
[dol-wia]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/docs/WiaAndRvz.md
[dol-blob]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/DiscIO/Blob.h
[dol-ch]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/utils/ContentHandler.kt
[pp-load]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/Loaders.h
[pp-block]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/FileSystems/BlockDevices.h
[pp-and]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Common/File/AndroidStorage.h
[pp-hist]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/history.md
[ares-pak]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/mia/pak/pak.cpp
[ares-ips]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/nall/nall/ips.hpp
[ares-bps]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/nall/nall/beat/single/apply.hpp
[mgba-ups]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/util/patch-ups.c
[mgba-vfs]: https://github.com/mgba-emu/mgba/tree/c4fe856f2b33d116b8f54267359d4c81653759f6/src/util/vfs
[pcsx2-3rd]: https://github.com/pcsx2/pcsx2/tree/3428caf4004baaba2563d28d4e48b17d87877d3a/3rdparty
[pcsx2-tfr-h]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/CDVD/ThreadedFileReader.h
[pcsx2-tfr]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/CDVD/ThreadedFileReader.cpp
[play-gm]: https://github.com/jpd002/Play-/blob/1f27232772e484bfb79364b751b84f41f4c87481/.gitmodules
[az-readme]: https://github.com/azahar-emu/azahar/blob/785aceab688603f54b561338141b19516d680067/README.md
[az-gp]: https://github.com/azahar-emu/azahar/blob/785aceab688603f54b561338141b19516d680067/src/android/app/src/googlePlay/AndroidManifest.xml
[ra-fmt]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/formats/chd/FORMAT.md
[ra-changes]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/CHANGES.md
[ra-h]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro.h
[ra-saf]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/vfs/vfs_implementation_saf.h
[flips]: https://github.com/Alcaro/Flips
[flips-lic]: https://github.com/Alcaro/Flips/blob/master/COPYING
[xdelta]: https://github.com/jmacd/xdelta
[zarchive]: https://github.com/Exzap/ZArchive
[ooz]: https://github.com/powzix/ooz
[zstd-c]: https://github.com/facebook/zstd
[lzma2]: https://github.com/hasenbanck/lzma-rust2
[unrar-rs]: https://github.com/muja/unrar.rs
[appnote]: https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT
[rfc8878]: https://www.rfc-editor.org/rfc/rfc8878.txt
[rfc3284]: https://www.rfc-editor.org/rfc/rfc3284.txt
[sz-lic]: https://www.7-zip.org/license.txt
[sz-sdk]: https://www.7-zip.org/sdk.html
[oodle]: https://www.radgametools.com/oodle.htm
[rustsec]: https://rustsec.org/advisories/RUSTSEC-2026-0344.html
[memmap2]: https://docs.rs/memmap2/0.9.12/memmap2/struct.Mmap.html
[dirs]: https://docs.rs/directories/6.0.0/directories/struct.ProjectDirs.html
[and-saf]: https://developer.android.com/training/data-storage/shared/documents-files
[and-backup]: https://developer.android.com/identity/data/autobackup
[play-afa]: https://support.google.com/googleplay/android-developer/answer/10467955
[apple-fs]: https://developer.apple.com/library/archive/documentation/FileManagement/Conceptual/FileSystemProgrammingGuide/FileSystemOverview/FileSystemOverview.html
[apple-dirs]: https://developer.apple.com/documentation/uikit/providing-access-to-directories
[apple-bk]: https://developer.apple.com/documentation/foundation/optimizing-your-app-s-data-for-icloud-backup
[mdn-pick]: https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker
[mdn-opfs]: https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system
[mdn-quota]: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
[n404]: ../rust-stack/R4-04-rust-with-c-and-cpp.md
[n413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
