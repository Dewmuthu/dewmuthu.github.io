# Dewmuthu Wickramarathne: Wildlife Photography

Portfolio site. Plain HTML, CSS and JavaScript with no build step, hosted on GitHub Pages.

## Adding photos (no VS Code needed)

Photos are managed through **Pages CMS**, a free web editor that saves straight to this repo.

1. Go to https://app.pagescms.org and open this site's project.
2. Click **Photos**, then **Add an entry** (or open an existing one to swap its photo).
3. Upload the photo, fill in the species, scientific name, category and park, then **Save**.
4. About two minutes later the site updates by itself.

Drag entries to reorder them. The first photo is the big one at the top of the page.

Export from Lightroom as JPEG at about 3000px on the long edge. Don't resize further: when the
site publishes, `.github/workflows/deploy.yml` makes 900px and 2400px copies and strips GPS and
camera data. The originals in `assets/photos/uploads/` are kept in the repo but never published.

Other images (rarely changed, edit on github.com): `assets/portrait.jpg` (About section) and
`assets/awards/soba-seya-2026.jpg`.

Species names in `data/photos.json` were guessed from thumbnails, so check each one.

### Setting up Pages CMS (one time, done by whoever owns the repo)

1. Sign in at https://app.pagescms.org with GitHub and install the Pages CMS app on this repo.
2. Open the project, go to **Collaborators**, and invite Dewmuthu by email.
   He signs in with that email address. He doesn't need a GitHub account.

## Preview locally

```sh
python3 -m http.server 8000
```
then open http://localhost:8000

## Hosting on GitHub Pages

Best on Dewmuthu's own GitHub account: name the repo `<his-username>.github.io` and the site
lives at `https://<his-username>.github.io`. In the repo, go to **Settings → Pages → Source: GitHub Actions**
(not "Deploy from a branch", which would skip the photo resizing).
A custom domain (e.g. dewmuthuwickramarathne.com) can be added later under the same Pages settings.
