---
title: "Audio: synthesis and resampling"
roadmap_item: R2-06
status: approved
date: 2026-12-02
---

# Audio: synthesis and resampling

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the hardware asks for](#what-the-hardware-asks-for)
  - [Point sampling, and filtering every native cycle](#point-sampling-and-filtering-every-native-cycle)
  - [Band-limited step synthesis](#band-limited-step-synthesis)
  - [Native-rate chip models, and how exact they are](#native-rate-chip-models-and-how-exact-they-are)
  - [Programmable DSPs: low against high level](#programmable-dsps-low-against-high-level)
  - [Resamplers: windowed sinc, polynomials, and pre-filters](#resamplers-windowed-sinc-polynomials-and-pre-filters)
  - [Mixing sources at different rates](#mixing-sources-at-different-rates)
  - [What the output stage asks of the core](#what-the-output-stage-asks-of-the-core)
  - [Rust crates and SIMD](#rust-crates-and-simd)
  - [How audio is tested](#how-audio-is-tested)
  - [Licences and provenance of sound cores](#licences-and-provenance-of-sound-cores)
- [Options and trade-offs](#options-and-trade-offs)
  - [Band-limited step synthesis per channel](#band-limited-step-synthesis-per-channel)
  - [Every native cycle, then filter and decimate](#every-native-cycle-then-filter-and-decimate)
  - [Native-rate generation with a high-quality resampler](#native-rate-generation-with-a-high-quality-resampler)
  - [Per-chip cores from other projects](#per-chip-cores-from-other-projects)
  - [Own cores written from public descriptions](#own-cores-written-from-public-descriptions)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should synthesise each console's sound and bring it to the host's sample rate,
and what the core must hand the frontend.

The answer is two engines behind one output: channels whose level only steps between values
(tone, pulse, wave, and noise)
are synthesised with band-limited steps straight at the output rate,
and chips that compute a new value every native sample
(FM operators, sample voices, DSPs)
run at their native rate into one windowed-sinc resampler per source, in two quality tiers, before a single mix.
The chip models are Rustalgia's own, written from public descriptions;
another project's core is a dependency only where its licence and the provenance of its data tables pass,
a test that no FM core considered here has yet been shown to pass.

What matters most to Rustalgia is the contract: the core outputs stereo frames at a rate the frontend sets,
accepts a small ratio correction at any time, labels each block with the emulated time it covers,
and keeps its synthesis and resampler state in save states, while rate control, buffering,
and the host device belong to the frontend ([R2-07][rm], [R2-10][rm], [R4-06][rm]).
Fixed tables taken from chip ROM, such as FM instrument patches and
(by R1-01's inference) the SNES interpolation table, are a provenance hazard that this design routes around.

## Scope

- Question: how should Rustalgia synthesise and resample audio, and what must its cores output to the frontend?
- Covered: the synthesis methods the studied emulators use, resamplers and their measured or stated quality,
  mixing of sources at different rates, the output stage only as far as it constrains the core,
  Rust crates for resampling and real-time output, and how audio is tested.
  Left to other items: frame pacing and the choice of master clock ([R2-07][rm]), the core contract
  as a whole ([R2-10][rm]), the choice of audio library on each host ([R4-06][rm]), and save-state format ([R2-08][rm]).
- Sources: this note builds by link, without repeating them, on the primers [R1-01][p01-audio], [R1-02][p02-audio],
  [R1-03][p03-audio], and [R1-04][p04-audio]; the surveys [R1-10][f10-tests], [R1-16][f16-legal], [R1-22][f22-gpgx],
  and [R1-23][f23-ymir]; the studies R1-30 to R1-67,
  each linked at its first use below and each already recording its emulator's licence, tier, and hazards;
  and the syntheses [R1-90][m90] and [R1-92][m92].
  Outside sources were read on 2026-12-02 under [ADR 0006][adr6] and the [register][reg]:
  open-tier code at pinned commits (TetaNES, SameBoy, MesenCE, ares, jgenesis, melonDS, PCSX2, RetroArch, mGBA, dust,
  rustboyadvance-ng); prose of open, walled, and unregistered repositories
  (ymfm, emu2413, Nuked-OPN2, Teakra, cpal);
  papers and documentation (Smith, Niemitalo, libsamplerate, the Rust standard library, docs.rs and crates.io pages,
  the SDL wiki, Microsoft, Android, Apple, PipeWire, and W3C pages, MDFourier); and two leads
  (Near's article on rate control, Bencina's blog).
  Nothing was built or run.
- How claims were checked: four evidence gatherers read the sources above and reported with line ranges;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  A claim that restates a linked note carries no marker of its own and keeps any marker that note gives it;
  code read at a pinned commit is described at the level of parts,
  and "(observed)" marks a description of code rather than of its comments or documentation.
- Skipped, not examined, and blocked.
  Skipped under the hazard rule: melonDS `src/SPU.cpp`, about lines 149 to 183,
  a literal SNES Gaussian interpolation table, chip ROM data by R1-01's inference.
  Not opened, as chip data: PCSX2 `pcsx2/SPU2/interpolate_table.h`; MesenCE `Core/SNES/DSP/DspInterpolation.h`;
  jgenesis `backend/snes-core/src/apu/dsp/tables.rs` and `backend/ym-opll/src/lib.rs`;
  ares `ares/component/audio/ym2413/constants.cpp` and `ares/component/audio/ym2612/constants.cpp`.
  Closed in the register and not examined: MesenCE `Core/Shared/Utilities/emu2413` and `Utilities/Audio/ymfm`,
  jgenesis `backend/snes-core/src/apu/bootrom.rs`, and TetaNES `docs`;
  TetaNES `tetanes-core/test_roms` was not opened because it holds test ROM binaries.
  The audio HLE of Dolphin, Azahar, Panda3DS, and the N64 emulators was not opened,
  because it reimplements DSP or RSP microcode.
  Blocked (research log): blargg's article on band-limited synthesis, `www.slack.net/~ant/bl-synth/`,
  which has no link because the register closes that host; repository metadata for the unregistered `aaronsgiles/ymfm`,
  `rustaudio/cpal`, and `rustaudio/dasp`, so their prose was read on the default branch with no commit;
  MDFourier's licence endpoint returned 404.
  A request to Steinberg's ASIO page redirected to an archive, which was neither stored nor opened.

## Findings

### What the hardware asks for

The primers sort the sound hardware: tone generators, Yamaha FM, sample playback by a sound processor,
and CPU-written DAC samples in the 8-bit and 16-bit era ([R1-01][p01-audio]); ADPCM sample players with sound RAM,
programmable processors such as the N64's RSP, and the GBA's FIFOs ([R1-02][p02-audio]);
uploaded DSP programs and fixed synthesisers in the sixth generation ([R1-03][p03-audio]);
and audio services emulated at a high level on modern systems ([R1-04][p04-audio]).

Seen from synthesis, these fall into three engines (inference from the primers):

| Class | Output between events | Examples |
|---|---|---|
| Stepped channels | Constant; changes when a divider expires or a register is written | PSG, NES pulse, Game Boy |
| Per-sample generators | A new value every native sample | FM, sample voices, S-DSP, SPU, SPU2, DS mixer |
| Programmable DSPs | Whatever the game's program computes | GameCube DSP, 3DS Teak, N64 RSP |

Every system needs a resampler, and where sound feeds back into processor timing, as with NES sample DMA,
audio cannot be rendered later from a log ([R1-01][p01-asks]; inference in that note).

### Point sampling, and filtering every native cycle

Reading each channel as it stands when an output sample is due is the cheapest method,
and it aliases. mGBA samples its Game Boy channels that way
(inference in that note),
and its 0.10.0 post names audio the third costliest part after video and the processor ([mGBA][s32]);
SkyEmu band-limits only square-wave edges and reads the DS's 16 channels
once per output sample with no interpolation ([SkyEmu][s33]).
The mechanism is stated in TetaNES's tests: a square wave's harmonics run past the output Nyquist frequency,
and point sampling folds them into the audible band, where no later filter can separate them from real content
([`band_limited.rs`][teta-bl], L294-L299).

The opposite method produces a sample every native cycle
and filters it down. ares's NES APU mixes its channels through tables built from non-linear mixing formulas
and attaches the console's two high-pass filters (90 Hz and 440 Hz) and one low-pass (14 kHz) to its stream
([`fc/apu/apu.cpp`][ares-apu], L19-L71; observed).
jgenesis's NES core takes one sample per CPU cycle, 1,789,772.7 Hz on NTSC, removes DC offset with a 5 Hz high-pass,
and passes the stream to a resampler the user picks ([`nes-core/src/audio.rs`][jg-nes], L15-L135; observed).
The cost follows the clock whatever the music does: about 29,780 input samples per NTSC frame
(calculated, 1,789,772.7 Hz divided by 60.0988 Hz, the frame rate from the same file, L17).

### Band-limited step synthesis

For stepped channels, each change of level is added
as a precomputed band-limited step at its position between output samples,
and output samples are read from the running sum, so nothing above Nyquist is created.
TetaNES gives the cost argument in its source: "The cost follows the number of changes rather than the number of cycles,
which for a pulse at a typical period is a few thousand a frame against nearly thirty thousand."
([`band_limited.rs`][teta-bl], L25-L26).
The method replaced a chain of decimating filters in its 0.15.0 ([TetaNES][s67-teta]).

The parameters agree across the implementations read:

| Implementation | Phases × taps | Window, cut-off | Licence |
|---|---|---|---|
| TetaNES | 32 × 16, each phase normalised to sum to one | Blackman, at Nyquist | MIT OR Apache-2.0 |
| SameBoy | Built once at start; size in `Core/apu.h`, not read | Blackman, 15/16 of Nyquist | Expat |
| blip_buf 1.1.0, bundled in MesenCE | 32 × 16 | built-in high-pass | LGPL-2.1 or later |

Sources: [`band_limited.rs`][teta-bl], L50-L60 and L106-L131; [SameBoy `Core/apu.c`][sb-apu], L9-L76;
[blip_buf `.cpp`][blip-c], L1-L53, and [`.h`][blip-h], L25-L60 (all observed).
TetaNES's file justifies 32 phases as keeping timing error under a third of a microsecond and 16 taps as
where ripple falls below the 16-bit noise floor; those are its author's figures, not measured here.
Whether TetaNES derived its sizes from blip_buf is not stated in its file. blip_buf also limits a time frame to 4,000
samples and the clock-to-sample ratio to 2^20 ([`.h`][blip-h]).
A cut-off exactly at Nyquist leaves the transition band straddling it, so a little energy above it folds back below it;
SameBoy's 15/16 gives up some top-octave bandwidth to reduce that (inference from the two choices).

SameBoy replaced a box filter with this method in 1.0 ([SameBoy][s30]);
Mesen feeds its NES level changes to blip_buf at 96 kHz
before its shared resampler ([Mesen][s61]). melonDS uses blip_buf differently, as a plain resampler:
it mixes 16 channels at the native rate, one event every 1,024 system cycles
(704 in its 47 kHz mode),
feeds the difference between successive mixed samples, and skews the input rate for rate control
([`src/SPU.cpp`][mel-spu], L302-L311, L1012-L1028, and L1179-L1183; observed).
That rate is about 32,728.5 Hz (calculated from a 33,513,982 Hz bus clock, which is from memory).

TetaNES tests the property directly: a step settles at its amplitude from every sub-sample position,
levels carry across reads, a step half a sample later moves the waveform half a sample,
and a 5 kHz square synthesised both ways is measured with a single-bin Hann-windowed transform at 20.9 kHz,
where its 13th harmonic (65 kHz) folds at 44.1 kHz; the band-limited version must be at least ten times lower there
([`band_limited.rs`][teta-bl], L203-L379; observed).
Ten times in amplitude is a 20 dB bar, a modest one (calculated).
Another test checks that a block fits its buffer at 0.25× speed with rate control at its 5 % clamp,
the combination its comment names as the one that would overrun it ([`band_limited.rs`][teta-bl], L207-L237; observed).

The method fits only outputs that are constant between changes.
For FM operators, interpolated voices, and DSP output it reduces to resampling a native-rate stream,
as in melonDS (inference).

### Native-rate chip models, and how exact they are

FM, PCM, and DSP chips are modelled as generators
that produce one sample per native period. ares's YM2612 computes one stereo sample per call across six channels
and four operators; a source comment says it is not per cycle but accounts for operator pipelining;
it models the DAC's crossover distortion, with the YM3438 behaviour present only as commented-out lines,
and builds its log-sine and exponent tables at power-on from formulas ([`ym2612.cpp`][ares-ym], L12-L180; observed).
So its chip revision is not selectable at run time at this commit (observed), which the Sega survey asks
for ([R1-22][f22-impl]). jgenesis's YM2612 is stepped by its own divider
and also computes its tables from formulas ([jgenesis][s62]).

MesenCE drives bundled cores by catch-up to the master clock:
its Master System FM unit ticks emu2413 once per 72 chip clocks while the console is ahead,
and its NES EPSM expansion ticks a ymfm core once per 144 chip clocks, realigning on a region change
([`SmsFmAudio.cpp`][mc-fm], L16-L84; [`Epsm.cpp`][mc-epsm], L55-L92; observed).
The FM rate is about 49,716 Hz (calculated from a 3,579,545 Hz chip clock, which is from memory). ymfm's README states
the same contract: cores tick forward one or more samples per call, report their rate from the external clock, and leave
rate conversion to the caller ([ymfm README][ymfm], "Clocking").

The SNES S-DSP is scheduled as 32 steps per output sample, eight voices interleaved and the echo unit in steps 22 to 30,
in MesenCE, whose comments credit anomie's DSP document "with modifications by jwdonal"
([`Dsp.cpp`][mc-dsp], L9 and L268-L330; observed).
32 steps at 32,000 Hz is one step per SPC700 cycle at 1.024 MHz
(calculated from R1-01's figures).
bsnes runs blargg's snes_spc DSP one step per call when accurate
and 32 per call in its default fast mode ([bsnes][s50]);
Snes9x needed timing hacks after taking blargg's library and regressed some games
when it took a sound CPU by bsnes's author ([Snes9x][s51]).

PCSX2's SPU2 interpolates each voice with a four-tap table indexed by phase, held in a separate file not opened;
caches decoded ADPCM per block, invalidated on DMA and memory writes; and processes every voice every sample,
audible or not, because otherwise address-match interrupts might not fire
([`SPU2/Mixer.cpp`][pcsx2-mix], L12-L24, L289-L296, and L406-L408; observed).
It is advanced lazily to the IOP's cycle count on each register write and DMA ([PCSX2][s42]).
Play shares one sound model across the PS1 SPU and both SPU2 cores and interpolates linearly ([Play][s43]),
which departs from PCSX2's four-tap table
(inference from the two).
melonDS leaves interpolation off by default because the DS hardware performs none, and offers linear, cosine, cubic,
and SNES Gaussian modes as enhancements
([melonDS][s34]; [`src/SPU.h`][mel-spuh], L46-L53 and L66-L68; [`src/SPU.cpp`][mel-spu], L99-L131, observed).

For exactness beyond these, ymfm states its own limit.
Its README, under "Accuracy", says: "The goal of these cores is not 100% digital accuracy."
It aims instead for audibly indistinguishable output, reasonable speed, and readable code,
and points to the Nuked cores for full accuracy ([ymfm README][ymfm]).
Nuked-OPN2 describes itself as cycle-accurate and based on YM3438 die-shot reverse engineering
([Nuked-OPN2 README][nuked]; walled, prose only); no cost figure was found in either README.
Users expose such choices: Genesis Plus GX offers a fast or a cycle-accurate YM2413 ([R1-22][f22-gpgx]);
Ymir's SCSP granularity runs from fastest to most accurate,
and its SCSP with DSP and sound CPU take 25 % to 30 % of the emulator thread ([R1-23][f23-ymir]);
Flycast's DSP option trades accuracy for performance ([Flycast][s52]).

Chip models are shared across systems as components: ares holds AY-3-8910, MSM5205, SN76489, T6W28, YM2149, YM2413,
and YM2612 under `ares/component/audio/`
(observed in its file listing),
and jgenesis keeps its SN76489 and OPLL in crates of their own,
the OPLL serving both the Master System FM unit and the NES VRC7, which has the same FM core with six channels,
no rhythm mode, and different fixed patches ([`ym-opll/README.md`][jg-opll]; [`ti-sn76489/README.md`][jg-psg]).

### Programmable DSPs: low against high level

For a programmable DSP the synthesiser is the game's program, and the choice is LLE against HLE.
Dolphin's HLE is its default ([R1-03][p03-hle]), faster and less accurate,
while LLE needs ROM images or a closed replacement and is interpreted on ARM64 because its recompiler is x86-64 only
(inference in that note) ([Dolphin][s53]).
On the 3DS, HLE modelled on the common DSP program broke games using another ([R1-03][p03-audio]);
Azahar runs the game's DSP program on Teakra in recurring slices ([Azahar][s36]),
and Panda3DS adds a null core that answers enough protocol for games to proceed ([Panda3DS][s37]).
Teakra is MIT ([register][reg]), and its README says its two test programs run on a 3DS and
that 3DS games all use the Teak DSP for audio ([Teakra README][teakra]).
The N64 has no synthesis hardware: its audio is RSP microcode ([R1-02][p02-audio]),
and n64js says its audio HLE derives from captured RSP disassembly and system library headers ([R1-16][f16-legal]).

### Resamplers: windowed sinc, polynomials, and pre-filters

Julius O. Smith III's method, which jgenesis names as its basis
([`sinc.rs`][jg-sinc], L1-L2),
evaluates the signal at an arbitrary time from a stored half of a Kaiser-windowed low-pass,
with linear interpolation between table entries,
and lowers the cut-off when downsampling by stepping through the table more slowly
([Smith, "Implementation"][smith-impl]).
On cost Smith writes: "Thus the higher sampling rate determines the work rate."
Each halving of the transition band roughly doubles the multiply-adds,
and his design example places the transition band so that what aliases lands above 20 kHz ([Smith][smith-impl]).
A Kaiser window to the fifth zero crossing reaches a stopband near −80 dB,
against slightly more than 20 dB for plain truncation ([Smith, "Theory"][smith-theory]).

| Resampler | Kernel | Stated or calculated rejection | Downsampling |
|---|---|---|---|
| jgenesis quality | 15 zero crossings, 512 entries each | 80 dB stopband (header) | cut-off scaled by ratio |
| jgenesis performance | 6 zero crossings, 128 entries each | 60 dB stopband (header) | cut-off scaled by ratio |
| RetroArch, normal to highest | Kaiser β 5.5 to 14.5, 8 to 128 lobes | 59 to 140 dB (calculated) | both scaled |
| ares | Sixth-order Butterworth at 22 kHz, then cubic | 9 to 23 dB at 26 to 34 kHz (calculated) | pre-filter only |
| Mesen | Fourth-order Butterworth at Nyquist, then Hermite | 6 to 25 dB at 26 to 34 kHz (calculated) | pre-filter |
| mGBA | Sinc with a flat-top window, nearest entry | not calculated | cut-off not scaled |

Sources: [`sinc/quality.rs`][jg-quality] and [`sinc/performance.rs`][jg-perf], L3-L7; [`sinc_resampler.c`][ra-sinc],
L1832-L1927; [`stream.cpp`][ares-stream], L11-L31 and L113-L127; [`HermiteResampler.cpp`][mc-herm], L87-L118,
with the filter's order in [`BiquadCascadeFilter.h`][mc-bqc], L5-L6,
and its cut-off at half the destination rate in [`BiquadFilter.cpp`][mc-bq], L4-L19; [`interpolator.c`][mgba-interp],
L18-L90, and [`audio-resampler.c`][mgba-res], L68-L98 (all observed).
The RetroArch figures come from Kaiser's formula, stopband in decibels about β / 0.1102 + 8.7 (formula from memory).
The Butterworth figures are the filters' magnitude alone,
for 96 kHz to 48 kHz in Mesen's NES path and a source far above 48 kHz in ares,
at frequencies that fold onto 14 kHz to 22 kHz (calculated).
The gap between 6 to 25 dB and 80 dB at those frequencies is the measurable difference between the
pre-filter-plus-polynomial designs and the long sinc (inference). mGBA's cut-off stays at the source Nyquist, so with a
core rate of 65,536 Hz or more and a 48 kHz host, content above 24 kHz is not removed before decimation (inference from
the code structure; not measured).

RetroArch rounds its taps up to a multiple of eight; its comment gives the cause,
a 4-tap variant whose per-phase gain ripple of 0.117 dB was audible as a slow wobble on sustained tones
as rate control swept the phase, against 0.003 dB for eight taps (the authors' measurement).
It also runs up to four halving stages ahead of the kernel for fast-forward,
crossfading 256 frames when the count changes ([`sinc_resampler.c`][ra-sinc], L121-L139 and L1913-L1927).

Polynomial interpolators are cheap and fixed in cost. ares uses a four-point cubic,
Mesen a four-point Hermite that copies samples through at a ratio of exactly one,
and jgenesis offers a six-point Hermite or its quality sinc for its 32X PWM path, whose rate the game sets
([`cubic.hpp`][ares-cubic], L28-L81; [`HermiteResampler.cpp`][mc-herm], L4-L22; [`s32x-core/src/audio.rs`][jg-32x],
L76-L91; [`cubic_resampler.rs`][jg-cubic], L1 and L54; observed).
Niemitalo's paper scores four-point third-order Hermite at 23.5 dB modified SNR for input oversampled 2×,
rising to 83.1 dB at 16×, suggests about 90 dB for 16-bit transparency,
and concludes that linear interpolation over high-ratio oversampling, perhaps 512×, is in most cases the best trade
([Niemitalo][deip], sections 7 and 9).
A 512-entry table with linear steps between entries, as in Smith and jgenesis, is that trade (inference).
Those scores assume oversampled input; a cubic run on a stream with content near its own Nyquist,
such as the SNES's 32 kHz taken to 48 kHz, sits below the paper's 2× row (inference).

Every resampler read accepts a new ratio while running: jgenesis for both rates, ares for the input rate,
Mesen for both, and RetroArch per batch
([`sinc.rs`][jg-sinc], L214-L234; [`cubic.hpp`][ares-cubic], L38-L42; [`HermiteResampler.cpp`][mc-herm], L45-L49;
[RetroArch][s63]; observed).
Resampler state is serialised in ares and jgenesis
([`cubic.hpp`][ares-cubic]; [`sinc.rs`][jg-sinc], L46 and L107; observed),
and a RetroArch commit of 2026-11-09 lets the resampler save and load its stream state
(observed in the commit title; the titles since 2026-10-01 that touch its resampler folder were listed).

Cost, as calculated from jgenesis's tables and tap formula at a 48 kHz output: 37 taps for the 53.3 kHz FM stream,
63 for the 223.7 kHz PSG with the performance kernel, and 33 for an upsampled stream;
for a Genesis with Sega CD about 269 multiply-adds per output frame, about 12.9 million a second (calculated).
With the quality kernel the PSG would need 147 taps,
so the cheaper kernel on the fastest source is a cost choice (calculated).
A four-point Hermite costs about nine multiplies per output sample
([Niemitalo][deip], table on p. 60),
plus about five multiplies per biquad per input sample for any pre-filter (calculated).

### Mixing sources at different rates

A Genesis with Sega CD and 32X has five sources at different rates: FM at 53,267.0 Hz, PSG at 223,721.6 Hz,
the CD PCM chip at 32,552.1 Hz, CD audio at 44,100 Hz, and 32X PWM at a rate the game sets
(calculated from jgenesis's dividers, [`genesis-core/src/audio.rs`][jg-gen], L179-L196,
and [`segacd-core/src/audio.rs`][jg-scd], L10-L12, with the 53,693,175 Hz master clock from memory). jgenesis resamples
each to the output rate with a kernel fitted to it, filters each at its native rate first (DC blocking, optional models
of the console's output stage), then takes the minimum count of ready samples over the sources present, applies
per-source gains, sums, and clamps ([`genesis-core/src/audio.rs`][jg-gen], L22-L298; observed).
A source that is absent is excluded from that minimum; one that is present but paused is not guarded (inference).

ares also resamples each stream and mixes in the frontend once every stream has a sample ([ares][s60]);
Mesen mixes at each core's native rate and resamples
once ([Mesen][s61]); Dolphin keeps a queue per source ([Dolphin][s53]);
MAME's stream graph resamples where rates differ ([MAME][s54]).
Resampling each source costs one resampler per source but lets each use a kernel fitted to its rate;
mixing first needs a common rate, which multi-chip consoles rarely have exactly (inference from the above).

### What the output stage asks of the core

Rate steered by how full the output buffer is appears in five of nine studies ([R1-92][m92-class]).
The caps compare as follows:

| Project | Cap on the ratio | Signal and cadence |
|---|---|---|
| RetroArch | 0.5 % by default; a separate static retune of up to 5 % at load | fill against half, each write |
| bsnes | ±0.5 % | fill, each output frame |
| Mesen | 0.25 % from nominal, 3 ms dead band, plus a slow term of up to about 0.06 % | mean latency, 3 times a frame |
| jgenesis | 0.5 % | queue length, every 20 frames |

Sources: [RetroArch][s63]; [bsnes][s50]; [Mesen][s61], with [`SoundResampler.cpp`][mc-res], L38-L63;
[`jgenesis-common/src/audio.rs`][jg-common], L64-L91,
whose comment says that adjusting the output rate works better in practice than the alternative.
Mesen's slow limit is calculated from the file as 3,600 / 180 steps of 0.003125 %, about 0.0625 %.
0.5 % is a pitch change of 8.6 cents and 0.25 % of 4.3 cents (calculated as 1200 · log2(1 + cap)).

The steady state of the fill-steered law shows why the slow term matters.
Under the law RetroArch documents, with cap d and a remaining rate mismatch m,
the buffer settles where the fill fraction is (1 − m/d) / 2, and holds only while m is below d
(calculated from the law in [R1-63][s63]).
A SNES at 60.0985 Hz on a 60 Hz display is a 0.164 % mismatch;
with d = 0.005 and no static stage the buffer sits about 34 % full instead of 50 % (calculated).
RetroArch's static retune, bsnes's user skew,
and Mesen's slow term each remove that steady mismatch so the fast term absorbs only jitter (inference).
A 50 Hz system on a 60 Hz display is a 20 % gap, outside any of these caps (calculated),
and fast-forward is outside too: Mesen switches rate control off away from 100 % speed, bsnes scales its output rate,
and DuckStation stretches time ([Mesen][s61]; [bsnes][s50]; [DuckStation][s40]).
Near's article reaches the same limits and urges variable refresh as the second mechanism
([Near, "Dynamic Rate Control"][near]; lead).

Hosts grant buffer sizes rather than honour them. cpal's requested size is approximate and may vary between call-backs,
"especially on mobile platforms" ([cpal `BufferSize`][cpal-buf]); SDL's size hint is often ignored
([SDL hint][sdl-hint]);
Apple's session takes a preferred duration from about 5 ms
(256 frames, lower on some hardware)
to a typical maximum of 93 ms (4,096 frames at 44.1 kHz) ([Apple][apple-io]);
AAudio sets the buffer in bursts and advises growing it on underruns at run time
([AAudio guide][aaudio]);
PipeWire's default quantum of 1,024 frames is 21.3 ms at 48 kHz
([PipeWire][pipewire]; calculated);
and Web Audio renders in quanta of 128 frames by default, a size the page can change through a hint
([Web Audio 1.1][webaudio], sections 2.5 and 2.6).
WASAPI reports frames queued as its padding value ([WASAPI][wasapi-pad]),
SDL 3 reports queued input bytes and takes a frequency ratio that "can be continuously changed"
([SDL ratio][sdl-ratio]; [SDL queued][sdl-queued]),
and cpal gives each call-back the instant it ran and the predicted instant its data reaches the device
([cpal timestamps][cpal-ts]).
So output latency can be measured per block with cpal, and SDL 3 alone supplies both a fill reading and a ratio
(inference from the pages).
A console core produces a frame of samples at once, so a buffer target below one frame period, 16.7 ms at 60 Hz,
underruns unless emulation runs in smaller steps (inference from PPSSPP's 40 ms target, [PPSSPP][s44]).

Bencina's rule for the audio call-back is no allocation, lock, or blocking call, with a lock-free queue between threads
([Bencina][bencina]; lead).
rubato asks less: the call-back must not block and should stay light, with no resampling there,
and it may store data in a mutex-guarded deque or a ring
([rubato][rubato], "Callback function").
jgenesis's desktop call-back locks a mutex and drains a deque, and repeats the last sample on underrun
([`mainloop/audio.rs`][jg-driver], L34-L86; observed);
dust's reader advances an atomic read position over a ring and takes a mutex only to wake the emulation thread,
and where it interpolates is not in that file
([`audio/output.rs`][dust-out], L173-L220; observed);
jgenesis's web build uses a lock-free ring
([`jgenesis-web/src/audio.rs`][jg-web], L24-L106; observed),
and rustboyadvance-ng's core depends on the lock-free ringbuf crate ([`core/Cargo.toml`][rba-cargo], L26).
Retuning can allocate: jgenesis's sinc and TetaNES's synthesiser grow buffers when a ratio no longer fits,
on the emulation side ([`sinc.rs`][jg-sinc], L222-L234; [`band_limited.rs`][teta-bl], L79-L99; observed).
Mesen and jgenesis both switch rate control off while recording, because file formats expect a constant rate
([Mesen][s61]; [`mainloop/audio.rs`][jg-driver], L234).

### Rust crates and SIMD

rubato 5.1.0 (MIT OR Apache-2.0) offers asynchronous resamplers whose ratio may change at any time,
with sinc anti-aliasing or a faster polynomial mode without it, a fixed-ratio FFT resampler,
and a "clutch" for rates a few parts per million apart; it processes in chunks,
states that its in-place call does no allocation or blocking, selects AVX, SSE3, or Neon at run time, needs Rust 1.87,
and has broken its interface in each of five major versions ([rubato][rubato]).
The studies steer by up to 0.5 %, far more than the clutch's few parts per million (inference). dasp 0.11.0 has had no
release since 2020 ([dasp][dasp], crates.io metadata).
For queues, rtrb 0.4.1 is a wait-free single-producer single-consumer ring and ringbuf 0.6.0 a lock-free one
([rtrb][rtrb]; [ringbuf][ringbuf]);
assert_no_alloc 1.1.2 aborts or warns when a marked section allocates, in debug builds ([assert_no_alloc][ana]).

On SIMD, jgenesis's sinc has AVX2 and AVX-512 paths chosen once at run time and none for Arm,
so phones and Apple silicon take its scalar loop; its tests compare each vector path with the scalar one,
the AVX2 test under Miri ([`sinc.rs`][jg-sinc], L263-L305 and L592-L775; observed).
Its FIR resampler instead compiles one loop several times through the multiversion crate
([`fir_resampler.rs`][jg-fir], L137; observed).
Portable SIMD in the standard library is still nightly-only in the documentation
for Rust 1.100.1 ([`std::simd`][std-simd]).
Changing the denormals-are-zero, rounding, or masking flags through the intrinsic is immediate undefined behaviour,
and the documentation allows another mode only inside an inline-assembly block that restores the register
before it ends ([`_mm_setcsr`][setcsr]), so a DSP cannot rely on such a mode across its loops (inference).
So subnormal values, which once made jgenesis's filtering up to 100 times slower ([jgenesis][s62]),
are prevented in the DSP itself, as ares does by adding a tiny constant to each input
([`stream.cpp`][ares-stream]; observed).

### How audio is tested

Three layers appear in the sources.
DSP properties are tested by measurement in TetaNES (above), and jgenesis tests its vector paths against the scalar one
([`sinc.rs`][jg-sinc], L592-L775; observed) and its filter design against SciPy ([jgenesis][s62]).
For whole-game regressions, TetaNES summarises a run into 16 time buckets of RMS
and mean-crossing rate compared with a tolerance, because hashing samples would make any filter, mixer,
or rate change fail every audio test; it was calibrated by perturbing a pulse timer
([`common.rs`][teta-common], L373-L440; observed).
Mesen's recorded tests hash only the frame buffer, so audio faults pass
([`RecordedRomTest.cpp`][mc-test], L30-L69; observed).
Against hardware, SameSuite's sound folder states its results on consoles by revision ([R1-10][f10-tests]),
and SameBoy passes all 61 of its sound tests ([SameBoy][s30-sum]);
MDFourier compares a console recording with an emulator's, aligned by a pulse train to about a quarter of a millisecond,
for the Mega Drive with Mega CD and the PC Engine with CD so far
([MDFourier][mdf]; [manual][mdf-manual], 3.3);
mGBA's author used it ([mGBA][s32]). libsamplerate's author names worst-case SNR, bandwidth to −3 dB,
and speed as a converter's measures ([libsamplerate, "Quality"][lsr-quality]).

### Licences and provenance of sound cores

| Core | Licence | Fit with GPL-3.0 | Provenance note |
|---|---|---|---|
| blip_buf 1.1.0 | LGPL-2.1 or later | compatible (inference) | site closed; MIT crate walled ([`R4-04`][r404-prov]) |
| ymfm | BSD-3-Clause | compatible | written for MAME; emulates the OPLL family, so may hold its patches; not checked |
| emu2413 | MIT | compatible | README thanks third parties for VRC7 and YMF281 patch sets |
| Nuked-OPN2 and its siblings | LGPL-2.1 or GPL-2.0 | LGPL open, GPL-2.0 walled ([`R4-04`][r404-lic]) | die-shot RE |
| Teakra | MIT | compatible | GBATEK credited; on-console testers of its own |

Sources: [blip_buf `.cpp`][blip-c], L1-L14; [ymfm README][ymfm], which lists the YM2413, YM2423, and YMF281,
and its licence file; emu2413's README, `github.com/digital-sound-antiques/emu2413`,
with no link because this note proposes the repository as closed,
as the register already closes MesenCE's copy as chip data; [Nuked-OPN2][nuked] and the [register][reg];
[Teakra][teakra], with its licence from the [register][reg].
That LGPL-2.1 lets a recipient apply the GPL instead is from memory.

Two hazards recur.
Fixed tables from chip ROM sit inside sound cores: the YM2413 and VRC7 instrument patches,
and the S-DSP's Gaussian interpolation table, which R1-01 infers comes from chip ROM, with copies by file name in PCSX2,
MesenCE, and jgenesis and by line range in melonDS (the files not opened, and the melonDS range skipped; see Scope).
A table copied from a chip's mask ROM may carry the chip maker's copyright where one computed from a formula does not,
and ares and jgenesis show the formula route for FM log-sine and exponent tables (inference).
For the patches and the Gaussian table no formula is known (from memory).
HLE of audio DSP programs reimplements game-library or system microcode;
Citra's account credits reverse engineering of the DSP firmware ([R1-03][p03-audio]),
so such HLE in another project is closed under ADR 0006,
and Rustalgia's own would have to be written from public behaviour
and LLE observation (inference). cpal's optional ASIO back end downloads Steinberg's SDK at build time,
whose licence was not read ([cpal README][cpal]).

## Options and trade-offs

The first three options are synthesis methods and can be combined by chip class;
the last two are about where a chip model comes from.

### Band-limited step synthesis per channel

- **What:** each stepped channel adds band-limited steps at sub-sample positions straight into an output-rate buffer.
- **Costs:** fits only channels that are constant between changes;
  needs care to keep the buffer sized for the widest ratio, as TetaNES's test for 0.25× speed at its 5 % clamp shows;
  a step table to design and test.
- **Gains:** no aliasing by construction at any host rate; cost follows level changes,
  a few thousand a frame against about 29,780 cycles on the NES; timing kept to a fraction of a sample;
  small and testable in Rust.
- **Used by:** SameBoy, TetaNES, Mesen's NES stage through blip_buf.

### Every native cycle, then filter and decimate

- **What:** sample the chip every native cycle, apply analogue-filter models, then resample.
- **Costs:** work follows the chip clock, about 29,780 inputs per NES frame whatever the music;
  denormal and SIMD care in the filter, whose input runs at the chip clock (inference).
- **Gains:** one path for every channel; analogue filters modelled directly; simple to reason about.
- **Used by:** ares's NES, jgenesis's NES.

### Native-rate generation with a high-quality resampler

- **What:** each per-sample chip runs at its native rate and feeds its own windowed-sinc resampler,
  cut-off scaled when downsampling, in a quality tier of about 80 dB
  and a cheaper tier of about 60 dB chosen by source rate, then mixes.
- **Costs:** one resampler per source, about 12.9 million multiply-adds a second for a Genesis with Sega CD;
  vector code per instruction set or a crate that dispatches; latency of half the kernel (inference).
- **Gains:** the only route for FM, PCM, and DSP chips;
  80 dB against 6 to 25 dB for the pre-filter-plus-polynomial designs; ratio retunable at any time; a published design
  (Smith).
- **Used by:** jgenesis for its Genesis-family sources
  (the 32X PWM path optionally);
  RetroArch for a core's mixed stream in its frontend. melonDS instead resamples a native-rate mix through blip_buf.

### Per-chip cores from other projects

- **What:** take a chip model as a dependency, such as ymfm for Yamaha FM or Teakra for the Teak DSP.
- **Costs:** a provenance check per core, and the bundled FM cores may carry instrument patch data
  (emu2413's README thanks third parties for patch sets; ymfm's is not checked),
  and the register closes both MesenCE copies as a precaution; ymfm is not cycle-exact by design,
  and of the cycle-exact Nuked cores the GPL-2.0 ones are walled;
  the core's clocking and state must fit Rustalgia's scheduler and save states.
- **Gains:** existing, tested work for large chips (inference);
  Teakra is MIT and covers a whole DSP with on-console tests.
- **Used by:** MesenCE (emu2413, ymfm, blip_buf), Azahar and Panda3DS (Teakra), Genesis Plus GX (Nuked).

### Own cores written from public descriptions

- **What:** Rustalgia writes each chip model, clock-independent and ticked by the caller, from maker documents,
  community references, and open-tier reading, never copying or porting.
- **Costs:** most effort per chip; patches and interpolation tables still need a clean source or a measurement.
- **Gains:** one clocking and state contract across chips; revisions selectable, such as the YM2612 against the YM3438;
  tables computed from formulas where one is known; no inherited data hazard.
- **Used by:** ares and jgenesis for their components; TetaNES for its synthesiser.

### Recommendation

The evidence favours combining the first and third options by chip class:
band-limited steps for stepped channels and native-rate generation into one windowed-sinc resampler per source,
in two tiers, for everything else, with filtering every native cycle kept for analogue-filter models
where a system needs them.
The chip models are Rustalgia's own,
with an outside core only where its licence passes and its data tables are shown to carry no chip-ROM content
(Teakra, MIT and with on-console tests, is the strongest candidate read, decided per core under [R4-04][rm]),
and for programmable DSPs LLE is the reference and HLE a fast path tested against it, written from public behaviour.
The core gives the frontend stereo floating-point frames at a rate the frontend sets,
takes a small ratio correction at any time, labels each block with emulated time,
and keeps synthesis and resampler state in save states, as the first implication details
(inference from the findings; the owner decides).

## Implications for Rustalgia

- **The core contract carries audio as frames, a nominal rate, a ratio input, and emulated-time labels.**
  The core gives stereo frames of 32-bit floating point at a nominal rate the frontend sets
  (the device's granted rate, often 48 kHz),
  takes a ratio correction within ±0.5 % at any time without allocating,
  labels each block with the emulated time it covers, never blocks or sleeps,
  offers a mode with correction off for recording, and keeps synthesis and resampler state in its save states
  (inference from the findings; no source read sets a sample format).
  This feeds [R2-10][rm] and [R2-07][rm]: the core produces, and the frontend owns rate control, buffering,
  and the measured latency, as the output-stage findings and the libretro rule in [R1-90][m90-boundary] show;
  the choice of master clock is left to [R2-07][rm].
- **Rate control needs a slow and a fast term and a separate policy off 100 % speed.**
  The steady-state calculation shows the slow term keeps the buffer centred;
  50 Hz content and fast-forward fall outside any cap.
  This feeds [R2-07][rm].
- **The audio library is chosen by what it reports, not by name.**
  It must report fill or a playback timestamp and the granted size, and let the call-back stay light and non-blocking,
  fed from a lock-free ring as Bencina's lead urges
  (rubato also allows a mutex), with an ASIO feature left off until Steinberg's SDK is evaluated.
  This feeds [R4-06][rm], with cpal and SDL 3 as the candidates read here.
- **One shared audio crate holds the step synthesiser, the resampler, and the mixer, with SIMD for x86-64 and Arm.**
  Whether the resampler is rubato or Rustalgia's own is a [R4-06][rm] and [R4-01][rm] decision;
  jgenesis shows an own one costs vector code per instruction set plus Miri tests.
- **Resampler and synthesiser state go in save states.**
  This feeds [R2-08][rm], since ares and jgenesis serialise resampler state
  and a RetroArch commit of 2026-11-09 lets its resampler save and load a stream.
- **Audio is tested in three layers: spectral property tests, tolerant per-game profiles, and hardware-referenced
  suites.**
  This feeds [R2-15][rm] and [R4-10][rm]; MDFourier and SameSuite are the hardware oracles found.

## Open questions

- Can the S-DSP's interpolation table and the OPLL
  and VRC7 instrument patches be obtained from a clean measurement rather than chip ROM?
  A hardware measurement spike of the kind [R5-12][rm] plans, scoped when those systems are chosen;
  a patch set acknowledged in emu2413's README under the title "Copyright-free OPLL(x) ROM patches" is a candidate to
  evaluate first, not opened here because its repository is not in the register.
- Is the 60 dB tier audibly distinguishable from the 80 dB tier for high-rate sources,
  and what does each cost on a phone?
  A listening and profiling test after [R5-01][rm].
- How accurate are cpal's playback timestamps on iOS and Android?
  [R5-01][rm] can measure them.

## Sources

All were read on 2026-12-02.
Repository files are fixed by the commit in each address; prose on a default branch is marked so.

Notes of this repository: the primers [R1-01][p01-audio], [R1-02][p02-audio], [R1-03][p03-audio],
and [R1-04][p04-audio]; the surveys [R1-10][f10-tests], [R1-16][f16-legal], [R1-22][f22-gpgx], and [R1-23][f23-ymir];
the studies [R1-30][s30], [R1-32][s32], [R1-33][s33], [R1-34][s34], [R1-36][s36], [R1-37][s37], [R1-40][s40],
[R1-42][s42], [R1-43][s43], [R1-44][s44], [R1-50][s50], [R1-51][s51], [R1-52][s52], [R1-53][s53], [R1-54][s54],
[R1-60][s60], [R1-61][s61], [R1-62][s62], [R1-63][s63], and [R1-67][s67-teta];
the syntheses [R1-90][m90] and [R1-92][m92]; [ADR 0006][adr6]; the [register][reg]; the [roadmap][rm].

Open-tier code at pinned commits:

- TetaNES `f90064a`: [`band_limited.rs`][teta-bl]; [`common.rs`][teta-common].
- SameBoy `ea667ad`: [`Core/apu.c`][sb-apu], lines 1 to 80 and 393 to 405.
- MesenCE `7756516`: [`blip_buf.cpp`][blip-c], lines 1 to 60; [`blip_buf.h`][blip-h]; [`SmsFmAudio.cpp`][mc-fm];
  [`Epsm.cpp`][mc-epsm]; [`Dsp.cpp`][mc-dsp]; [`HermiteResampler.cpp`][mc-herm]; [`SoundResampler.cpp`][mc-res];
  [`RecordedRomTest.cpp`][mc-test]; [`BiquadCascadeFilter.h`][mc-bqc]; [`BiquadFilter.cpp`][mc-bq].
- ares `1875ec6`: [`fc/apu/apu.cpp`][ares-apu]; [`ym2612.cpp`][ares-ym]; [`stream.cpp`][ares-stream];
  [`cubic.hpp`][ares-cubic].
- jgenesis `4f20192`: [`nes-core/src/audio.rs`][jg-nes]; [`sinc.rs`][jg-sinc];
  [`sinc/quality.rs`][jg-quality] and [`sinc/performance.rs`][jg-perf], header comments only;
  [`genesis-core/src/audio.rs`][jg-gen]; [`segacd-core/src/audio.rs`][jg-scd], lines 10 to 12;
  [`s32x-core/src/audio.rs`][jg-32x]; [`jgenesis-common/src/audio.rs`][jg-common]; [`cubic_resampler.rs`][jg-cubic];
  [`fir_resampler.rs`][jg-fir]; [`mainloop/audio.rs`][jg-driver]; [`jgenesis-web/src/audio.rs`][jg-web];
  [`ym-opll/README.md`][jg-opll]; [`ti-sn76489/README.md`][jg-psg].
- melonDS `ff97252`: [`src/SPU.cpp`][mel-spu], less the range skipped in Scope; [`src/SPU.h`][mel-spuh].
- PCSX2 `c8e5f56`: [`SPU2/Mixer.cpp`][pcsx2-mix].
- RetroArch `321fc95`: [`sinc_resampler.c`][ra-sinc] and its commit titles.
- mGBA `c4fe856`: [`interpolator.c`][mgba-interp]; [`audio-resampler.c`][mgba-res].
- dust `76d79f2`: [`audio/output.rs`][dust-out]; rustboyadvance-ng `1d7ff23`: [`core/Cargo.toml`][rba-cargo].

Prose of repositories: [ymfm README and licence][ymfm], default branch; emu2413 README and licence,
`github.com/digital-sound-antiques/emu2413`, default branch, not linked as proposed closed
(see Findings);
[Nuked-OPN2 README][nuked], default branch, walled; [Teakra README][teakra] at `3d697a1`; [cpal README][cpal],
default branch.

Papers and documentation:

- Julius O. Smith III, Digital Audio Resampling Home Page: [Implementation][smith-impl] and [Theory][smith-theory],
  copyright 2020-09-17.
- Olli Niemitalo, [Polynomial Interpolators for High-Quality Resampling of Oversampled Audio][deip],
  revised October 2001.
- libsamplerate: [Quality][lsr-quality], no version shown.
- Rust crates: [rubato 5.1.0][rubato]; [dasp 0.11.0][dasp]; [rtrb 0.4.1][rtrb]; [ringbuf 0.6.0][ringbuf];
  [assert_no_alloc 1.1.2][ana]; cpal 0.18.2, [BufferSize][cpal-buf] and [OutputStreamTimestamp][cpal-ts].
- Rust documentation for 1.100.1: [`std::simd`][std-simd]; [`_mm_setcsr`][setcsr].
- SDL 3 wiki, revisions not shown: [frequency ratio][sdl-ratio]; [queued bytes][sdl-queued];
  [device sample frames hint][sdl-hint].
- Microsoft Learn: [GetCurrentPadding][wasapi-pad].
- Android Developers: [AAudio guide][aaudio], last updated 2026-11-26.
- Apple Developer: [setPreferredIOBufferDuration][apple-io], no date shown.
- PipeWire: [pipewire.conf(5)][pipewire], no PipeWire version shown.
- W3C: [Web Audio API 1.1][webaudio], Working Draft of 22 September 2026.
- MDFourier: [home page][mdf], binaries 1.164; [manual][mdf-manual], revision 1.165.

Leads: Near, ["Dynamic Rate Control"][near], 2019-10-01, on the ares archive; Ross Bencina,
["Real-time audio programming 101"][bencina], 2011-07-05, updated 2011-08-13.

[aaudio]: https://developer.android.com/ndk/guides/audio/aaudio/aaudio
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[ana]: https://crates.io/crates/assert_no_alloc
[apple-io]: https://developer.apple.com/documentation/avfaudio/avaudiosession/setpreferrediobufferduration(_:)
[ares-apu]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/fc/apu/apu.cpp
[ares-cubic]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/nall/nall/dsp/resampler/cubic.hpp
[ares-stream]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/node/audio/stream.cpp
[ares-ym]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/component/audio/ym2612/ym2612.cpp
[bencina]: http://www.rossbencina.com/code/real-time-audio-programming-101-time-waits-for-nothing
[blip-c]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Utilities/Audio/blip_buf.cpp
[blip-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Utilities/Audio/blip_buf.h
[cpal]: https://github.com/RustAudio/cpal/blob/master/README.md
[cpal-buf]: https://docs.rs/cpal/0.18.2/cpal/enum.BufferSize.html
[cpal-ts]: https://docs.rs/cpal/0.18.2/cpal/struct.OutputStreamTimestamp.html
[dasp]: https://crates.io/crates/dasp
[deip]: https://yehar.com/blog/wp-content/uploads/2009/08/deip.pdf
[dust-out]: https://github.com/Kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/frontend/desktop/src/audio/output.rs
[f10-tests]: ../systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[f16-legal]: ../systems/nintendo/R1-16-nintendo-64-family.md#legal-exposure
[f22-gpgx]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#genesis-plus-gx-and-picodrive
[f22-impl]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#implications-for-rustalgia
[f23-ymir]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#saturn-ymir
[jg-32x]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/s32x-core/src/audio.rs
[jg-common]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/audio.rs
[jg-cubic]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/audio/cubic_resampler.rs
[jg-driver]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop/audio.rs
[jg-fir]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/audio/fir_resampler.rs
[jg-gen]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/src/audio.rs
[jg-nes]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/nes-core/src/audio.rs
[jg-opll]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/ym-opll/README.md
[jg-perf]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/dsp/src/sinc/performance.rs
[jg-psg]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/ti-sn76489/README.md
[jg-quality]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/dsp/src/sinc/quality.rs
[jg-scd]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/segacd-core/src/audio.rs
[jg-sinc]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/dsp/src/sinc.rs
[jg-web]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-web/src/audio.rs
[lsr-quality]: https://libsndfile.github.io/libsamplerate/quality.html
[m90]: ../synthesis/R1-90-functional-area-map.md
[m90-boundary]: ../synthesis/R1-90-functional-area-map.md#where-the-core-and-frontend-boundary-falls
[m92]: ../synthesis/R1-92-feature-baseline.md
[m92-class]: ../synthesis/R1-92-feature-baseline.md#features-common-in-one-class
[mc-bq]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Utilities/Audio/BiquadFilter.cpp
[mc-bqc]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Utilities/Audio/BiquadCascadeFilter.h
[mc-dsp]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/DSP/Dsp.cpp
[mc-epsm]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/NES/Epsm.cpp
[mc-fm]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SMS/SmsFmAudio.cpp
[mc-herm]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Utilities/Audio/HermiteResampler.cpp
[mc-res]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Audio/SoundResampler.cpp
[mc-test]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/RecordedRomTest.cpp
[mdf]: http://junkerhq.net/MDFourier/
[mdf-manual]: http://junkerhq.net/MDFourier/mdfourier.html
[mel-spu]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/SPU.cpp
[mel-spuh]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/SPU.h
[mgba-interp]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/util/interpolator.c
[mgba-res]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/util/audio-resampler.c
[near]: https://archive.ares-emu.net/near.sh/articles/audio/dynamic-rate-control.html
[nuked]: https://github.com/nukeykt/Nuked-OPN2
[p01-asks]: ../systems/overview/R1-01-primer-8-and-16-bit.md#what-audio-asks-of-an-emulator
[p01-audio]: ../systems/overview/R1-01-primer-8-and-16-bit.md#audio
[p02-audio]: ../systems/overview/R1-02-primer-32-and-64-bit.md#audio
[p03-audio]: ../systems/overview/R1-03-primer-sixth-generation.md#audio
[p03-hle]: ../systems/overview/R1-03-primer-sixth-generation.md#3-high-level-emulation-of-audio-dsp-programs
[p04-audio]: ../systems/overview/R1-04-primer-modern.md#audio
[pcsx2-mix]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/SPU2/Mixer.cpp
[pipewire]: https://docs.pipewire.org/page_man_pipewire_conf_5.html
[ra-sinc]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/audio/resampler/drivers/sinc_resampler.c
[rba-cargo]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/Cargo.toml
[reg]: ../../../../.claude/hooks/source-register.txt
[ringbuf]: https://crates.io/crates/ringbuf
[rm]: ../../../roadmap/research.md
[rtrb]: https://crates.io/crates/rtrb
[rubato]: https://docs.rs/rubato/5.1.0/rubato/
[s30]: ../../emulators/nintendo/R1-30-sameboy.md#audio
[s30-sum]: ../../emulators/nintendo/R1-30-sameboy.md#summary
[s32]: ../../emulators/nintendo/R1-32-mgba.md#audio
[s33]: ../../emulators/nintendo/R1-33-skyemu.md#audio
[s34]: ../../emulators/nintendo/R1-34-melonds.md#audio
[s36]: ../../emulators/nintendo/R1-36-azahar.md#audio
[s37]: ../../emulators/nintendo/R1-37-panda3ds.md#audio
[s40]: ../../emulators/sony/R1-40-duckstation.md#how-audio-is-produced
[s42]: ../../emulators/sony/R1-42-pcsx2.md#audio-and-frame-pacing
[s43]: ../../emulators/sony/R1-43-play.md#audio
[s44]: ../../emulators/sony/R1-44-ppsspp.md#audio
[s50]: ../../emulators/nintendo/R1-50-bsnes.md#audio-and-frame-pacing
[s51]: ../../emulators/nintendo/R1-51-snes9x.md#how-audio-is-produced
[s52]: ../../emulators/sega/R1-52-flycast.md#how-audio-is-produced
[s53]: ../../emulators/nintendo/R1-53-dolphin.md#audio-and-pacing
[s54]: ../../emulators/multi-system/R1-54-mame.md#how-audio-is-produced
[s60]: ../../emulators/multi-system/R1-60-ares.md#audio-and-pacing
[s61]: ../../emulators/multi-system/R1-61-mesen.md#audio
[s62]: ../../emulators/multi-system/R1-62-jgenesis.md#audio
[s63]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-audio-and-dynamic-rate-control
[s67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#tetanes
[sb-apu]: https://github.com/LIJI32/SameBoy/blob/ea667ad79aa28409f034b1fd6da7304e1844750d/Core/apu.c
[sdl-hint]: https://wiki.libsdl.org/SDL3/SDL_HINT_AUDIO_DEVICE_SAMPLE_FRAMES
[sdl-queued]: https://wiki.libsdl.org/SDL3/SDL_GetAudioStreamQueued
[sdl-ratio]: https://wiki.libsdl.org/SDL3/SDL_SetAudioStreamFrequencyRatio
[setcsr]: https://doc.rust-lang.org/core/arch/x86_64/fn._mm_setcsr.html
[smith-impl]: https://ccrma.stanford.edu/~jos/resample/Implementation.html
[smith-theory]: https://ccrma.stanford.edu/~jos/resample/Theory_Practice.html
[std-simd]: https://doc.rust-lang.org/std/simd/index.html
[teakra]: https://github.com/wwylele/teakra/blob/3d697a18df504f4677b65129d9ab14c7c597e3eb/README.md
[teta-bl]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/apu/band_limited.rs
[teta-common]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/common.rs
[wasapi-pad]: https://learn.microsoft.com/en-us/windows/win32/api/audioclient/nf-audioclient-iaudioclient-getcurrentpadding
[webaudio]: https://www.w3.org/TR/webaudio-1.1/
[ymfm]: https://github.com/aaronsgiles/ymfm
[r404-lic]: ../rust-stack/R4-04-rust-with-c-and-cpp.md#licences-of-linked-code-and-of-store-builds
[r404-prov]: ../rust-stack/R4-04-rust-with-c-and-cpp.md#provenance-and-what-the-tools-cannot-see
