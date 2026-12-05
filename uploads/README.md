# Uploads Showcase Folder

Place image files (`.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.avif`) in this folder to showcase them automatically in Type Garden's Animated ASCII Portrait view.

## Updating the manifest (for GitHub Pages / static hosting)

Run the included Node script from the project root whenever you add or remove images here:

```bash
node tools/sync-uploads.js
```

When running locally with `python3 -m http.server` or `npx serve .`, the app also auto-discovers image files directly from the `uploads/` directory index.

You can also customize per-image `label` or `settings` (`eyes`, `face`, `wind`, `body`, `hand`, `fingers`) inside `uploads/manifest.json` — `sync-uploads.js` preserves existing metadata.
