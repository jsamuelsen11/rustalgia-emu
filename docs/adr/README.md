# Architecture decision records

## Purpose

An architecture decision record (ADR) holds one decision that is hard to reverse, the options that were weighed,
and what follows from it.
Research notes map options; an ADR chooses between them.

## Layout

One file for each decision, numbered in the order the decisions were made.

| File | Decides |
|---|---|
| [0001](0001-restrict-reading-by-licence-tier.md) | Which sources may be read, by licence tier; superseded by 0006 |
| [0002](0002-license-under-gpl-3-0-or-later.md) | The licence's versions: GPL-3.0-or-later |
| [0003](0003-permit-conveying-through-app-stores.md) | A section 7 permission for app stores |
| [0004](0004-take-contributions-on-the-outbound-licence.md) | The terms contributions are made on |
| [0005](0005-dual-license-the-project-documents.md) | The documents' licence: GPL or CC BY-SA 4.0 |
| [0006](0006-read-sources-by-tier-under-a-compatibility-test.md) | Which sources may be read, by tier, under a licence compatibility test |
| [0007](0007-decode-fixed-memory-maps-with-a-matched-decoder.md) | The bus for fixed memory maps: a matched decoder in safe code |
| [0008](0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md) | The module map: eleven modules and their allowed dependencies; superseded by 0021 |
| [0009](0009-put-every-core-behind-one-trait-contract-with-host-services.md) | The core boundary: one trait contract, host services, and what crosses |
| [0010](0010-count-each-machines-time-in-master-clock-ticks.md) | The time base: master-clock ticks, an event queue, and time from outside |
| [0011](0011-capture-state-as-a-clone-in-memory-and-a-keyed-format-on-disk.md) | The state format: a clone in memory, a keyed format on disk, and determinism |
| [0012](0012-declare-settings-in-each-module-and-store-them-in-the-host-library.md) | Settings: declared by each module, stored in the Host library, handed down |
| [0013](0013-give-every-processor-an-interpreter-and-one-seam-for-other-engines.md) | The execution engine: an interpreter as reference, one seam, and where engines live |
| [0014](0014-accept-only-unencrypted-or-decrypted-games-and-hold-no-keys.md) | Protected content: decrypted input only, no decryption code, no keys |
| [0015](0015-boot-every-system-through-one-firmware-interface-and-ship-no-makers-firmware.md) | Firmware: one interface, a class for each system, and a process for replacements |
| [0016](0016-enforce-the-engineering-rules-with-required-checks.md) | Engineering rules: unsafe code, dependencies, the toolchain, and the test gate |
| [0017](0017-abort-on-panic-in-rustalgias-apps-after-a-recovery-save.md) | Panics: abort in Rustalgia's apps after a recovery save, unwind elsewhere |
| [0018](0018-put-one-rust-library-under-thin-phone-shells-and-one-desktop-frontend.md) | Host layering: one Rust library, thin phone shells, one desktop frontend |
| [0019](0019-emulate-the-3ds-and-the-psp-from-decrypted-games-on-rustalgias-own-system-software.md) | The 3DS and the PSP: emulated from decrypted games, on Rustalgia's own system software |
| [0020](0020-share-one-high-level-system-runtime-among-the-consoles-that-need-one.md) | One high-level system runtime in Components, shared by the consoles that need one |
| [0021](0021-divide-rustalgia-into-eleven-modules-with-a-shared-system-runtime-in-components.md) | The module map: eleven modules, their allowed dependencies, and the shared system runtime |

## Conventions

- Files are named `NNNN-<slug>.md`, and start from [`_template.md`](_template.md).
- One ADR records one decision.
- A pull request whose ADR makes a statement in an [architecture overview](../architecture/README.md) untrue updates the
  overview in the same change, as [the documentation guide](../README.md#living-documents) asks of every change.
- An approved ADR is never rewritten.
  A new ADR replaces it, and the old one becomes `superseded`.
- The status values are defined in [the documentation guide](../README.md#status).
