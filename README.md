# Type Garden — Botanical Typography & Animated ASCII Portrait

An interactive creative studio combining **procedural botanical typography** (where letters sprout Bezier stems, leaves, curling tendrils, spiral blooms, and butterfly visitors as you type) with **Animated ASCII Portraits** (photos rendered as living, breathing, blinking glowing characters).

## Folder Architecture

```text
type-garden/
├── index.html                  # Main entry point (Type, Poster, Animations + Upload corner studio)
├── README.md                   # Architecture & usage guide
├── uploads/                    # Repo image showcase folder
│   ├── manifest.json           # Registered showcase images & optional eye/face calibration
│   └── README.md               # Instructions for adding images to uploads/
├── tools/
│   └── sync-uploads.js         # Zero-dependency script to sync uploads/ into manifest.json
└── src/
    ├── styles/
    │   ├── tokens.css          # Design tokens, typography & palette variables
    │   ├── layout.css          # Full-viewport Type canvas, bottom dock & Poster split layout
    │   └── components.css      # Pill buttons, corner upload drawer, name bar, swatches & toasts
    └── js/
        ├── palettes.js         # 10 curated botanical color palettes
        ├── motion.js           # 10 Poster loop motion presets & timing curves
        ├── botanical.js        # Procedural Bezier stems, leaves, blooms & physics engine
        ├── asciiPortrait.js    # Animated ASCII Portrait engine (breathing, blinking, wind, ripples)
        ├── uploadStore.js      # uploads/ folder discovery & IndexedDB local upload persistence
        ├── exporter.js         # PNG, vector SVG, ZIP frame sequence & Video loop exporter
        └── app.js              # Application state, keyboard/touch input & render loop
```

## Features

- **Write Name + Botanical Typography**:
  - Starts ready for your name via the bottom **Name** input or direct keyboard typing (`Space` cuts on canvas, `Backspace` withers, `Enter` clears on canvas).
  - When an image is showcased, the **Animated ASCII Portrait** renders above and your **botanical name blooms below**.
- **Top-Right Upload Image & Showcase Folder**:
  - Click **Upload Image** in the top-right corner to upload single/multiple images, pick an entire local folder (**Upload Folder**), or drag-and-drop images/folders anywhere onto the page.
  - Supports images placed in the repo `uploads/` folder (`uploads/manifest.json` + automatic HTTP directory discovery when served locally).
  - Interactive portrait features: scramble reveal, breathing, swaying hair & flyaways, cursor spotlight & click ripples, optional **3-click Eye/Chin Calibration** for blinking & gaze tracking, Dark/Paper/Auto ink modes, and multi-image slideshow cycling.
- **Poster & Animations Studio**:
  - `1:1` (`1080 × 1080`) looping Poster studio with optional ASCII portrait composite, 10 motion presets, 5 flower styles, 10 color palettes, `PNG frames (.zip)`, and `Video loop` export.

## Running Locally

Because the project uses standard ES modules (`type="module"`), serve the root directory with any static HTTP server:

```bash
npx serve .
# or
python3 -m http.server 8080
```

To register images placed in `uploads/` for static hosts such as GitHub Pages:

```bash
node tools/sync-uploads.js
```

## Attribution

Animated ASCII Portrait rendering integrates code from [Animated ASCII Portrait](https://github.com/aiwithaarzoo/animated-ASCII-portrait) (MIT License).
