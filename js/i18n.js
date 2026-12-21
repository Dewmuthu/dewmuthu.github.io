/*
  i18n.js - English / Sinhala text for the fixed parts of the site.
  Text he writes himself (about, field notes) lives in the data/ files
  and is edited in Pages CMS.

  In the HTML: data-i18n="key" sets the element's text,
               data-i18n-html="key" sets its HTML (for <br> etc.).
  In JS:       t("key").
  Changing language fires a "langchange" event so pages can re-render.

  The Sinhala text was machine-written: have Dewmuthu check it.
*/
const I18N = {
  en: {
    name: "Dewmuthu Wickramarathne",
    "nav.gallery": "Gallery",
    "nav.notes": "Field notes",
    "nav.awards": "Awards",
    "nav.about": "About",
    "nav.contact": "Contact",
    "lang.switch": "සිංහල",
    "hero.eyebrow": "Wildlife photography · Sri Lanka",
    "hero.title": "Patience, light,<br>and a lot of early mornings.",
    "hero.lede": "Birds and wildlife of Wilpattu, Yala and the wetlands of Sri Lanka, photographed by a 17-year-old.",
    "hero.cta": "View the gallery",
    "stats.species": "species",
    "stats.parks": "parks",
    "stats.awards": "awards",
    "filter.all": "All",
    "filter.birds": "Birds",
    "filter.mammals": "Mammals",
    "awards.year": "2026",
    "awards.title": "Two Special Merit Awards",
    "awards.text": "“SOBA SEYA” Environmental Photography Competition 2026, organised by the Ministry of Environment, Sri Lanka.",
    "awards.photos": "Award-winning photographs",
    "about.title": "About",
    "gear.title": "What I shoot with",
    "contact.title": "Prints, features and collaborations",
    "contact.text": "For prints, licensing or features, send a message.",
    "contact.name": "Name",
    "contact.email": "Your email",
    "contact.message": "Message",
    "contact.send": "Send message",
    "contact.sending": "Sending…",
    "contact.sent": "Thank you! Your message has been sent.",
    "contact.error": "Sorry, the message couldn't be sent. Please try Instagram instead.",
    "contact.or": "or message on Instagram",
    "footer.rights": "All photographs © Dewmuthu Wickramarathne. Please don't use them without permission.",
    "footer.credit": "Website by",
    "notes.title": "Field notes",
    "notes.intro": "The stories behind the photographs.",
    "notes.empty": "No field notes yet. Check back soon.",
    "notes.back": "← Back to the gallery",
    "notfound.title": "This one flew away.",
    "notfound.text": "The page you were looking for isn't here.",
    "notfound.back": "Back to the gallery",
    "lb.close": "Close",
    menu: "Menu",
    "hero.badge": "SOBA SEYA 2026 · Two Special Merit Awards",
    "hero.first": "Dewmuthu",
    "hero.last": "Wickramarathne",
    "hero.cta2": "Get in touch",
    "gallery.kicker": "Portfolio",
    "gallery.title": "The full gallery",
    "reel.kicker": "Featured",
    "reel.title": "Moments worth the wait",
    "reel.all": "See every photo",
    "cursor.view": "View",
    "time.place": "Sri Lanka",
    "time.night": "night",
    "time.dawn": "before sunrise",
    "time.golden": "golden hour",
    "time.day": "daylight",
    "badge.ring": "SPECIAL MERIT · SOBA SEYA 2026 ·",
    top: "Back to top",
    "about.heading": "Seventeen, and out before sunrise.",
    "about.places": "Where I photograph",
    "place.wilpattu": "Wilpattu",
    "place.yala": "Yala",
    "place.wetlands": "Wetlands",
    "notes.teaser": "From the field",
    "notes.all": "All field notes →",
    "notes.read": "Read the story →",
  },
  si: {
    name: "දෙව්මුතු වික්‍රමාරත්න",
    "nav.gallery": "ගැලරිය",
    "nav.notes": "ක්ෂේත්‍ර සටහන්",
    "nav.awards": "සම්මාන",
    "nav.about": "මා ගැන",
    "nav.contact": "සම්බන්ධ වන්න",
    "lang.switch": "English",
    "hero.eyebrow": "වනජීවී ඡායාරූපකරණය · ශ්‍රී ලංකාව",
    "hero.title": "ඉවසීම, ආලෝකය,<br>සහ අලුයම් රැසක්.",
    "hero.lede": "විල්පත්තුව, යාල සහ ශ්‍රී ලංකාවේ තෙත්බිම්වල පක්ෂීන් සහ වනජීවීන්, 17 හැවිරිදි ඡායාරූප ශිල්පියෙකුගේ කැමරාවෙන්.",
    "hero.cta": "ගැලරිය බලන්න",
    "stats.species": "සත්ත්ව විශේෂ",
    "stats.parks": "වනෝද්‍යාන",
    "stats.awards": "සම්මාන",
    "filter.all": "සියල්ල",
    "filter.birds": "පක්ෂීන්",
    "filter.mammals": "ක්ෂීරපායීන්",
    "awards.year": "2026",
    "awards.title": "විශේෂ කුසලතා සම්මාන දෙකක්",
    "awards.text": "“සොබා සෙය” පාරිසරික ඡායාරූප තරඟය 2026, පරිසර අමාත්‍යාංශය විසින් සංවිධානය කරන ලදී.",
    "awards.photos": "සම්මානලාභී ඡායාරූප",
    "about.title": "මා ගැන",
    "gear.title": "මා භාවිත කරන උපකරණ",
    "contact.title": "මුද්‍රණ, විශේෂාංග සහ සහයෝගීතා",
    "contact.text": "මුද්‍රිත පිටපත්, භාවිත අවසර හෝ විශේෂාංග සඳහා පණිවිඩයක් එවන්න.",
    "contact.name": "නම",
    "contact.email": "ඔබගේ ඊමේල් ලිපිනය",
    "contact.message": "පණිවිඩය",
    "contact.send": "පණිවිඩය යවන්න",
    "contact.sending": "යවමින්…",
    "contact.sent": "ස්තූතියි! ඔබගේ පණිවිඩය යවා ඇත.",
    "contact.error": "කණගාටුයි, පණිවිඩය යැවීමට නොහැකි විය. කරුණාකර Instagram හරහා උත්සාහ කරන්න.",
    "contact.or": "නැතහොත් Instagram හරහා පණිවිඩයක් එවන්න",
    "footer.rights": "සියලුම ඡායාරූප © දෙව්මුතු වික්‍රමාරත්න. අවසරයකින් තොරව භාවිත නොකරන්න.",
    "footer.credit": "වෙබ් අඩවිය නිර්මාණය:",
    "notes.title": "ක්ෂේත්‍ර සටහන්",
    "notes.intro": "ඡායාරූප පිටුපස ඇති කතා.",
    "notes.empty": "තවම සටහන් නැත. ඉක්මනින් නැවත බලන්න.",
    "notes.back": "← ගැලරියට ආපසු",
    "notfound.title": "මේ කුරුල්ලා පියාඹා ගොසින්.",
    "notfound.text": "ඔබ සොයන පිටුව මෙහි නැත.",
    "notfound.back": "ගැලරියට ආපසු",
    "lb.close": "වසන්න",
    menu: "මෙනුව",
    "hero.badge": "සොබා සෙය 2026 · විශේෂ කුසලතා සම්මාන දෙකක්",
    "hero.first": "දෙව්මුතු",
    "hero.last": "වික්‍රමාරත්න",
    "hero.cta2": "සම්බන්ධ වන්න",
    "gallery.kicker": "කෘති එකතුව",
    "gallery.title": "සම්පූර්ණ ගැලරිය",
    "reel.kicker": "විශේෂ තේරීම්",
    "reel.title": "බලා සිටීමට වටිනා මොහොතවල්",
    "reel.all": "සියලු ඡායාරූප බලන්න",
    "cursor.view": "බලන්න",
    "time.place": "ශ්‍රී ලංකාව",
    "time.night": "රාත්‍රිය",
    "time.dawn": "හිරු උදාවට පෙර",
    "time.golden": "රන්වන් හෝරාව",
    "time.day": "දහවල",
    "badge.ring": "විශේෂ කුසලතා සම්මාන · සොබා සෙය 2026 ·",
    top: "ඉහළට",
    "about.heading": "වයස දාහතයි, හිරු උදාවට පෙර වනයේ.",
    "about.places": "මා ඡායාරූප ගන්නා ස්ථාන",
    "place.wilpattu": "විල්පත්තුව",
    "place.yala": "යාල",
    "place.wetlands": "තෙත්බිම්",
    "notes.teaser": "වනයෙන් ලියූ සටහන්",
    "notes.all": "සියලු සටහන් →",
    "notes.read": "කතාව කියවන්න →",
  },
};

let LANG = (function () {
  const saved = localStorage.getItem("lang");
  if (saved === "en" || saved === "si") return saved;
  return (navigator.language || "").toLowerCase().startsWith("si") ? "si" : "en";
})();

function t(key) {
  return (I18N[LANG] && I18N[LANG][key]) || I18N.en[key] || key;
}

// Pick the right language from a pair of fields, e.g. pick(note, "title")
// returns note.title_si in Sinhala mode if it's filled in, else note.title.
function pick(obj, field) {
  if (!obj) return "";
  return (LANG === "si" && obj[field + "_si"]) || obj[field] || "";
}

function applyLang() {
  document.documentElement.lang = LANG;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll("[data-i18n-label]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nLabel)); });
  document.dispatchEvent(new Event("langchange"));
}

document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("lang-toggle");
  if (btn) btn.onclick = () => {
    const swap = () => {
      LANG = LANG === "en" ? "si" : "en";
      localStorage.setItem("lang", LANG);
      applyLang();
    };
    // Cross-fade between languages where the browser supports it
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(swap);
    else swap();
  };
  applyLang();
});
