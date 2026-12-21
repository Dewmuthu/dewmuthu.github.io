/*
  ui.js - the motion and feel shared by every page.

    - one animation loop (UI.onFrame) that everything else hooks into
    - smooth, eased scrolling for mouse wheels and trackpads
    - headings that slide up word by word (data-split)
    - header that hides while scrolling down, reading-progress line
    - the certificate tilts under the mouse (data-tilt)
    - mobile menu and active nav link

  Fades and slow drifts tied to the scroll position are pure CSS
  (animation-timeline in style.css). Everything that moves is skipped for
  visitors whose device asks for reduced motion.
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

  const UI = (window.UI = { reduce, fine, clamp, lerp, ease, onFrame: (fn) => subs.push(fn) });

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

  // ---------- header and progress line ----------
  const header = $("#site-header");
  const progress = $("#progress");
  let lastY = scrollY, lastP = -1, dirAcc = 0;
  UI.onFrame(() => {
    const y = scrollY;
    const dy = y - lastY;
    lastY = y;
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
  });

  // ---------- mobile menu ----------
  const menuBtn = $("#menu-btn");
  function setMenu(open) {
    root.classList.toggle("menu-open", open);
    if (menuBtn) menuBtn.setAttribute("aria-expanded", String(open));
  }
  if (menuBtn) menuBtn.onclick = () => setMenu(!root.classList.contains("menu-open"));
  document.querySelectorAll("#nav a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

  // ---------- things that wait until they are on screen (adds .in) ----------
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("in");
          io.unobserve(e.target);
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 })
    : null;
  UI.observeReveal = (el) => (io ? io.observe(el) : el.classList.add("in"));
  document.querySelectorAll("[data-split]").forEach(UI.observeReveal);

  // ---------- headings that slide up word by word ----------
  function split(el) {
    const text = el.textContent.trim();
    if (!text) return;
    const words = text.split(/\s+/).map((w, i) => `<span class="wd"><span class="ch" style="--i:${i}">${esc(w)}</span></span>`);
    el.innerHTML = `<span class="sr">${esc(text)}</span><span aria-hidden="true">${words.join(" ")}</span>`;
    el.classList.add("split");
  }
  const splitAll = () => document.querySelectorAll("[data-split]").forEach(split);
  document.addEventListener("langchange", splitAll);
  splitAll();

  // ---------- opening ----------
  // The screen stays dark until the lake scene is ready (js/main.js calls
  // UI.start), but never for more than three seconds.
  UI.introDone = new Promise((r) => document.addEventListener("introdone", r, { once: true }));
  UI.start = () => {
    if (root.classList.contains("loaded")) return;
    root.classList.remove("loading");
    root.classList.add("loaded");
    document.dispatchEvent(new Event("introdone"));
  };
  if ($("#lake")) setTimeout(UI.start, 3000);
  else UI.start();

  // ---------- 3D tilt (mouse only) ----------
  if (fine && !reduce) {
    document.querySelectorAll("[data-tilt]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--rx", `${((0.5 - py) * 8).toFixed(2)}deg`);
        el.style.setProperty("--ry", `${((px - 0.5) * 10).toFixed(2)}deg`);
        el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
        el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      }, { passive: true });
      el.addEventListener("pointerleave", () => { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); });
    });
  }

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
