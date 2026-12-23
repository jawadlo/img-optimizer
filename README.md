# Image Optimizer

A private desktop app that compresses and converts images on your computer, not in the cloud.

Open one photo to crop it and compare the result, or open many and convert them all at once.

<p align="center">
  <img src="docs/screenshot.jpg" alt="Image Optimizer screenshot" width="800">
</p>

<p align="center">
  <img src="docs/screenshot-batch.jpg" alt="Converting several images at once" width="800">
</p>

## Why use it?

- **Nothing is uploaded.** Encoding happens locally with [sharp](https://sharp.pixelplumbing.com/).
- **See the result before you save.** Original on the left, compressed preview on the right, with the real file size.
- **Simple controls.** Format, quality, resize, and crop — nothing extra.
- **Safe export.** Your original is never overwritten unless you pick that file yourself in Save As.

## Features

- Open **JPEG, PNG, WebP, BMP, or GIF** (first frame)
- **Convert many images at once**, saved straight to disk
- **Crop** with a freeform rectangle, by mouse or keyboard
- Convert to **JPEG, PNG, or WebP**
- **Quality** slider from 10 to 100 (default 80)
- **Resize** width and height, with optional aspect-ratio lock
- **Flatten** transparent pixels onto a color when exporting JPEG
- Phone photos come out the right way up

## How to compress an image

1. **Open a file** — click **Choose Files**, or drag an image onto the window.
2. **Compare** — the left pane is the original; the right pane is the compressed preview and its size.
3. **Crop (optional)** — click **Crop**, draw a rectangle, then **Done**. With the crop focused, arrow keys move it and Shift + arrows resize it. Use **Reset crop** to go back to the full image.
4. **Tune the output**
   - **Format** — JPEG, PNG, or WebP. The default matches your source file (BMP and GIF become PNG).
   - **Quality** — for JPEG and WebP, lower = smaller file. For PNG the slider is **Compression**: always lossless, and higher = smaller file.
   - **Width × Height** — change the output size. Lock aspect ratio to keep proportions.
   - **Flatten color** — only appears when the image has transparency and you export JPEG (default is white). PNG and WebP keep transparency.
5. **Export** — click **Export**, then pick where to save. The suggested name is `{filename}-optimized.{ext}`. Cancel leaves everything as it is.

That is the whole workflow. Open → adjust → export.

## How to convert many images

1. **Open several files** — select them in **Choose Files**, or drag them onto the window together. Add more at any time.
2. **Pick the settings** — format (or **Same as source**), quality, and optionally the **Longest side**. Smaller images are never enlarged.
3. **Pick where to save** — beside each image by default, or one folder for all.
4. **Convert** — every file shows its new size. If one fails, the rest continue.

Names follow `{filename}-optimized.{ext}`. If that name exists, the app adds `(2)` instead of replacing it.

## Requirements

- Node.js 22.12 or later
- npm
- Windows, macOS, or Linux

## Run it locally

```bash
npm install
npm run dev
```

| Command               | What it does                 |
| --------------------- | ---------------------------- |
| `npm run dev`         | Start the app in development |
| `npm test`            | Run tests                    |
| `npm run lint`        | Check code style             |
| `npm run typecheck`   | Check types                  |
| `npm run build:win`   | Build a Windows installer    |
| `npm run build:mac`   | Build a macOS package        |
| `npm run build:linux` | Build Linux packages         |

Installers go to the `dist/` folder.

On Windows, install and run on the same machine so sharp’s native binary matches Electron.

## What it does not do

This app is intentionally small. It does **not** include folder watching, cropping in a batch, HEIC/AVIF, rotate/flip, filters, or silent overwrite of the original file.
