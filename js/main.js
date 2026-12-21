/*
  main.js - home page.
  Loads data/photos.json, data/site.json and data/notes.json (all edited
  in Pages CMS) and builds the hero collage, species marquee, gallery,
  stats, award photos, about text, gear list, field-notes teaser and the
  contact form. Also runs the full-screen lightbox (click, arrow keys,
  swipe, Esc).

  Each upload lives in assets/photos/uploads/. When the site is deployed,
  a GitHub Action makes web-sized copies in assets/photos/thumb/ and
  assets/photos/full/. Locally those copies don't exist, so the page
  falls back to the upload.
*/
(function () {
  const $ = (id) => document.getElementById(id);
  const grid = $("grid");
  const lb = $("lightbox");
  const lbImg = $("lb-img");
  const lbCap = $("lb-cap");
  let photos = [];
  let site = {};
  let notes = [];
  let filter = "all";

  // ---------- helpers ----------

  // Pages CMS stores paths like "/assets/photos/uploads/x.jpg". Make them
  // relative so the site also works at a sub-path (user.github.io/repo/).
  const rel = (p) => (p || "").replace(/^\/+/, "");
  const fileName = (p) => rel(p).split("/").pop();
  const sized = (p, size) => `assets/photos/${size}/${encodeURIComponent(fileName(p))}`;
  const upload = (p) => rel(p).split("/").map(encodeURIComponent).join("/");
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const paragraphs = (text) => String(text || "").split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("");

  // Try the resized copy first, then the original upload, then give up.
  function loadWithFallback(img, p, size, onFail) {
    img.onerror = () => {
      img.onerror = onFail || null;
      img.src = upload(p);
    };
    img.src = sized(p, size);
  }

  function caption(p) {
    const sci = p.scientific_name ? ` <i>${esc(p.scientific_name)}</i>` : "";
    const place = p.place ? ` · ${esc(p.place)}` : "";
    const award = p.award ? `<span class="award-line">★ ${esc(p.award)}</span>` : "";
    return `<strong>${esc(p.species)}</strong>${sci}${place}${award}`;
  }

  function tile(p, onClick, delay) {
    const fig = document.createElement("figure");
    fig.className = "tile reveal";
    fig.style.setProperty("--d", `${delay || 0}s`);
    fig.tabIndex = 0;
    fig.setAttribute("role", "button");
    fig.setAttribute("aria-label", p.species || "Photo");
    fig.innerHTML =
      (p.award ? `<span class="badge">★ ${esc(t("nav.awards"))}</span>` : "") +
      `<img loading="lazy" decoding="async" alt="${esc(p.species)}"><figcaption>${caption(p)}</figcaption>`;
    // Until the real photo is uploaded, show a labelled placeholder
    loadWithFallback(fig.querySelector("img"), p.image, "thumb", () => fig.classList.add("missing"));
    fig.onclick = onClick;
    fig.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } };
    observeReveal(fig);
    return fig;
  }

  // ---------- page sections ----------

  // The first three photos in the list are laid out like prints at the top
  function renderCollage() {
    const box = $("hero-collage");
    box.innerHTML = "";
    photos.slice(0, 3).forEach((p, i) => {
      const fig = document.createElement("figure");
      fig.className = "c" + (i + 1);
      fig.innerHTML = `<img alt="">`;
      loadWithFallback(fig.querySelector("img"), p.image, "full", () => fig.remove());
      box.appendChild(fig);
    });
  }

  // A slow ticker of every species in the gallery
  function renderMarquee() {
    const names = [...new Set(photos.map((p) => (p.species || "").trim()).filter(Boolean))];
    const track = $("marquee");
    if (!names.length) { track.parentNode.hidden = true; return; }
    const one = names.map((n) => `<span>${esc(n)}</span>`).join("");
    track.innerHTML = one + one; // twice, so the loop is seamless
  }

  function renderGallery() {
    const visible = filter === "all" ? photos.slice() : photos.filter((p) => p.category === filter);
    grid.innerHTML = "";
    visible.forEach((p, i) => grid.appendChild(tile(p, () => open(visible, i), (i % 4) * 0.07)));
  }

  function renderCounts() {
    const n = { all: photos.length, birds: 0, mammals: 0 };
    photos.forEach((p) => { if (p.category in n) n[p.category]++; });
    document.querySelectorAll("[data-count]").forEach((el) => {
      const c = n[el.dataset.count];
      el.textContent = c || "";
      el.closest(".filter").hidden = el.dataset.count !== "all" && !c;
    });
  }

  function renderAwards() {
    const winners = photos.filter((p) => p.award);
    $("award-photos").hidden = !winners.length;
    const g = $("award-grid");
    g.innerHTML = "";
    winners.forEach((p, i) => g.appendChild(tile(p, () => open(winners, i), i * 0.08)));
  }

  // "23 species · 2 awards", worked out from the photo list
  function renderStats() {
    const count = (key) => new Set(photos.map((p) => (p[key] || "").trim().toLowerCase()).filter(Boolean)).size;
    const items = [
      [count("species"), t("stats.species")],
      [count("place"), t("stats.parks")],
      [2, t("stats.awards")], // SOBA SEYA 2026 x2; update when he wins more
    ].filter(([n]) => n > 0);
    $("stats").innerHTML = items.map(([n, label]) => `<li><strong>${n}</strong>${esc(label)}</li>`).join("");
  }

  function renderAbout() {
    $("about-text").innerHTML = paragraphs(pick(site, "about"));
    const gear = (site.gear || []).filter((g) => g && g.name);
    $("gear").hidden = !gear.length;
    $("gear-list").innerHTML = gear
      .map((g) => `<li><span>${esc(g.name)}</span>${pick(g, "use") ? `<small>${esc(pick(g, "use"))}</small>` : ""}</li>`)
      .join("");
  }

  // Latest two field notes, if he has written any
  function renderNotes() {
    const list = notes.filter((n) => n && n.title).sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 2);
    $("notes-teaser").hidden = !list.length;
    $("note-cards").innerHTML = list.map((n) => {
      const img = n.photo ? `<img loading="lazy" alt="" src="${sized(n.photo, "thumb")}" onerror="this.onerror=null;this.src='${upload(n.photo)}'">` : "";
      const date = n.date ? new Date(n.date).toLocaleDateString(LANG === "si" ? "si-LK" : "en-GB", { month: "long", year: "numeric" }) : "";
      const meta = [date, esc(n.place)].filter(Boolean).join(" · ");
      return `<a class="note-card reveal in" href="notes.html">${img}<div><p class="meta">${meta}</p><h3>${esc(pick(n, "title"))}</h3><span class="more">${esc(t("notes.read"))}</span></div></a>`;
    }).join("");
  }

  // ---------- contact form (Formspree) ----------
  // He creates a free form at formspree.io with his email and pastes the
  // form ID into Site settings in Pages CMS. Until then only the
  // Instagram button shows. His email address never appears on the page.
  function setupContact() {
    if (site.instagram) {
      $("insta-link").href = `https://www.instagram.com/${encodeURIComponent(site.instagram)}/`;
      $("insta-handle").textContent = "@" + site.instagram;
    }
    const id = (site.contact_form_id || "").trim();
    const form = $("contact-form");
    if (!id) return;
    form.hidden = false;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const status = $("form-status");
      const btn = form.querySelector("button");
      btn.disabled = true;
      status.textContent = t("contact.sending");
      try {
        const r = await fetch(`https://formspree.io/f/${encodeURIComponent(id)}`, {
          method: "POST",
          body: new FormData(form),
          headers: { Accept: "application/json" },
        });
        if (!r.ok) throw new Error(r.status);
        form.reset();
        status.textContent = t("contact.sent");
      } catch {
        status.textContent = t("contact.error");
      }
      btn.disabled = false;
    };
  }

  // ---------- lightbox ----------
  let lbList = [];
  let current = 0;

  function show(i) {
    current = (i + lbList.length) % lbList.length;
    const p = lbList[current];
    lbImg.classList.add("loading");
    lbImg.onload = () => lbImg.classList.remove("loading");
    loadWithFallback(lbImg, p.image, "full");
    lbImg.alt = p.species || "";
    lbCap.innerHTML = caption(p);
    $("lb-count").textContent = `${String(current + 1).padStart(2, "0")} / ${String(lbList.length).padStart(2, "0")}`;
    // Start loading the neighbours so arrowing through feels instant
    [current + 1, current - 1].forEach((j) => {
      const q = lbList[(j + lbList.length) % lbList.length];
      if (q) new Image().src = sized(q.image, "full");
    });
  }

  function open(list, i) { lbList = list; show(i); lb.showModal(); }

  lb.querySelector(".lb-close").onclick = () => lb.close();
  lb.querySelector(".lb-prev").onclick = () => show(current - 1);
  lb.querySelector(".lb-next").onclick = () => show(current + 1);
  lb.addEventListener("click", (e) => { if (e.target === lb || e.target.tagName === "FIGURE") lb.close(); });
  document.addEventListener("keydown", (e) => {
    if (!lb.open) return;
    if (e.key === "ArrowLeft") show(current - 1);
    if (e.key === "ArrowRight") show(current + 1);
  });

  let touchX = null;
  lb.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  document.querySelectorAll(".filter").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".filter").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      filter = btn.dataset.filter;
      renderGallery();
    };
  });

  // Photos load after the page, which moves everything below the gallery.
  // So for links like ".../#contact", jump again as the gallery settles,
  // unless the visitor has already started scrolling.
  function jumpToHash() {
    const el = location.hash && document.querySelector(location.hash);
    if (!el) return;
    let userScrolled = false;
    const stop = () => { userScrolled = true; };
    ["wheel", "touchstart", "keydown"].forEach((ev) => addEventListener(ev, stop, { once: true, passive: true }));
    [0, 400, 1200, 2500].forEach((ms) => setTimeout(() => { if (!userScrolled) el.scrollIntoView(); }, ms));
  }

  // ---------- load ----------
  const getJSON = (url) => fetch(url, { cache: "no-cache" }).then((r) => r.json());

  Promise.all([
    getJSON("data/photos.json"),
    getJSON("data/site.json").catch(() => ({})),
    getJSON("data/notes.json").catch(() => []),
  ])
    .then(([list, settings, noteList]) => {
      photos = (list || []).filter((p) => p && p.image);
      site = settings || {};
      notes = noteList || [];
      renderCollage();
      renderMarquee();
      renderCounts();
      renderGallery();
      renderAwards();
      renderStats();
      renderAbout();
      renderNotes();
      setupContact();
      jumpToHash();
      // Re-draw the parts that have English/Sinhala text
      document.addEventListener("langchange", () => { renderStats(); renderAbout(); renderNotes(); renderAwards(); });
    })
    .catch(() => { grid.textContent = "Couldn't load the photo list."; });
})();
