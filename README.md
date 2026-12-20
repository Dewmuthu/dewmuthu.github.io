# Dewmuthu Wickramarathne: Wildlife Photography

Portfolio site. Plain HTML, CSS and JavaScript with no build step, hosted on GitHub Pages.

## Adding photos

1. Export full-resolution JPEGs (not Instagram downloads) into `assets/photos/originals/`.
   This folder is git-ignored, so originals never get published.
2. Name them to match `js/photos.js` (e.g. `kingfisher-flight.jpg`), or add new entries there.
3. Run `./tools/optimise-photos.sh`. It writes web-sized copies to `full/` and `thumb/`.
4. Commit and push.

Other images: `assets/portrait.jpg` (About section) and `assets/awards/soba-seya-2026.jpg`.
Until a photo exists, the gallery shows a labelled placeholder tile.

Species names in `js/photos.js` were guessed from thumbnails, so check each one.

## Preview locally

```sh
python3 -m http.server 8000
```
then open http://localhost:8000

## Hosting on GitHub Pages

Best on Dewmuthu's own GitHub account: name the repo `<his-username>.github.io` and the site
lives at `https://<his-username>.github.io`. Then go to Settings → Pages → Deploy from branch → `main` / root.
A custom domain (e.g. dewmuthuwickramarathne.com) can be added later under the same Pages settings.
