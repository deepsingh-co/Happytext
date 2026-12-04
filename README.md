# Type Garden

An interactive botanical typography web application where letters sprout procedural stems, leaves, tendrils, spiral blooms, and butterfly visitors as you type.

## Folder Architecture

```text
type-garden/
├── index.html                  # Main HTML entry point (Type & Poster views)
├── README.md                   # Architecture & usage guide
└── src/
    ├── styles/
    │   ├── tokens.css          # Design tokens, typography & palette variables
    │   ├── layout.css          # Full-viewport Type canvas & split Poster layout
    │   └── components.css      # Pill buttons, mode switch, swatches, sidebar & toasts
    └── js/
        ├── palettes.js         # 10 curated botanical color palettes
        ├── motion.js           # 7 Poster loop motion presets & timing curves
        ├── botanical.js        # Procedural Bezier stems, leaves, blooms & physics engine
        ├── exporter.js         # PNG, vector SVG, ZIP frame sequence & Video loop exporter
        └── app.js              # Application state, keyboard/touch input & render loop
```

## Features

- **Type Mode**: Full-viewport interactive canvas.
  - `Type` any letters to grow stems, leaves, curling tendrils, and blooms.
  - `Space` cuts active stems and shoos visitors without adding a gap.
  - `Backspace` deletes the last character and withers its attached blooms.
  - `Enter` clears the garden and resets the cursor.
- **Poster Mode**: `1:1` square looping poster studio (`1080 × 1080`).
  - Live word editor + `Regrow garden` button.
  - 7 looping motion presets (`Breathe`, `Grow & wither`, `Typed`, `Gust`, `Reach`, `Scatter`, `Visitor`).
  - 10 named color palettes (`Rose noir`, `Paper`, `Midnight`, `Citrus`, `Orchid`, `Moss`, `Tomato`, `Butter`, `Blush`, `Mono`).
- **Exports**:
  - `PNG` and true vector `SVG` export in Type mode.
  - `Export Video loop` and `PNG frames (.zip)` in Poster mode.
  - `Copy code` to copy the current SVG or source snippet.

## Running Locally

Because the project uses standard ES modules (`type="module"`), serve the root directory with any static HTTP server:

```bash
npx serve .
# or
python3 -m http.server 8080
```
