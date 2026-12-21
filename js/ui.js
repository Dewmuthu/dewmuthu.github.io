/*
  ui.js - the motion and feel shared by every page.

    - one animation loop (UI.onFrame) that everything else hooks into
    - intro loader: an aperture opens while the first photos load
    - smooth, eased scrolling for mouse wheels and trackpads
    - custom cursor, buttons that lean towards the pointer, 3D tilt
    - headings that slide up word by word (data-split)
    - fade-in on scroll (.reveal), clip-in photos (.reveal-img)
    - header that hides while scrolling down, reading-progress line
    - sky colour that drifts from dawn to night as you scroll
    - species marquee that speeds up and leans with your scrolling
    - fireflies in the contact card, back-to-top ring, count-up numbers
    - mobile menu and active nav link

  Everything that moves is skipped for visitors whose device asks for
  reduced motion. Other scripts use window.UI (see the bottom).
*/
(function () {
  const root = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  // Frame-rate independent easing factor (same feel at 60Hz and 120Hz)
  const ease = (k, dt) => 1 - Math.pow(1 - k, dt * 60);
  const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- one shared animation loop ----------
  const subs = [];
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const fn of subs) fn(dt, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  const UI = (window.UI = { reduce, fine, clamp, lerp, ease, velocity: 0, onFrame: (fn) => subs.push(fn) });

  // ---------- smooth scrolling (mouse wheel / trackpad only) ----------
  // Touch screens already scroll smoothly, so they are left alone.
  const sm = { on: !reduce && fine, y: scrollY, target: scrollY, wheel: false, anim: null };
  const blocked = () => root.classList.contains("menu-open") || root.classList.contains("lb-open") || root.classList.contains("loading");

  if (sm.on) {
    root.style.scrollBehavior = "auto";
    addEventListener("wheel", (e) => {
      if (e.ctrlKey || blocked() || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      if (!sm.wheel && !sm.anim) sm.y = sm.target = scrollY;
      sm.anim = null;
      sm.target = clamp(sm.target + e.deltaY * unit, 0, maxScroll());
      sm.wheel = true;
    }, { passive: false });
    // Keyboard, scrollbar dragging, find-in-page: hand control back
    const release = () => { sm.wheel = false; sm.anim = null; sm.y = sm.target = scrollY; };
    addEventListener("keydown", (e) => { if (!e.target.closest("input, textarea")) release(); });
    addEventListener("pointerdown", (e) => { if (e.clientX > document.documentElement.clientWidth) release(); });
    addEventListener("scroll", () => { if (!sm.wheel && !sm.anim) sm.y = sm.target = scrollY; }, { passive: true });
    UI.onFrame((dt, now) => {
      if (sm.anim) {
        const a = sm.anim;
        const t = clamp((now - a.start) / a.dur, 0, 1);
        const e = t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2; // easeInOutQuint
        sm.y = sm.target = lerp(a.from, a.to(), e);
        scrollTo(0, sm.y);
        if (t === 1) sm.anim = null;
        return;
      }
      if (!sm.wheel) return;
      sm.y = lerp(sm.y, sm.target, ease(0.1, dt));
      if (Math.abs(sm.target - sm.y) < 0.5) { sm.y = sm.target; sm.wheel = false; }
      scrollTo(0, sm.y);
    });
  }

  // Scroll to a y position, or to an element (re-measured during the
  // animation, because photos loading above it can move it)
  UI.scrollTo = function (dest, instant) {
    const y = () => (typeof dest === "number" ? dest : dest.getBoundingClientRect().top + scrollY - (dest.id === "top" ? scrollY : 72));
    const to = () => clamp(y(), 0, maxScroll());
    if (instant || reduce) return scrollTo(0, to());
    if (!sm.on) return scrollTo({ top: to(), behavior: "smooth" });
    const dist = Math.abs(to() - scrollY);
    sm.wheel = false;
    sm.anim = { from: scrollY, to, start: performance.now(), dur: clamp(500 + dist * 0.25, 700, 1600) };
  };

  // In-page links (#gallery, ./#contact) use the eased scroll
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    const url = new URL(a.href, location.href);
    if (url.pathname !== location.pathname || !url.hash) return;
    const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!el) return;
    e.preventDefault();
    setMenu(false);
    UI.scrollTo(el.id === "top" ? 0 : el);
    history.pushState(null, "", url.hash);
  });

  // ---------- header, progress line, sky, back-to-top ----------
  const header = $("#site-header");
  const progress = $("#progress");
  const toTop = $("#to-top");
  const ring = $("#to-top-ring");
  const hero = $(".hero");
  const footWord = $(".footer-word span");
  // Sky colours: dawn → forest day → night, picked by how far down you are
  const SKY = [
    [0.0, [12, 20, 17], [232, 137, 58, 0.17]],
    [0.45, [9, 17, 13], [52, 112, 72, 0.13]],
    [1.0, [7, 10, 18], [70, 95, 170, 0.2]],
  ];
  function skyAt(p) {
    let i = 0;
    while (i < SKY.length - 2 && p > SKY[i + 1][0]) i++;
    const [p0, t0, g0] = SKY[i], [p1, t1, g1] = SKY[i + 1];
    const k = clamp((p - p0) / (p1 - p0), 0, 1);
    const mix = (a, b) => a.map((v, j) => lerp(v, b[j], k));
    const t = mix(t0, t1).map(Math.round), g = mix(g0, g1);
    return [`rgb(${t.join(",")})`, `rgba(${Math.round(g[0])},${Math.round(g[1])},${Math.round(g[2])},${g[3].toFixed(3)})`];
  }

  let lastY = scrollY, lastP = -1, dirAcc = 0;
  UI.onFrame(() => {
    const y = scrollY;
    const dy = y - lastY;
    lastY = y;
    UI.velocity = lerp(UI.velocity, dy, 0.25);
    const max = maxScroll();
    const p = max > 0 ? clamp(y / max, 0, 1) : 0;

    if (header) {
      header.classList.toggle("scrolled", y > 30 || header.dataset.solid === "1");
      // Hide while travelling down, show again on the way up
      dirAcc = Math.sign(dy) === Math.sign(dirAcc) ? dirAcc + dy : dy;
      if (y < 200 || root.classList.contains("menu-open")) header.classList.remove("away");
      else if (dirAcc > 40) header.classList.add("away");
      else if (dirAcc < -30) header.classList.remove("away");
    }
    if (Math.abs(p - lastP) < 0.0005) return;
    lastP = p;
    if (progress) progress.style.transform = `scaleX(${p})`;
    if (toTop) {
      toTop.classList.toggle("show", y > innerHeight * 0.9);
      ring.style.strokeDashoffset = (138.2 * (1 - p)).toFixed(1);
    }
    if (!reduce) {
      const [top, glow] = skyAt(p);
      root.style.setProperty("--sky-top", top);
      root.style.setProperty("--sky-glow", glow);
      if (hero) hero.style.setProperty("--hp", clamp(y / (innerHeight * 0.9), 0, 1).toFixed(3));
      if (footWord) {
        const r = footWord.parentNode.getBoundingClientRect();
        const k = clamp((innerHeight - r.top) / (r.height + 160), 0, 1);
        footWord.style.setProperty("--fy", `${(1 - k) * 45}%`);
      }
    }
  });
  if (toTop) toTop.onclick = () => UI.scrollTo(0);

  // ---------- mobile menu ----------
  const menuBtn = $("#menu-btn");
  function setMenu(open) {
    root.classList.toggle("menu-open", open);
    if (menuBtn) menuBtn.setAttribute("aria-expanded", String(open));
  }
  if (menuBtn) menuBtn.onclick = () => setMenu(!root.classList.contains("menu-open"));
  document.querySelectorAll("#nav a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

  // ---------- reveal on scroll ----------
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          (e.target._revealChild || e.target).classList.add("in");
          if (e.target._revealChild) e.target.classList.add("in");
          io.unobserve(e.target);
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 })
    : null;
  UI.observeReveal = window.observeReveal = (el) => {
    if (!io) return el.classList.add("in");
    // A fully clipped photo counts as invisible, so watch its parent instead
    if (el.classList.contains("reveal-img")) { el.parentNode._revealChild = el; return io.observe(el.parentNode); }
    io.observe(el);
  };
  document.querySelectorAll(".reveal, .reveal-img, [data-split]").forEach((el) => {
    // The hero is on screen from the start; it waits for the intro instead (see CSS)
    if (el.closest(".hero")) {
      if (el.classList.contains("reveal")) el.style.setProperty("--d", `${0.5 + 0.1 * [...document.querySelectorAll(".hero .reveal")].indexOf(el)}s`);
      return el.classList.add("in");
    }
    UI.observeReveal(el);
  });

  // ---------- headings that slide up word by word (or letter by letter) ----------
  // Sinhala letters join together, so Sinhala text is always split by word.
  function split(el) {
    const text = el.textContent.trim();
    if (!text) return;
    const chars = el.dataset.split === "chars" && (typeof LANG === "undefined" || LANG !== "si");
    let i = 0;
    const words = text.split(/\s+/).map((w) => {
      const inner = chars && "Segmenter" in Intl
        ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(w)].map((g) => `<span class="ch" style="--i:${i++}">${esc(g.segment)}</span>`).join("")
        : `<span class="ch" style="--i:${i++}">${esc(w)}</span>`;
      return `<span class="wd">${inner}</span>`;
    });
    el.innerHTML = `<span class="sr">${esc(text)}</span><span aria-hidden="true">${words.join(" ")}</span>`;
    el.classList.add("split");
    if (el.dataset.delay) el.style.setProperty("--base", `${el.dataset.delay}s`);
  }
  const splitAll = () => document.querySelectorAll("[data-split]").forEach(split);
  document.addEventListener("langchange", splitAll);
  splitAll();

  // ---------- intro loader ----------
  let heroReady;
  UI.heroReady = new Promise((r) => (heroReady = r));
  UI.markHeroReady = () => heroReady();

  function finishIntro() {
    root.classList.remove("loading");
    root.classList.add("loaded");
    document.dispatchEvent(new Event("introdone"));
  }
  UI.introDone = new Promise((r) => document.addEventListener("introdone", r, { once: true }));

  const loader = $("#loader");
  if (!loader || reduce) {
    if (loader) loader.remove();
    requestAnimationFrame(finishIntro);
  } else {
    // Draw the six aperture blades
    const svg = $("#aperture");
    const NS = "http://www.w3.org/2000/svg";
    svg.innerHTML = `<defs><clipPath id="ap-clip"><circle cx="50" cy="50" r="40"/></clipPath></defs><circle cx="50" cy="50" r="40"/><g clip-path="url(#ap-clip)"></g>`;
    const g = svg.querySelector("g");
    const blades = [...Array(6)].map(() => g.appendChild(document.createElementNS(NS, "line")));
    function drawAperture(open, spin) {
      // open: 0 = shut, 1 = wide open. Each blade edge is a line that
      // passes "dist" from the centre; a wider opening pushes them out.
      const dist = lerp(3, 38, open);
      blades.forEach((l, i) => {
        const a = (i * Math.PI) / 3 + spin;
        const cx = 50 + Math.cos(a) * dist, cy = 50 + Math.sin(a) * dist;
        const dx = Math.cos(a + Math.PI / 2) * 60, dy = Math.sin(a + Math.PI / 2) * 60;
        l.setAttribute("x1", (cx - dx * 0.2).toFixed(2)); l.setAttribute("y1", (cy - dy * 0.2).toFixed(2));
        l.setAttribute("x2", (cx + dx).toFixed(2)); l.setAttribute("y2", (cy + dy).toFixed(2));
      });
    }
    const seen = sessionStorage.getItem("introSeen");
    sessionStorage.setItem("introSeen", "1");
    const minTime = seen ? 450 : 1800;
    const start = performance.now();
    let ready = false, readyAt = 0, shown = 0, done = false;
    const timeout = new Promise((r) => setTimeout(r, 4500));
    Promise.race([Promise.all([document.fonts ? document.fonts.ready : null, UI.heroReady]), timeout]).then(() => { ready = true; readyAt = performance.now(); });
    const num = $("#loader-num");
    UI.onFrame((dt, now) => {
      if (done) return;
      const goal = ready ? 100 : Math.min(88, ((now - start) / minTime) * 88);
      shown = lerp(shown, goal, ease(ready ? 0.12 : 0.06, dt));
      num.textContent = Math.round(shown);
      drawAperture(Math.pow(shown / 100, 1.4), (now - start) / 2600);
      if (ready && (shown > 99.4 || now - readyAt > 700) && now - start >= minTime) {
        done = true;
        num.textContent = "100";
        loader.classList.add("done");
        setTimeout(finishIntro, 350);
        setTimeout(() => loader.remove(), 1300);
      }
    });
  }

  // ---------- custom cursor ----------
  const cur = $("#cursor"), dot = $("#cursor-dot"), curLabel = $("#cursor-label");
  if (fine && !reduce && cur && dot) {
    root.classList.add("has-cursor");
    let mx = -100, my = -100, cx = -100, cy = -100;
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
      const t = e.target.closest ? e.target.closest("[data-cursor], a, button, label, input, textarea, select") : null;
      let state = "";
      if (t && t.dataset.cursor) { state = "is-view"; curLabel.textContent = typeof window.t === "function" ? window.t("cursor." + t.dataset.cursor) : t.dataset.cursor; }
      else if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) state = "is-text";
      else if (t) state = "is-link";
      cur.classList.toggle("is-view", state === "is-view");
      cur.classList.toggle("is-link", state === "is-link");
      cur.classList.toggle("is-text", state === "is-text");
      root.classList.remove("cursor-out");
    }, { passive: true });
    addEventListener("pointerdown", () => cur.classList.add("is-down"));
    addEventListener("pointerup", () => cur.classList.remove("is-down"));
    document.addEventListener("mouseleave", () => root.classList.add("cursor-out"));
    UI.onFrame((dt) => {
      cx = lerp(cx, mx, ease(0.2, dt)); cy = lerp(cy, my, ease(0.2, dt));
      cur.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
    });
    // The lightbox sits in the browser's top layer, so the cursor moves in with it
    UI.cursorInto = (parent) => { parent.append(cur, dot); };
  } else {
    UI.cursorInto = () => {};
  }

  // ---------- magnetic buttons and 3D tilt (mouse only) ----------
  if (fine && !reduce) {
    let mag = null, tilt = null;
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || !e.target.closest) return;
      const m = e.target.closest("[data-magnetic]");
      if (mag && mag !== m) mag.style.translate = "";
      mag = m;
      if (m) {
        const r = m.getBoundingClientRect();
        const k = m.offsetWidth > 140 ? 0.18 : 0.32;
        m.style.translate = `${((e.clientX - r.left - r.width / 2) * k).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * k).toFixed(1)}px`;
      }
      const tl = e.target.closest("[data-tilt]");
      if (tilt && tilt !== tl) { tilt.classList.remove("tilting"); tilt.style.removeProperty("--rx"); tilt.style.removeProperty("--ry"); }
      tilt = tl;
      if (tl) {
        const r = tl.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        tl.classList.add("tilting");
        tl.style.setProperty("--rx", `${((0.5 - py) * 7).toFixed(2)}deg`);
        tl.style.setProperty("--ry", `${((px - 0.5) * 9).toFixed(2)}deg`);
        tl.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
        tl.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      }
    }, { passive: true });
  }

  // ---------- species marquee: drifts, and speeds up / reverses with scrolling ----------
  const track = $("#marquee");
  if (track && !reduce) {
    let x = 0, dir = 1, visible = true;
    if (io) new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(track);
    UI.onFrame((dt) => {
      if (!visible) return;
      const half = track.scrollWidth / 2;
      if (!half) return;
      const v = UI.velocity;
      if (Math.abs(v) > 1) dir = v > 0 ? 1 : -1;
      x -= (38 + Math.min(Math.abs(v) * 30, 900)) * dt * dir;
      if (x <= -half) x += half;
      if (x > 0) x -= half;
      track.style.transform = `translate3d(${x.toFixed(1)}px,0,0) skewX(${clamp(-v * 0.35, -8, 8).toFixed(2)}deg)`;
    });
  }

  // ---------- parallax images (data-parallax="0.12") ----------
  if (!reduce) {
    const items = [...document.querySelectorAll("[data-parallax]")];
    if (items.length) UI.onFrame(() => {
      for (const el of items) {
        const r = el.parentNode.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        const k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
        el.style.transform = `translate3d(0,${(k * -100 * el.dataset.parallax).toFixed(2)}%,0)`;
      }
    });
  }

  // ---------- hero collage drifts with the mouse ----------
  const layers = document.getElementsByClassName("layer");
  if (fine && !reduce && hero) {
    let tx = 0, ty = 0, px = 0, py = 0;
    addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
    UI.onFrame((dt) => {
      if (scrollY > innerHeight) return;
      px = lerp(px, tx, ease(0.06, dt)); py = lerp(py, ty, ease(0.06, dt));
      for (const l of layers) {
        const d = +l.dataset.depth || 1;
        l.style.translate = `${(px * d * -28).toFixed(2)}px ${(py * d * -22).toFixed(2)}px`;
      }
    });
  }

  // ---------- numbers count up when they come into view ----------
  UI.countUp = function (scope) {
    scope.querySelectorAll("[data-count-to]").forEach((el) => {
      const to = +el.dataset.countTo;
      if (reduce || el.dataset.counted) { el.textContent = to; return; }
      el.textContent = "0";
      const run = () => {
        el.dataset.counted = "1";
        const start = performance.now(), dur = 1400 + to * 15;
        const step = (now) => {
          const t = clamp((now - start) / dur, 0, 1);
          el.textContent = Math.round(to * (1 - Math.pow(1 - t, 4)));
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      UI.introDone.then(() => {
        if (!io) return run();
        const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); run(); } });
        o.observe(el);
      });
    });
  };
  document.querySelectorAll(".big-num").forEach(UI.countUp);

  // ---------- fireflies ----------
  document.querySelectorAll("canvas[data-fireflies]").forEach((cv) => {
    if (reduce) return cv.remove();
    const ctx = cv.getContext("2d");
    let w = 0, h = 0, flies = [], visible = false;
    const dpr = Math.min(2, devicePixelRatio || 1);
    function size() {
      w = cv.offsetWidth; h = cv.offsetHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(clamp((w * h) / 16000, 14, 46));
      flies = [...Array(n)].map(() => ({
        x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 1.8,
        a: Math.random() * Math.PI * 2, s: 8 + Math.random() * 16, ph: Math.random() * Math.PI * 2, f: 0.6 + Math.random() * 1.4,
      }));
    }
    size();
    addEventListener("resize", size);
    if (io) new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(cv);
    UI.onFrame((dt, now) => {
      if (!visible) return;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const f of flies) {
        f.a += (Math.random() - 0.5) * 1.6 * dt;
        f.x += Math.cos(f.a) * f.s * dt; f.y += Math.sin(f.a) * f.s * dt - 3 * dt;
        if (f.x < -10) f.x = w + 10; if (f.x > w + 10) f.x = -10;
        if (f.y < -10) f.y = h + 10; if (f.y > h + 10) f.y = -10;
        const glow = 0.15 + 0.85 * Math.pow(Math.max(0, Math.sin(now / 1000 * f.f + f.ph)), 3);
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 7);
        g.addColorStop(0, `rgba(235, 255, 160, ${0.9 * glow})`);
        g.addColorStop(0.25, `rgba(200, 240, 110, ${0.35 * glow})`);
        g.addColorStop(1, "rgba(200, 240, 110, 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 7, 0, Math.PI * 2); ctx.fill();
      }
    });
  });

  // ---------- highlight the nav link for the section on screen ----------
  const links = [...document.querySelectorAll('#nav a[href^="#"]')];
  const sections = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  if (io && sections.length) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach((s) => spy.observe(s));
  }
})();
