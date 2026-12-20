/*
  main.js - builds the gallery from PHOTOS, handles the filters
  and the full-screen lightbox (click, arrow keys, swipe, Esc).
*/
(function () {
  const grid = document.getElementById("grid");
  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbCap = document.getElementById("lb-cap");
  let visible = PHOTOS.slice();
  let current = 0;

  function caption(p) {
    const sci = p.sci ? ` <i>${p.sci}</i>` : "";
    const place = p.place ? ` · ${p.place}` : "";
    return `<strong>${p.species}</strong>${sci}${place}`;
  }

  function render() {
    grid.innerHTML = "";
    visible.forEach((p, i) => {
      const fig = document.createElement("figure");
      fig.className = "tile";
      fig.tabIndex = 0;
      fig.innerHTML =
        `<img loading="lazy" src="assets/photos/thumb/${p.file}" alt="${p.species}">` +
        `<figcaption>${caption(p)}</figcaption>`;
      // Until the real photo is added, show a labelled placeholder
      fig.querySelector("img").onerror = () => fig.classList.add("missing");
      fig.onclick = () => open(i);
      fig.onkeydown = (e) => { if (e.key === "Enter") open(i); };
      grid.appendChild(fig);
    });
  }

  function show(i) {
    current = (i + visible.length) % visible.length;
    const p = visible[current];
    lbImg.src = `assets/photos/full/${p.file}`;
    lbImg.alt = p.species;
    lbCap.innerHTML = caption(p);
  }

  function open(i) { show(i); lb.showModal(); }

  document.querySelectorAll(".filter").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".filter").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const f = btn.dataset.filter;
      visible = f === "all" ? PHOTOS.slice() : PHOTOS.filter((p) => p.category === f);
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

  render();
})();
