/*
  notes.js - renders data/notes.json (written in Pages CMS), newest first.
  Each note: title, date, photo, place, body, plus optional Sinhala
  title_si and body_si. Blank lines in the body start a new paragraph.
*/
(function () {
  const box = document.getElementById("notes");
  let notes = [];

  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const rel = (p) => (p || "").replace(/^\/+/, "");
  const fileName = (p) => rel(p).split("/").pop();
  const upload = (p) => rel(p).split("/").map(encodeURIComponent).join("/");

  function formatDate(d) {
    if (!d) return "";
    const date = new Date(d);
    if (isNaN(date)) return esc(d);
    return date.toLocaleDateString(LANG === "si" ? "si-LK" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
  }

  function render() {
    if (!notes.length) {
      box.innerHTML = `<p class="notes-empty">${esc(t("notes.empty"))}</p>`;
      return;
    }
    box.innerHTML = notes.map((n) => {
      const meta = [formatDate(n.date), esc(n.place)].filter(Boolean).join(" · ");
      const img = n.photo
        ? `<img loading="lazy" alt="" src="assets/photos/full/${encodeURIComponent(fileName(n.photo))}" onerror="this.onerror=null;this.src='${upload(n.photo)}'">`
        : "";
      const body = String(pick(n, "body")).split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("");
      return `<article class="note">${img}<p class="meta">${meta}</p><h2>${esc(pick(n, "title"))}</h2>${body}</article>`;
    }).join("");
  }

  fetch("data/notes.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((list) => {
      notes = (list || []).filter((n) => n && n.title).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
      render();
      document.addEventListener("langchange", render);
    })
    .catch(() => { box.textContent = "Couldn't load the notes."; });
})();
