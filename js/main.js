/*
  main.js - home page.
  Loads data/photos.json, data/site.json and data/notes.json (all edited
  in Pages CMS) and builds the film (lake scene, then the photos seen
  through the lens), the gallery, award photos, about text, credits,
  field-notes teaser and the contact form. Also runs the full-screen photo
  viewer (zooms out of the photo you clicked; arrows, swipe, drag down to
  close).

  Each upload lives in assets/photos/uploads/. When the site is deployed,
  a GitHub Action makes web-sized copies in assets/photos/thumb/ and
  assets/photos/full/. Locally those copies don't exist, so the page
  falls back to the upload.

  Motion helpers (UI.onFrame, UI.observeReveal, ...) come from js/ui.js,
  the lake itself from js/scene.js.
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

  // A photo's own colours, blurred and dimmed into a small picture. Stretched
  // over the screen, it becomes the light behind that photo. The blur is done
  // once here, because blurring a whole screen on every frame is slow.
  const ambientCache = new Map();
  function ambient(img) {
    const key = img.currentSrc || img.src;
    if (!img.naturalWidth) return "none";
    if (!ambientCache.has(key)) {
      // Shrink to 8 dots, then grow in small steps: each step softens it more
      let from = img;
      for (const s of [32, 8, 14, 26, 50, 100, 200]) {
        const c = document.createElement("canvas");
        c.width = c.height = s;
        const g = c.getContext("2d");
        g.imageSmoothingQuality = "high";
        g.drawImage(from, 0, 0, s, s);
        if (s === 200) { g.fillStyle = "rgba(6, 9, 12, 0.4)"; g.fillRect(0, 0, s, s); }
        from = c;
      }
      ambientCache.set(key, `url(${from.toDataURL("image/jpeg", 0.92)})`);
    }
    return ambientCache.get(key);
  }

  function tile(p, onClick, copy = "thumb") {
    const fig = document.createElement("figure");
    fig.className = "tile";
    fig.tabIndex = 0;
    fig.setAttribute("role", "button");
    fig.setAttribute("aria-label", p.species || "Photo");
    // Lets the browser glide each photo to its new place when filtering
    if (!UI.reduce) fig.style.viewTransitionName = `photo-${photos.indexOf(p)}`;
    fig.innerHTML =
      (p.award ? `<span class="badge">★ ${esc(t("nav.awards"))}</span>` : "") +
      `<img loading="lazy" decoding="async" alt="${esc(p.species)}"><figcaption>${caption(p)}</figcaption>`;
    const img = fig.querySelector("img");
    // Rows are filled edge to edge using each photo's shape (--r). It is
    // known before the photo downloads (sizes.json is written when the site
    // is published), so nothing jumps.
    const shape = (w, h) => { fig._size = [w, h]; fig.style.setProperty("--r", (w / h).toFixed(4)); };
    const size = fig._size || sizes[fileName(p.image)] || p._size;
    if (size) shape(size[0], size[1]);
    img.addEventListener("load", () => {
      p._size = [img.naturalWidth, img.naturalHeight];
      if (!size) shape(...p._size);
      fig.classList.add("ready");
    });
    // Until the real photo is uploaded, show a labelled placeholder
    loadWithFallback(img, p.image, copy, () => fig.classList.add("missing"));
    fig._photo = p;
    fig.onclick = () => onClick(img);
    fig.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(img); } };
    return fig;
  }

  // ---------- the lake scene ----------
  const film = $("top");
  const opening = $("opening");
  const sceneBox = $("scene");
  const finder = $("finder");
  let lake = null; // null until (and unless) WebGL is ready
  let night = null;

  // The hour of day at the lake: real Sri Lankan time until someone
  // drags the slider.
  const hourInput = $("hour");
  let liveHour = true;
  const clockFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit", hour12: false });
  function sriLankaHour() {
    const [h, m] = clockFmt.format(new Date()).split(":").map(Number);
    return (h % 24) + m / 60;
  }
  const phaseOf = (h) => (h < 5 || h >= 18.7 ? "night" : h < 6.1 ? "dawn" : h < 7.5 || (h >= 16.75 && h < 18.7) ? "golden" : "day");
  function showHour() {
    if (liveHour) hourInput.value = sriLankaHour();
    const h = +hourInput.value % 24;
    const mins = Math.round(h * 60) % 1440;
    const text = `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
    $("hour-time").textContent = text;
    $("hour-phase").textContent = t("time." + phaseOf(h));
    hourInput.setAttribute("aria-valuetext", `${text}, ${t("time." + phaseOf(h))}`);
    if (lake) { lake.hour = h; lake.dirty = true; }
    LakeSound.set({ night: phaseOf(h) === "night" ? 1 : phaseOf(h) === "day" ? 0 : 0.45 });
  }
  hourInput.addEventListener("input", () => { liveHour = false; showHour(); });
  $("hour-live").onclick = () => { liveHour = true; showHour(); };
  setInterval(showHour, 20000);
  document.addEventListener("langchange", showHour);

  const nameInSky = () => lake && lake.setTitle(t("hero.first").toUpperCase(), t("hero.last").toUpperCase());
  document.addEventListener("langchange", nameInSky);

  async function startLake() {
    showHour();
    try {
      const s = new Scene($("lake"), {});
      s.hour = s.shown = +hourInput.value;
      // The name is drawn into the picture, so its font has to be there first
      const font = Promise.race([
        Promise.all([700, 300].map((w) => document.fonts.load(`${w} 40px "Gemunu Libre"`, "DEWදෙව්"))),
        new Promise((r) => setTimeout(r, 1800)),
      ]).catch(() => {});
      await Promise.all([s.ready, font]);
      lake = s;
      s.onlost = () => { lake = null; root.classList.remove("has-lake"); };
      nameInSky();
      s.blur = UI.reduce ? 0 : 5;
      s.titleA = UI.reduce ? 1 : 0;
      s.render(0.016, 3000);
      root.classList.add("has-lake");
    } catch (err) {
      console.info("Lake scene is off:", err.message || err); // plain photo instead
    }
    UI.start();
    requestAnimationFrame(layoutFilm);
  }

  if (UI.fine) addEventListener("pointermove", (e) => {
    const m = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5];
    if (lake) lake.mouseTo = m;
    if (night) night.mouseTo = m;
  }, { passive: true });

  // The night lake is only set up when someone gets near it
  if ("IntersectionObserver" in window) {
    const box = $("night");
    let near = false;
    const o = new IntersectionObserver(([e]) => {
      near = e.isIntersecting;
      if (!near || night || box._tried) return;
      box._tried = true;
      const s = new Scene($("lake-night"), { hour: 22.5, sun: [0.93, 0.17, 0.5], region: [0.5, 0, 0.5, 0.86], dpr: 1.25 });
      s.ready.then(() => { night = s; s.render(0.016, 3000); box.classList.add("on"); }).catch(() => {});
    }, { rootMargin: "500px 0px" });
    o.observe(box);
    UI.onFrame((dt, now) => {
      if (!night || !near) return;
      if (UI.reduce) { if (night.dirty) { night.dirty = false; night.render(0.016, 3000); } return; }
      const r = box.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0 && !lb.open) night.render(dt, now);
    });
  }

  // ---------- through the lens ----------
  // The first photo in the list, then the ones ticked "Featured" in Pages
  // CMS. Until he picks some, the first eight.
  const frames = $("frames");
  let shots = [];
  let frameEls = [];

  function renderFrames() {
    const picked = photos.filter((p) => p.featured);
    shots = picked.length < 3 ? photos.slice(0, 8) : [photos[0], ...picked.filter((p) => p !== photos[0])];
    finder.hidden = !shots.length;
    frames.innerHTML = shots.map((p) => `
      <figure class="frame">
        <div class="amb"></div>
        <button class="print" aria-label="${esc(p.species)}"><img alt="" decoding="async"></button>
        <figcaption><h2>${esc(p.species)}</h2>${p.scientific_name ? `<i>${esc(p.scientific_name)}</i>` : ""}</figcaption>
      </figure>`).join("");
    frameEls = [...frames.children];
    frameEls.forEach((el, i) => {
      const img = el.querySelector("img");
      img.onload = () => {
        el.querySelector(".amb").style.backgroundImage = ambient(img);
        el.style.setProperty("--r", (img.naturalWidth / img.naturalHeight).toFixed(4)); // never cropped
        shownF = -1;
      };
      loadWithFallback(img, shots[i].image, "full");
      el.querySelector(".print").onclick = () => open(shots, i, img);
    });
    $("hud-total").textContent = pad(shots.length);
    $("hud-ticks").innerHTML = shots.map(() => "<i></i>").join("");
    layoutFilm();
  }

  // How far to scroll (in screens): into the lens, then for each photo
  const PUSH = 1.9, EACH = 0.85, REST = 0.45;
  let vh = innerHeight;
  function layoutFilm() {
    // Phone address bars change the height while scrolling; ignore that
    if (Math.abs(innerHeight - vh) > 140 || UI.fine) vh = innerHeight;
    if (UI.reduce) { $("featured").style.top = `${finder.offsetTop + 72}px`; return; }
    film.style.height = `${(1 + PUSH + EACH * Math.max(0, shots.length - 1) + REST) * vh}px`;
    $("featured").style.top = `${PUSH * vh + 72}px`;
  }
  addEventListener("resize", layoutFilm);
  layoutFilm();

  const step = (a, b, v) => { const k = UI.clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const bars = document.querySelector(".bars");
  const af = $("af");
  let smoothP = 0, smoothF = 0, shownF = -1, wasOpen = null, introAt = 0;
  UI.introDone.then(() => { introAt = performance.now(); });

  UI.onFrame((dt, now) => {
    if (UI.reduce) { // one still picture, redrawn only when something changes
      if (lake && lake.dirty) { lake.dirty = false; lake.shown = lake.hour; lake.render(0.016, 3000); }
      return;
    }
    const y = scrollY - film.offsetTop;
    if (y > film.offsetHeight) return;
    const k = UI.ease(0.22, dt);
    smoothP = UI.lerp(smoothP, UI.clamp(y / (PUSH * vh), 0, 1), k);
    smoothF = UI.lerp(smoothF, UI.clamp((y - PUSH * vh) / (EACH * vh), 0, Math.max(0, shots.length - 1)), k);
    const p = smoothP;

    // The opening words lift away as the camera starts to move
    const out = step(0.02, 0.2, p);
    opening.style.opacity = 1 - out;
    opening.style.transform = `translate3d(0,${(-out * 50).toFixed(1)}px,0)`;
    opening.style.visibility = out > 0.98 ? "hidden" : "";

    const irisOpen = step(0.62, 1, p);
    const covered = irisOpen < 0.995;
    if (covered !== wasOpen) { wasOpen = covered; sceneBox.style.visibility = covered ? "" : "hidden"; }
    finder.style.visibility = p > 0.55 ? "" : "hidden";
    LakeSound.set({ inside: p > 0.5 ? 1 : 0 });
    if (lake) {
      const since = introAt ? (now - introAt) / 1000 : 0;
      lake.push = step(0, 0.74, p);
      lake.dark = step(0.42, 0.7, p);
      lake.iris = irisOpen * irisOpen;
      lake.blur = 5 * (1 - step(0.1, 1.9, since)); // focus pull at the start
      lake.titleA = step(0.7, 2.4, since) * (1 - step(0.22, 0.45, p));
      if (covered && !lb.open) lake.render(dt, now);
    } else {
      sceneBox.style.opacity = 1 - step(0.5, 0.95, p);
    }

    // Each photo rests, then the next one is pulled into focus
    if (!frameEls.length || p < 0.5) return;
    const i0 = Math.floor(smoothF);
    const pos = i0 + step(0.28, 0.72, smoothF - i0);
    if (Math.abs(pos - shownF) < 0.0004) return;
    shownF = pos;
    frameEls.forEach((el, i) => {
      const d = i - pos, a = Math.abs(d);
      const on = a < 0.98;
      el.style.visibility = on ? "visible" : "hidden";
      if (!on) return;
      const [amb, print, cap] = el.children;
      amb.style.opacity = i <= pos ? 1 : 1 - a; // the new light fades in over the old
      const vis = UI.clamp(1.12 - a * 2.1, 0, 1);
      print.style.opacity = vis;
      print.style.filter = a > 0.01 ? `blur(${(a * 26).toFixed(1)}px)` : "";
      print.style.transform = `scale(${(1 - d * 0.16).toFixed(4)})`;
      cap.style.opacity = UI.clamp(1.1 - a * 2.6, 0, 1);
      cap.style.transform = `translate3d(0,${(d * 90).toFixed(1)}px,0)`;
    });
    const near = Math.round(pos);
    const off = Math.abs(pos - near);
    af.classList.toggle("locked", off < 0.02);
    af.style.setProperty("--off", off.toFixed(3));
    $("hud-cur").textContent = pad(near + 1);
    [...$("hud-ticks").children].forEach((el, i) => el.classList.toggle("on", i === near));
    placeAF(near);
  });

  // The focus frame hugs whichever photo is showing
  function placeAF(i) {
    const print = frameEls[i] && frameEls[i].querySelector(".print");
    if (!print) return;
    af.style.left = `${print.offsetLeft}px`;
    af.style.top = `${print.offsetTop}px`;
    af.style.width = `${print.offsetWidth}px`;
    af.style.height = `${print.offsetHeight}px`;
  }
  new ResizeObserver(() => { shownF = -1; }).observe(finder);

  // ---------- gallery ----------

  function renderGallery() {
    const visible = filter === "all" ? photos.slice() : photos.filter((p) => p.category === filter);
    grid.innerHTML = "";
    visible.forEach((p, i) => grid.appendChild(tile(p, (img) => open(visible, i, img))));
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
      document.querySelectorAll(".filter").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
      });
      filter = btn.dataset.filter;
      moveIndicator();
      // Photos glide to their new places where the browser supports it
      if (document.startViewTransition && !UI.reduce) {
        root.classList.add("sorting");
        const vt = document.startViewTransition(renderGallery);
        vt.ready.catch(() => {}); // skipped if the tab is hidden
        vt.finished.finally(() => root.classList.remove("sorting"));
      } else renderGallery();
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
    winners.forEach((p, i) => {
      const f = tile(p, (img) => open(winners, i, img), "full");
      f.style.viewTransitionName = ""; // that name belongs to its gallery tile
      g.appendChild(f);
    });
  }

  function renderAbout() {
    $("about-text").innerHTML = paragraphs(pick(site, "about"));
    const gear = (site.gear || []).filter((g) => g && g.name);
    $("gear").hidden = !gear.length;
    $("gear").querySelectorAll("dd").forEach((d) => d.remove());
    $("gear").insertAdjacentHTML("beforeend", gear
      .map((g) => `<dd>${esc(g.name)}${pick(g, "use") ? ` <small>${esc(pick(g, "use"))}</small>` : ""}</dd>`)
      .join(""));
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
    const small = new Image(); // the room takes on the photo's own light
    small.onload = () => { if (lbList[current] === p) lbBg.style.setProperty("--amb", ambient(small)); };
    loadWithFallback(small, p.image, "thumb");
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

  // Small photos are shown a little larger than they are, never cropped
  function fitImg() {
    if (!lbImg.naturalWidth) return;
    const cs = getComputedStyle(stage);
    const w = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    lbImg.style.width = `${Math.min(lbImg.naturalWidth * 1.8, w, (h * lbImg.naturalWidth) / lbImg.naturalHeight)}px`;
  }
  lbImg.addEventListener("load", fitImg);
  addEventListener("resize", () => { if (lb.open) fitImg(); });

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
    setInfo();
    anim(lbBg, [{ opacity: 0 }, { opacity: 1 }], 500, "ease");
    anim(lbUi, [{ opacity: 0 }, { opacity: 1 }], 600, "ease");

    const p = lbList[current];
    if (fromImg && fromImg.complete && fromImg.naturalWidth) {
      // Zoom straight out of the photo that was clicked
      lbImg.src = fromImg.currentSrc || fromImg.src;
      try { await lbImg.decode(); } catch {}
      fitImg();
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

  startLake();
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
      renderCounts();
      renderFrames();
      renderGallery();
      renderAwards();
      renderAbout();
      renderNotes();
      setupContact();
      moveIndicator();
      jumpToHash();
      // Re-draw the parts that have English/Sinhala text
      document.addEventListener("langchange", () => { renderAbout(); renderNotes(); renderAwards(); });
    })
    .catch(() => { grid.textContent = "Couldn't load the photo list."; });
})();
