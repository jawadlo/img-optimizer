# ADR 0004: Batch conversion

## Status

Accepted. Supersedes "Batch / folder queues" and "Resize / max long-edge" in ADR 0003.

## Context

People often have a set of images that need the same treatment. Opening, tuning, and saving each one through a dialog is slow. ADR 0003 ruled this out for v1, and resize had already shipped since then.

## Decision

Opening more than one file starts a **batch**: a list, one set of settings, one Convert button.

- One image still opens the editor. The editor does not change.
- Results are written directly, with no dialog per file: beside each source by default, or in one chosen folder.
- Files are created with an exclusive write. A taken name gets ` (2)`, so a batch can never replace a file, including when two sources share a stem.
- One failure marks its own row. The others continue, and the failed ones stay pending.
- The renderer owns the queue, three files at a time, and calls `convertFile` in the main process per image.

Still out of scope: folders, watch folders, per-image settings, and cropping in a batch.

## Consequences

- `encode` stays the only encoder; batch adds naming and writing around it.
- Images dropped from another app have no folder of their own, so their results go to Downloads.
