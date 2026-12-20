/*
  main.js - builds the gallery from data/photos.json, handles the filters
  and the full-screen lightbox (click, arrow keys, swipe, Esc).

  Photos are added through Pages CMS (see README). Each upload lives in
  assets/photos/uploads/. When the site is deployed, a GitHub Action makes
  web-sized copies in assets/photos/thumb/ and assets/photos/full/.
  Locally those copies don't exist, so the page falls back to the upload.
*/
(function () {
  const grid = document.getElementById("grid");
  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbCap = document.getElementById("lb-cap");
  let photos = [];
  let visible = [];
  let current = 0;

  // Pages CMS stores paths like "/assets/photos/uploads/x.jpg". Make them
  // relative so the site also works at a sub-path (user.github.io/repo/).
  const rel = (p) => (p || "").replace(/^\/+/, "");
  const fileName = (p) => rel(p).split("/").pop();
  const sized = (p, size) => `assets/photos/${size}/${encodeURIComponent(fileName(p))}`;
  const upload = (p) => rel(p).split("/").map(encodeURIComponent).join("/");

  // Try the resized copy first, then the original upload, then give up.
  function loadWithFallback(img, p, size, onFail) {
    img.src = sized(p, size);
    img.onerror = () => {
      img.onerror = onFail || null;
      img.src = upload(p);
    };
  }

  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function caption(p) {
    const sci = p.scientific_name ? ` <i>${esc(p.scientific_name)}</i>` : "";
    const place = p.place ? ` · ${esc(p.place)}` : "";
    return `<strong>${esc(p.species)}</strong>${sci}${place}`;
  }

  function render() {
    grid.innerHTML = "";
    visible.forEach((p, i) => {
      const fig = document.createElement("figure");
      fig.className = "tile";
      fig.tabIndex = 0;
      fig.innerHTML = `<img loading="lazy" alt="${esc(p.species)}"><figcaption>${caption(p)}</figcaption>`;
      // Until the real photo is uploaded, show a labelled placeholder
      loadWithFallback(fig.querySelector("img"), p.image, "thumb", () => fig.classList.add("missing"));
      fig.onclick = () => open(i);
      fig.onkeydown = (e) => { if (e.key === "Enter") open(i); };
      grid.appendChild(fig);
    });
  }

  function show(i) {
    current = (i + visible.length) % visible.length;
    const p = visible[current];
    loadWithFallback(lbImg, p.image, "full");
    lbImg.alt = p.species || "";
    lbCap.innerHTML = caption(p);
  }

  function open(i) { show(i); lb.showModal(); }

  // The first photo in the list is the big one at the top of the page
  function setHero() {
    if (!photos.length) return;
    const img = document.querySelector(".hero-img");
    img.alt = photos[0].species || "";
    loadWithFallback(img, photos[0].image, "full", () => img.remove());
  }

  document.querySelectorAll(".filter").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".filter").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const f = btn.dataset.filter;
      visible = f === "all" ? photos.slice() : photos.filter((p) => p.category === f);
      render();
    };
  });

  lb.querySelector(".lb-close").onclick = () => lb.close();
  lb.querySelector(".lb-prev").onclick = () => show(current - 1);
  lb.querySelector(".lb-next").onclick = () => show(current + 1);
  lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });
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

  fetch("data/photos.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((list) => {
      photos = list.filter((p) => p && p.image);
      visible = photos.slice();
      setHero();
      render();
    })
    .catch(() => { grid.textContent = "Couldn't load the photo list."; });
})();
