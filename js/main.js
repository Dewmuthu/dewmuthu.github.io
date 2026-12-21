/*
  main.js - home page.
  Loads data/photos.json, data/site.json and data/notes.json (all edited
  in Pages CMS) and builds the hero collage, species marquee, featured
  reel, gallery, stats, award photos, about text, gear list, field-notes
  teaser and the contact form. Also runs the full-screen photo viewer
  (zooms out of the photo you clicked; arrows, swipe, drag down to close).

  Each upload lives in assets/photos/uploads/. When the site is deployed,
  a GitHub Action makes web-sized copies in assets/photos/thumb/ and
  assets/photos/full/. Locally those copies don't exist, so the page
  falls back to the upload.

  Motion helpers (UI.onFrame, UI.observeReveal, ...) come from js/ui.js.
*/
(function () {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const grid = $("grid");
  let photos = [];
  let site = {};
  let notes = [];
  let filter = "all";
  let sizes = {};

  // ---------- helpers ----------

  // Pages CMS stores paths like "/assets/photos/uploads/x.jpg". Make them
  // relative so the site also works at a sub-path (user.github.io/repo/).
  const rel = (p) => (p || "").replace(/^\/+/, "");
  const fileName = (p) => rel(p).split("/").pop();
  const sized = (p, size) => `assets/photos/${size}/${encodeURIComponent(fileName(p))}`;
  const upload = (p) => rel(p).split("/").map(encodeURIComponent).join("/");
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const paragraphs = (text) => String(text || "").split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("");
  const pad = (n) => String(n).padStart(2, "0");

  // Try the resized copy first, then the original upload, then give up.
  function loadWithFallback(img, p, size, onFail) {
    img.onerror = () => {
      img.onerror = onFail || null;
      img.src = upload(p);
    };
    img.src = sized(p, size);
  }
  // Same, as a promise that settles when the picture is ready (or failed)
  function loadInto(img, p, size) {
    return new Promise((done) => {
      img.onload = () => done(true);
      loadWithFallback(img, p.image, size, () => done(false));
    });
  }

  function caption(p) {
    const sci = p.scientific_name ? ` <i>${esc(p.scientific_name)}</i>` : "";
    const place = p.place ? ` · ${esc(p.place)}` : "";
    const award = p.award ? `<span class="award-line">★ ${esc(p.award)}</span>` : "";
    return `<strong>${esc(p.species)}</strong>${sci}${place}${award}`;
  }

  function tile(p, onClick, delay) {
    const fig = document.createElement("figure");
    fig.className = "tile";
    fig.style.setProperty("--d", `${delay || 0}s`);
    fig.tabIndex = 0;
    fig.setAttribute("role", "button");
    fig.setAttribute("aria-label", p.species || "Photo");
    fig.dataset.tilt = "";
    fig.dataset.cursor = "view";
    fig.innerHTML =
      (p.award ? `<span class="badge">★ ${esc(t("nav.awards"))}</span>` : "") +
      `<img loading="lazy" decoding="async" alt="${esc(p.species)}"><span class="glare" aria-hidden="true"></span><figcaption>${caption(p)}</figcaption>`;
    const img = fig.querySelector("img");
    // Hold the photo's exact shape before it downloads (sizes.json is
    // written when the site is published), so the columns don't jump.
    const size = sizes[fileName(p.image)];
    if (size) { img.width = size[0]; img.height = size[1]; }
    img.addEventListener("load", () => fig.classList.add("ready"));
    // Until the real photo is uploaded, show a labelled placeholder
    loadWithFallback(img, p.image, "thumb", () => fig.classList.add("missing"));
    fig._photo = p;
    fig.onclick = () => onClick(img);
    fig.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(img); } };
    UI.observeReveal(fig);
    return fig;
  }

  // ---------- hero ----------

  // The first three photos in the list are laid out like prints at the top
  function renderCollage() {
    const box = $("hero-collage");
    box.innerHTML = "";
    const loads = photos.slice(0, 3).map((p, i) => {
      const layer = document.createElement("div");
      layer.className = `layer l${i + 1}`;
      layer.dataset.depth = [1, 0.55, 1.5][i];
      layer.innerHTML = `<figure><img alt=""></figure>`;
      box.appendChild(layer);
      const img = layer.querySelector("img");
      return new Promise((done) => {
        img.onload = done;
        loadWithFallback(img, p.image, "full", () => { layer.remove(); done(); });
      });
    });
    Promise.all(loads).then(UI.markHeroReady);
  }

  // Live time in Sri Lanka, and whether it's golden hour there
  function startClock() {
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit", hour12: false });
    const tick = () => {
      const s = fmt.format(new Date());
      const [h, m] = s.split(":").map(Number);
      const mins = h * 60 + m;
      const phase = mins < 300 || mins >= 1100 ? "night" : mins < 365 ? "dawn" : mins < 450 || mins >= 1005 ? "golden" : "day";
      $("clock-time").textContent = s;
      $("clock-phase").textContent = "· " + t("time." + phase);
      $("clock-dot").className = "clock-dot " + phase;
    };
    tick();
    setInterval(tick, 20000);
    document.addEventListener("langchange", tick);
  }

  // A ticker of every species in the gallery
  function renderMarquee() {
    const names = [...new Set(photos.map((p) => (p.species || "").trim()).filter(Boolean))];
    const track = $("marquee");
    if (!names.length) { track.parentNode.hidden = true; return; }
    const one = names.map((n) => `<span>${esc(n)}</span>`).join("");
    track.innerHTML = one + one; // twice, so the loop is seamless
  }

  // "23 species · 2 awards", worked out from the photo list
  function renderStats() {
    const count = (key) => new Set(photos.map((p) => (p[key] || "").trim().toLowerCase()).filter(Boolean)).size;
    const items = [
      [count("species"), t("stats.species")],
      [count("place"), t("stats.parks")],
      [2, t("stats.awards")], // SOBA SEYA 2026 x2; update when he wins more
    ].filter(([n]) => n > 0);
    const box = $("stats");
    const counted = box.dataset.counted;
    box.innerHTML = items.map(([n, label]) => `<li><strong data-count-to="${n}"${counted ? ' data-counted="1"' : ""}>${n}</strong>${esc(label)}</li>`).join("");
    box.dataset.counted = "1";
    UI.countUp(box);
  }

  // ---------- featured reel ----------
  // Photos ticked "Featured" in Pages CMS; until he picks some, the first eight.
  const reel = $("featured");
  const reelTrack = $("reel-track");
  let reelList = [];
  let reelPinned = false;
  let reelDist = 0;

  function renderReel() {
    reelList = photos.filter((p) => p.featured);
    if (reelList.length < 3) reelList = photos.slice(0, 8);
    reel.hidden = !reelList.length;
    if (!reelList.length) return;
    reelTrack.innerHTML = reelList.map((p, i) => `
      <figure class="reel-card" data-cursor="view" tabindex="0" role="button" aria-label="${esc(p.species)}">
        <div class="rc-media"><img alt="${esc(p.species)}" loading="${i < 3 ? "eager" : "lazy"}" decoding="async"></div>
        <figcaption class="rc-cap"><span class="rc-num">${pad(i + 1)}</span><h3>${esc(p.species)}</h3>${p.scientific_name ? `<i>${esc(p.scientific_name)}</i>` : ""}</figcaption>
      </figure>`).join("") +
      `<a class="reel-end" href="#gallery" data-magnetic><b>${photos.length}</b><span>${esc(t("reel.all"))} →</span></a>`;
    [...reelTrack.querySelectorAll(".reel-card")].forEach((card, i) => {
      const img = card.querySelector("img");
      loadWithFallback(img, reelList[i].image, "full", () => card.remove());
      card.onclick = () => open(reelList, i);
      card.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(reelList, i); } };
    });
    $("reel-total").textContent = pad(reelList.length);
    layoutReel();
  }

  // On wide screens the reel is "pinned": the section is made tall, and
  // scrolling down through it slides the photos sideways.
  function layoutReel() {
    reelPinned = innerWidth > 760 && !UI.reduce;
    reel.classList.toggle("pinned", reelPinned);
    if (!reelPinned) { reel.style.height = ""; reelTrack.style.transform = ""; return; }
    reelDist = Math.max(0, reelTrack.scrollWidth - innerWidth);
    reel.style.height = `${reelDist + innerHeight}px`;
  }
  addEventListener("resize", () => { if (reelList.length) layoutReel(); });
  // When swiping on a phone, keep the "03 / 08" counter in step
  reelTrack.addEventListener("scroll", () => {
    if (reelPinned) return;
    const card = reelTrack.querySelector(".reel-card");
    if (!card) return;
    const i = Math.round(reelTrack.scrollLeft / (card.offsetWidth + parseFloat(getComputedStyle(reelTrack).columnGap || 0)));
    $("reel-cur").textContent = pad(Math.min(reelList.length, i + 1));
  }, { passive: true });

  let reelX = 0;
  UI.onFrame((dt) => {
    if (!reelPinned || reel.hidden) return;
    const r = reel.getBoundingClientRect();
    if (r.bottom < -50 || r.top > innerHeight + 50) return;
    const p = UI.clamp(-r.top / (r.height - innerHeight || 1), 0, 1);
    reelX = UI.lerp(reelX, p * reelDist, UI.ease(0.18, dt));
    reelTrack.style.transform = `translate3d(${(-reelX).toFixed(1)}px,0,0)`;
    $("reel-bar").style.transform = `scaleX(${(reelX / (reelDist || 1)).toFixed(4)})`;
    $("reel-cur").textContent = pad(Math.min(reelList.length, 1 + Math.floor((reelX / (reelDist || 1)) * reelList.length * 0.999)));
    // Each photo slides a little inside its frame, for depth
    for (const img of reelTrack.querySelectorAll(".rc-media img")) {
      const b = img.parentNode.getBoundingClientRect();
      if (b.right < 0 || b.left > innerWidth) continue;
      const k = (b.left + b.width / 2 - innerWidth / 2) / innerWidth;
      img.style.transform = `translate3d(${(k * -7).toFixed(2)}%,0,0)`;
    }
  });

  // ---------- gallery ----------

  function renderGallery() {
    const visible = filter === "all" ? photos.slice() : photos.filter((p) => p.category === filter);
    grid.innerHTML = "";
    visible.forEach((p, i) => grid.appendChild(tile(p, (img) => open(visible, i, img), (i % 4) * 0.08)));
    requestAnimationFrame(() => { if (reelList.length) layoutReel(); });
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

  // The pill behind the active filter slides to the one you pick
  const filters = document.querySelector(".filters");
  function moveIndicator() {
    const on = filters.querySelector(".filter.is-active");
    const ind = $("filter-ind");
    if (!on || !on.offsetWidth) return;
    ind.style.left = `${on.offsetLeft}px`;
    ind.style.width = `${on.offsetWidth}px`;
    filters.classList.add("ready");
  }
  document.querySelectorAll(".filter").forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.filter === filter) return;
      document.querySelectorAll(".filter").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      filter = btn.dataset.filter;
      moveIndicator();
      grid.classList.add("leaving");
      setTimeout(() => { renderGallery(); grid.classList.remove("leaving"); }, UI.reduce ? 0 : 350);
    };
  });
  addEventListener("resize", moveIndicator);
  document.addEventListener("langchange", () => requestAnimationFrame(moveIndicator));

  // ---------- awards, about, notes ----------

  function renderAwards() {
    const winners = photos.filter((p) => p.award);
    $("award-photos").hidden = !winners.length;
    const g = $("award-grid");
    g.innerHTML = "";
    winners.forEach((p, i) => g.appendChild(tile(p, (img) => open(winners, i, img), i * 0.1)));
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
      return `<a class="note-card" href="notes.html">${img}<div><p class="meta">${meta}</p><h3>${esc(pick(n, "title"))}</h3><span class="more">${esc(t("notes.read"))}</span></div></a>`;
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

  // ---------- photo viewer ----------
  const lb = $("lightbox");
  const lbImg = $("lb-img");
  const lbBg = $("lb-bg");
  const lbUi = lb.querySelector(".lb-ui");
  const stage = $("lb-stage");
  const strip = $("lb-strip");
  const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
  let lbList = [];
  let current = 0;
  let busy = false;
  let closing = false;

  // "hold" keeps the end state until clearAnims(), so nothing flickers back
  const anim = (el, frames, ms, easing, hold) =>
    UI.reduce ? Promise.resolve() : el.animate(frames, { duration: ms, easing: easing || EASE, fill: hold ? "forwards" : "none" }).finished.catch(() => {});
  const clearAnims = (...els) => els.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));

  // Transform that makes lbImg sit exactly over another element
  function flipFrom(el) {
    const a = el.getBoundingClientRect(), b = lbImg.getBoundingClientRect();
    if (!a.width || !b.width) return null;
    return `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${a.width / b.width}, ${a.height / b.height})`;
  }

  function setInfo() {
    const p = lbList[current];
    lbImg.alt = p.species || "";
    $("lb-cap").innerHTML = caption(p);
    $("lb-count").textContent = `${pad(current + 1)} / ${pad(lbList.length)}`;
    [...strip.children].forEach((b, i) => b.classList.toggle("on", i === current));
    const on = strip.children[current];
    if (on) strip.scrollTo({ left: on.offsetLeft - strip.clientWidth / 2 + on.clientWidth / 2, behavior: UI.reduce ? "auto" : "smooth" });
    // Start loading the neighbours so arrowing through feels instant
    [current + 1, current - 1].forEach((j) => {
      const q = lbList[(j + lbList.length) % lbList.length];
      if (q) new Image().src = sized(q.image, "full");
    });
  }

  function buildStrip() {
    strip.innerHTML = "";
    lbList.forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "lb-thumb";
      b.setAttribute("aria-label", p.species || `Photo ${i + 1}`);
      b.innerHTML = `<img alt="" loading="lazy">`;
      loadWithFallback(b.querySelector("img"), p.image, "thumb");
      b.onclick = () => go(i > current ? 1 : -1, i);
      strip.appendChild(b);
    });
  }

  async function open(list, i, fromImg) {
    if (lb.open) return;
    lbList = list;
    current = i;
    buildStrip();
    lb.classList.remove("zen");
    lbImg.style.transform = "";
    lbImg.style.opacity = "0";
    lb.showModal();
    root.classList.add("lb-open");
    UI.cursorInto(lb);
    setInfo();
    anim(lbBg, [{ opacity: 0 }, { opacity: 1 }], 500, "ease");
    anim(lbUi, [{ opacity: 0 }, { opacity: 1 }], 600, "ease");

    const p = lbList[current];
    if (fromImg && fromImg.complete && fromImg.naturalWidth) {
      // Zoom straight out of the photo that was clicked
      lbImg.src = fromImg.currentSrc || fromImg.src;
      try { await lbImg.decode(); } catch {}
      const from = flipFrom(fromImg);
      lbImg.style.opacity = "";
      if (from) anim(lbImg, [{ transform: from, borderRadius: "10px" }, { transform: "none" }], 800);
      // Then swap in the large version once it has loaded
      const hi = new Image();
      hi.onload = () => { if (lbList[current] === p && lb.open) lbImg.src = hi.src; };
      loadWithFallback(hi, p.image, "full");
    } else {
      await loadInto(lbImg, p, "full");
      lbImg.style.opacity = "";
      anim(lbImg, [{ opacity: 0, transform: "scale(0.94)" }, { opacity: 1, transform: "none" }], 700);
    }
  }

  async function close() {
    if (!lb.open || closing) return;
    closing = true;
    // Fly back into the tile if it's on screen, otherwise just fade
    const p = lbList[current];
    const tileEl = [...document.querySelectorAll(".tile")].find((f) => f._photo === p);
    const target = tileEl && tileEl.querySelector("img");
    const r = target && target.getBoundingClientRect();
    const onScreen = r && r.bottom > 0 && r.top < innerHeight && r.width;
    const startT = getComputedStyle(lbImg).transform;
    const fly = onScreen ? flipFrom(target) : null;
    await Promise.all([
      fly
        ? anim(lbImg, [{ transform: startT }, { transform: fly, borderRadius: "10px" }], 650, null, true)
        : anim(lbImg, [{ opacity: 1, transform: startT }, { opacity: 0, transform: "scale(0.94)" }], 350, null, true),
      anim(lbBg, [{ opacity: getComputedStyle(lbBg).opacity }, { opacity: 0 }], fly ? 600 : 350, "ease", true),
      anim(lbUi, [{ opacity: 1 }, { opacity: 0 }], 300, "ease", true),
    ]);
    lb.close();
    clearAnims(lbImg, lbBg, lbUi);
    root.classList.remove("lb-open");
    UI.cursorInto(document.body);
    lbImg.style.transform = "";
    lbBg.style.opacity = "";
    lbImg.removeAttribute("src");
    closing = false;
  }

  // Slide to the next/previous photo (dir: 1 or -1), or jump to index `to`
  async function go(dir, to) {
    if (busy || closing || lbList.length < 2) return;
    const next = to !== undefined ? to : (current + dir + lbList.length) % lbList.length;
    if (next === current) return;
    busy = true;
    const startT = lbImg.style.transform || "none";
    await anim(lbImg, [{ transform: startT, opacity: 1 }, { transform: `translateX(${-dir * 90}px)`, opacity: 0 }], 260, "cubic-bezier(0.5, 0, 0.75, 0)", true);
    lbImg.style.opacity = "0";
    lbImg.style.transform = "";
    clearAnims(lbImg);
    current = next;
    setInfo();
    await Promise.race([loadInto(lbImg, lbList[current], "full"), new Promise((r) => setTimeout(r, 4000))]);
    lbImg.style.opacity = "";
    anim(lbImg, [{ transform: `translateX(${dir * 90}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], 600);
    busy = false;
  }

  lb.querySelector(".lb-close").onclick = close;
  lb.querySelector(".lb-prev").onclick = () => go(-1);
  lb.querySelector(".lb-next").onclick = () => go(1);
  lb.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); // Esc
  document.addEventListener("keydown", (e) => {
    if (!lb.open) return;
    if (e.key === "ArrowLeft") go(-1);
    if (e.key === "ArrowRight") go(1);
  });

  // Drag sideways to change photo, drag down to close, tap the photo to
  // hide the controls, tap the dark area to close.
  let drag = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || busy || closing) return;
    drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, axis: null, onImg: e.target === lbImg };
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
    if (!drag.axis && Math.hypot(drag.dx, drag.dy) > 8) {
      drag.axis = Math.abs(drag.dx) > Math.abs(drag.dy) ? "x" : "y";
      stage.setPointerCapture(e.pointerId);
    }
    if (drag.axis === "x") {
      lbImg.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx * 0.01}deg)`;
    } else if (drag.axis === "y") {
      const d = Math.max(0, drag.dy);
      lbImg.style.transform = `translateY(${drag.dy}px) scale(${1 - d / 1600})`;
      lbBg.style.opacity = String(1 - Math.min(d / 450, 0.85));
    }
  });
  const endDrag = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.axis) {
      if (d.onImg) lb.classList.toggle("zen");
      else close();
      return;
    }
    if (d.axis === "x" && Math.abs(d.dx) > 70) return go(d.dx < 0 ? 1 : -1);
    if (d.axis === "y" && d.dy > 110) return close();
    const from = lbImg.style.transform;
    lbImg.style.transform = "";
    anim(lbImg, [{ transform: from }, { transform: "none" }], 450);
    anim(lbBg, [{ opacity: lbBg.style.opacity || 1 }, { opacity: 1 }], 300, "ease");
    lbBg.style.opacity = "";
  };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  // ---------- links to a section (…/#contact) ----------
  // Photos load after the page, which moves everything below them. So
  // jump again as things settle, unless the visitor has started scrolling.
  function jumpToHash() {
    const el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (!el) return;
    let userScrolled = false;
    const stop = () => { userScrolled = true; };
    ["wheel", "touchstart", "keydown"].forEach((ev) => addEventListener(ev, stop, { once: true, passive: true }));
    UI.introDone.then(() => [0, 400, 1200, 2500].forEach((ms) => setTimeout(() => { if (!userScrolled) UI.scrollTo(el, true); }, ms)));
  }

  // ---------- load ----------
  const getJSON = (url) => fetch(url, { cache: "no-cache" }).then((r) => r.json());

  startClock();
  Promise.all([
    getJSON("data/photos.json"),
    getJSON("data/site.json").catch(() => ({})),
    getJSON("data/notes.json").catch(() => []),
    getJSON("assets/photos/sizes.json").catch(() => ({})), // only exists on the live site
  ])
    .then(([list, settings, noteList, sizeList]) => {
      sizes = sizeList || {};
      photos = (list || []).filter((p) => p && p.image);
      site = settings || {};
      notes = noteList || [];
      renderCollage();
      renderMarquee();
      renderCounts();
      renderReel();
      renderGallery();
      renderAwards();
      renderStats();
      renderAbout();
      renderNotes();
      setupContact();
      moveIndicator();
      jumpToHash();
      // Re-draw the parts that have English/Sinhala text
      document.addEventListener("langchange", () => { renderStats(); renderAbout(); renderNotes(); renderAwards(); renderReelEnd(); });
    })
    .catch(() => { grid.textContent = "Couldn't load the photo list."; UI.markHeroReady(); });

  function renderReelEnd() {
    const s = reelTrack.querySelector(".reel-end span");
    if (s) s.textContent = `${t("reel.all")} →`;
  }
})();
