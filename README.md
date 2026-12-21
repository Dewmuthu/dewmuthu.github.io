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

**Also in the editor:**
- **Award** field on each photo: fill it in (e.g. `SOBA SEYA 2026 · Special Merit Award`) to add a ★ badge
  and show the photo in the Awards section.
- **Featured** tick box on each photo: ticked photos appear in the big sideways-scrolling
  "Featured" strip near the top (pick 5 to 10). With fewer than 3 ticked, the first 8 photos are used.
- **Field notes**: short stories behind photos, shown on `notes.html`. Optional Sinhala versions.
- **Site settings**: About text (English and Sinhala), camera gear list (hidden until filled in),
  the contact form ID and the Instagram username.

### Contact form

The form uses Formspree (free plan: 50 messages a month). Sign up at https://formspree.io with
Dewmuthu's email, create a form, and paste its ID (the `xyzabcd` in `https://formspree.io/f/xyzabcd`)
into **Site settings → Formspree form ID**. Until then only the Instagram link shows. His email
address never appears on the page.

### English / Sinhala

Fixed text in both languages is in `js/i18n.js`. The Sinhala was machine-written, so have Dewmuthu
check it. Visitors switch with the button in the header; the choice is remembered.

Other images (rarely changed, edit on github.com): `assets/portrait.jpg` (About section) and
`assets/awards/soba-seya-2026.jpg`.

The starter photos were cut from Instagram screenshots, so they're small. Replace each one with the
full-quality export: open the entry in the editor and upload over it. Species names were guessed from
thumbnails, so check each one.

### Setting up Pages CMS (one time, done by whoever owns the repo)

1. Sign in at https://app.pagescms.org with GitHub and install the Pages CMS app on this repo.
2. Open the project, go to **Collaborators**, and invite Dewmuthu by email.
   He signs in with that email address. He doesn't need a GitHub account.

## Google and link previews

Each publish makes `assets/og-image.jpg` from the first gallery photo, which shows when the link is
shared on WhatsApp, Facebook, etc. To see search stats, add the site to Google Search Console
(https://search.google.com/search-console) with the "HTML tag" method, add that tag to the `<head>`
of `index.html`, then submit `https://dewmuthu.github.io/sitemap.xml`.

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
