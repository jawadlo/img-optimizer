# Domain glossary

Words we use, and what they mean. Do not invent synonyms.

- **Working image** — the one local file open in the editor. Opening another replaces it.
- **Batch** — several images converted together with one set of settings. No crop, no per-image settings. Opening more than one file starts a batch; opening files while a batch is open adds to it.
- **Crop** — optional freeform rectangle in upright source pixels: draw, drag, resize handles, or arrow keys. Reset crop goes back to the full image. No aspect locks, no rotate.
- **Crop mode** — the screen for drawing the crop.
- **Compare mode** — the screen for format, quality, size, flatten color (when needed), and Export. Both panes are already cropped. Open starts here.
- **Compare** — left pane is the uncompressed crop; right pane is the encoded preview plus byte size.
- **Optimize** — quality slider 10–100 in steps of 5, always visible. JPEG/WebP = encoder quality, default 80. PNG = lossless compression effort, labelled Compression, where higher is smaller.
- **Convert** — produce JPEG, PNG, or WebP. Default matches the source (BMP/GIF → PNG).
- **Resize** — width and height of the output, up to 16383 px per side. In a batch it is **Longest side**, which only ever shrinks.
- **Flatten color** — color picker, default white, only when the source has alpha and the output is JPEG. WebP and PNG keep alpha.
- **Open** — Choose Files or drag-and-drop. Inputs: JPEG, PNG, WebP, BMP, GIF (first frame). No HEIC. EXIF orientation is applied on open.
- **Export** — native Save As for the working image, suggested `{stem}-optimized.{ext}` beside the source. Cancel is a no-op. Stay on the working image after save. Saving over the source reopens it.
- **Batch output** — `{stem}-optimized.{ext}` beside each source or in one chosen folder. If the name is taken, ` (2)` and so on. Never replaces a file.
- **Encode** — `sharp` in the Electron main process. Preview size, Save As, and batch all go through this module.
