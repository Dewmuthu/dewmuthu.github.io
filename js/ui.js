/*
  ui.js - behaviour shared by every page:
    - the header turns solid once you scroll
    - the mobile menu button opens a full-screen menu
    - elements with class "reveal" fade up as they scroll into view
    - the nav link for the section on screen is highlighted
  Other scripts call observeReveal(el) for things they add later.
*/
(function () {
  const header = document.getElementById("site-header");
  const menuBtn = document.getElementById("menu-btn");
  const root = document.documentElement;

  // ---------- header ----------
  const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 30);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ---------- mobile menu ----------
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
          if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 })
    : null;

  window.observeReveal = function (el) {
    if (io) io.observe(el); else el.classList.add("in");
  };
  document.querySelectorAll(".reveal").forEach((el, i) => {
    // Stagger the hero items one after another
    if (el.closest(".hero")) el.style.setProperty("--d", `${0.08 * i}s`);
    observeReveal(el);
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
