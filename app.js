"use strict";
const VERSION = "0.1.0";
const SPEICHER = "einkaufslisten";

/* ---------- Daten ----------
   posten: was auf den Listen steht.  eigene: selbst angelegte Produkte.
   Jeder Eintrag hat eine feste Kennung und die Zeit der letzten Änderung. Gelöschtes wird
   nur markiert. So kann ein späterer Abgleich zweier Geräte erkennen, was neuer ist. */
let daten = laden();

function laden() {
  try {
    const d = JSON.parse(localStorage.getItem(SPEICHER));
    if (d && d.format === 1 && d.posten && d.eigene) return d;
    if (d) localStorage.setItem(SPEICHER + "-unlesbar", JSON.stringify(d));
  } catch (e) { /* noch nichts gespeichert oder nicht lesbar */ }
  return { format: 1, posten: {}, eigene: {} };
}
function sichern() {
  try { localStorage.setItem(SPEICHER, JSON.stringify(daten)); }
  catch (e) { melden("Speichern hat nicht geklappt. Ist der Gerätespeicher voll?"); }
}
function aendern(art, id, neu) {
  daten[art][id] = { ...daten[art][id], ...neu, id, geaendert: Date.now() };
  sichern();
}

const ladenMit = id => LAEDEN.find(l => l.id === id);
const lebt = e => e && !e.geloescht;
const eigeneVon = l => Object.values(daten.eigene).filter(e => lebt(e) && e.laden === l);
const postenVon = l => Object.values(daten.posten).filter(p => lebt(p) && p.laden === l)
  .sort((a, b) => a.erledigt - b.erledigt || a.angelegt - b.angelegt);
const offen = l => postenVon(l).filter(p => !p.erledigt).length;
const aufListe = (l, produkt) => { const p = daten.posten[l + ":" + produkt]; return lebt(p) && !p.erledigt ? p : null; };

function kategorienVon(l) {
  const eigene = eigeneVon(l.id);
  const kats = l.kategorien.map(k => ({
    name: k.name,
    produkte: k.produkte.map(([id, name, bild, marke]) => ({ id, name, bild, marke }))
      .concat(eigene.filter(e => e.kategorie === k.name).map(e => ({ id: e.id, name: e.name, bild: "🛍️", marke: "Eigenes Produkt" })))
  }));
  const rest = eigene.filter(e => !l.kategorien.some(k => k.name === e.kategorie));
  if (rest.length) kats.push({ name: "Eigene", produkte: rest.map(e => ({ id: e.id, name: e.name, bild: "🛍️", marke: "Eigenes Produkt" })) });
  return kats;
}
function mengeSetzen(l, produkt, menge) {
  const id = l + ":" + produkt.id, alt = aufListe(l, produkt.id);
  if (menge < 1) return aendern("posten", id, { geloescht: true });
  if (alt) return aendern("posten", id, { menge });
  aendern("posten", id, { laden: l, produkt: produkt.id, name: produkt.name, menge, notiz: "", erledigt: false, geloescht: false, angelegt: Date.now() });
}

/* ---------- Bausteine ---------- */
const $ = s => document.querySelector(s);
function el(tag, eig = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(eig)) {
    if (k === "klick") e.addEventListener("click", v);
    else if (k === "klasse") e.className = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kinder.filter(k => k != null && k !== false));
  return e;
}
function zeichen(pfad) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", 22); s.setAttribute("height", 22); s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  for (const [k, v] of Object.entries({ d: pfad, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" })) p.setAttribute(k, v);
  s.append(p); return s;
}
const PFEIL = "M9 5l7 7-7 7", STIFT = "M4 20h4L19 9l-4-4L4 16v4z";

let meldungUhr;
function melden(text, knopf, tun) {
  const m = $("#meldung");
  m.replaceChildren(el("span", {}, text), knopf ? el("button", { klick: () => { m.hidden = true; tun(); } }, knopf) : "");
  m.hidden = false;
  clearTimeout(meldungUhr);
  meldungUhr = setTimeout(() => { m.hidden = true; }, knopf ? 7000 : 4000);
}

/* ---------- Startseite: eine Karte je Laden ---------- */
function zeigeStart() {
  // Läden mit offenen Sachen zuerst, sonst in der festen Reihenfolge
  const reihe = [...LAEDEN].sort((a, b) => (postenVon(b.id).length > 0) - (postenVon(a.id).length > 0));
  $("#inhalt").replaceChildren(el("div", { klasse: "listen" }, ...reihe.map(listenKarte)));
}
function listenKarte(l) {
  const ps = postenVon(l.id), n = offen(l.id), fertig = ps.length - n;
  return el("section", { klasse: "liste", "data-laden": l.id, id: "liste-" + l.id },
    el("button", { klasse: "liste-kopf", "aria-label": l.name + " öffnen", klick: () => { location.hash = "#/" + l.id; } },
      el("h2", {}, l.name), el("span", {}, n ? n + " offen" : ps.length ? "Alles erledigt" : ""), zeichen(PFEIL)),
    ps.length ? el("ul", {}, ...ps.map(postenZeile)) : el("p", { klasse: "liste-leer" }, "Noch nichts auf der Liste."),
    fertig ? el("button", { klasse: "liste-fuss", klick: () => erledigteWeg(l.id) }, "Erledigte entfernen (" + fertig + ")") : null);
}
function postenZeile(p) {
  const haken = el("input", { type: "checkbox", checked: p.erledigt, "data-posten": p.id });
  haken.addEventListener("change", () => {
    aendern("posten", p.id, { erledigt: haken.checked });
    zeigen();
    document.querySelector(`[data-posten="${CSS.escape(p.id)}"]`)?.focus({ preventScroll: true });
  });
  return el("li", { klasse: "posten" + (p.erledigt ? " erledigt" : "") },
    el("label", {}, haken, el("span", { klasse: "posten-text" },
      el("span", { klasse: "posten-name" }, (p.menge > 1 ? p.menge + " × " : "") + p.name), p.notiz ? el("small", {}, p.notiz) : null)),
    el("button", { klasse: "posten-mehr", "aria-label": p.name + " bearbeiten", klick: () => postenBlatt(p) }, zeichen(STIFT)));
}
function erledigteWeg(l) {
  const ids = postenVon(l).filter(p => p.erledigt).map(p => p.id);
  ids.forEach(id => aendern("posten", id, { geloescht: true }));
  zeigen();
  melden(ids.length === 1 ? "1 Produkt entfernt" : ids.length + " Produkte entfernt", "Rückgängig",
    () => { ids.forEach(id => aendern("posten", id, { geloescht: false })); zeigen(); });
}

/* ---------- Ladenseite ---------- */
let filter = "Alle", suche = "";
function zeigeLaden(l) {
  const feld = el("input", { klasse: "suche", type: "search", placeholder: "Produkt suchen", "aria-label": "Produkt suchen", autocomplete: "off", enterkeyhint: "search" });
  feld.value = suche;
  feld.addEventListener("input", () => { suche = feld.value; zeigeProdukte(l); });
  $("#inhalt").replaceChildren(
    el("p", { klasse: "gruss" }, l.gruss), feld,
    el("div", { klasse: "reiter", id: "reiter", role: "group", "aria-label": "Kategorien" }),
    el("div", { id: "produkte" }),
    el("button", { klasse: "eigenes", klick: () => eigenesBlatt(l) }, "Eigenes Produkt hinzufügen"),
    el("button", { klasse: "zur-liste", id: "zur-liste", klick: () => { zielListe = l.id; location.hash = "#/"; } }));
  const kats = ["Alle", ...kategorienVon(l).map(k => k.name)];
  if (!kats.includes(filter)) filter = "Alle";
  $("#reiter").replaceChildren(...kats.map(k => el("button", { "aria-pressed": String(k === filter), klick: e => {
    filter = k;
    for (const b of $("#reiter").children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
    zeigeProdukte(l);
  } }, k)));
  zeigeProdukte(l);
}
function zeigeProdukte(l) {
  const wort = suche.trim().toLowerCase();
  // Beim Suchen immer in allen Kategorien suchen
  const kats = kategorienVon(l).filter(k => wort || filter === "Alle" || k.name === filter)
    .map(k => ({ ...k, produkte: k.produkte.filter(p => !wort || (p.name + " " + (p.marke || "")).toLowerCase().includes(wort)) }))
    .filter(k => k.produkte.length);
  $("#produkte").replaceChildren(...(kats.length
    ? kats.map(k => el("section", { klasse: "kategorie" }, el("h2", {}, k.name), el("div", { klasse: "kacheln" }, ...k.produkte.map(p => kachel(l, p)))))
    : [el("p", { klasse: "nichts" }, "Nichts gefunden. Du kannst es unten als eigenes Produkt anlegen.")]));
  listenKnopf(l);
}
function kachel(l, p) {
  const auf = aufListe(l.id, p.id), eigen = lebt(daten.eigene[p.id]);
  const neu = (menge, fokus) => {
    mengeSetzen(l.id, p, menge);
    const k = kachel(l, p); alt.replaceWith(k); listenKnopf(l);
    (k.querySelector(fokus) || k.querySelector(".kachel-haupt")).focus({ preventScroll: true });
  };
  const alt = el("article", { klasse: "kachel" + (auf ? " drauf" : ""), "data-produkt": p.id },
    el("button", { klasse: "kachel-haupt", "aria-label": p.name + (auf ? ", " + auf.menge + " auf der Liste, noch eins dazu" : " auf die Liste"), klick: () => neu(auf ? auf.menge + 1 : 1, ".kachel-haupt") },
      el("span", { klasse: "kachel-bild", "aria-hidden": "true" }, p.bild), el("span", { klasse: "kachel-name" }, p.name),
      p.marke ? el("span", { klasse: "kachel-marke" }, p.marke) : null),
    auf ? el("div", { klasse: "kachel-fuss menge" },
        el("button", { klasse: "minus", "aria-label": p.name + ": eins weniger", klick: () => neu(auf.menge - 1, ".minus") }, "−"),
        el("b", {}, String(auf.menge)),
        el("button", { klasse: "plus", "aria-label": p.name + ": eins mehr", klick: () => neu(auf.menge + 1, ".plus") }, "+"))
      : el("button", { klasse: "kachel-fuss neu", tabindex: "-1", "aria-hidden": "true", klick: () => neu(1, ".plus") }, "Auf die Liste"));
  if (eigen && !auf) alt.append(el("button", { klasse: "liste-fuss", klick: () => {
    aendern("eigene", p.id, { geloescht: true }); zeigen();
    melden(p.name + " gelöscht", "Rückgängig", () => { aendern("eigene", p.id, { geloescht: false }); zeigen(); });
  } }, "Produkt löschen"));
  return alt;
}
function listenKnopf(l) {
  const n = offen(l.id), k = $("#zur-liste");
  k.hidden = !n;
  k.textContent = "Liste ansehen (" + n + ")";
}

/* ---------- Eingabeblätter ---------- */
function blatt(titel, felder, knoepfe, fertig) {
  const f = $("#blatt-form");
  f.replaceChildren(el("h2", { id: "blatt-titel" }, titel), ...felder, el("div", { klasse: "blatt-knoepfe" }, ...knoepfe));
  f.onsubmit = e => { e.preventDefault(); if (fertig(new FormData(f)) !== false) $("#blatt").close(); };
  $("#blatt").showModal();
}
const feldMit = (text, eingabe) => el("label", { klasse: "feld" }, el("span", {}, text), eingabe);
const abbrechen = () => el("button", { type: "button", klick: () => $("#blatt").close() }, "Abbrechen");

function postenBlatt(p) {
  $("#blatt").dataset.laden = p.laden;
  blatt(p.name, [
    feldMit("Anzahl", el("input", { name: "menge", type: "number", inputmode: "numeric", min: 1, max: 99, required: true, value: p.menge })),
    feldMit("Notiz, zum Beispiel Größe, Farbe oder Marke", el("input", { name: "notiz", maxlength: 120, value: p.notiz, autocomplete: "off" }))
  ], [
    el("button", { klasse: "haupt" }, "Speichern"),
    el("button", { type: "button", klick: () => {
      aendern("posten", p.id, { geloescht: true }); $("#blatt").close(); zeigen();
      melden(p.name + " entfernt", "Rückgängig", () => { aendern("posten", p.id, { geloescht: false }); zeigen(); });
    } }, "Von der Liste nehmen"),
    abbrechen()
  ], d => { aendern("posten", p.id, { menge: Number(d.get("menge")), notiz: d.get("notiz").trim() }); zeigen(); });
}
function eigenesBlatt(l) {
  $("#blatt").dataset.laden = l.id;
  const wahl = el("select", { name: "kategorie" }, ...l.kategorien.map(k => el("option", {}, k.name)));
  if (l.kategorien.some(k => k.name === filter)) wahl.value = filter;
  blatt("Eigenes Produkt für " + l.name, [
    feldMit("Name", el("input", { name: "name", required: true, maxlength: 60, value: suche.trim(), autocomplete: "off" })),
    feldMit("Kategorie", wahl)
  ], [el("button", { klasse: "haupt" }, "Auf die Liste"), abbrechen()], d => {
    const name = d.get("name").trim();
    if (!name) return false;
    const id = "eigen-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    aendern("eigene", id, { laden: l.id, name, kategorie: d.get("kategorie"), geloescht: false });
    mengeSetzen(l.id, { id, name }, 1);
    suche = ""; zeigen(); melden(name + " steht auf der Liste.");
  });
}

/* ---------- Menü und Seitenwechsel ---------- */
function menueAuf() {
  const zeile = (id, name, n) => el("button", { "data-laden": id, klick: () => { $("#menue").close(); location.hash = id === "start" ? "#/" : "#/" + id; } },
    name, el("span", {}, n ? String(n) : ""));
  $("#menue-liste").replaceChildren(zeile("start", "Meine Listen", 0), ...LAEDEN.map(l => zeile(l.id, l.name, offen(l.id))));
  $("#menue").showModal();
}
$("#menue-auf").addEventListener("click", menueAuf);
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", e => { if (e.target === d) {
  const r = d.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
} });

let zielListe = null;
function zeigen() {
  const l = ladenMit(location.hash.slice(2));
  document.body.dataset.laden = l ? l.id : "start";
  $("#titel").textContent = l ? l.name : "Meine Einkaufslisten";
  document.title = l ? l.name + " – Einkaufslisten" : "Einkaufslisten";
  $("meta[name=theme-color]").content = getComputedStyle(document.body).getPropertyValue("--kopf").trim();
  l ? zeigeLaden(l) : zeigeStart();
}
addEventListener("hashchange", () => {
  for (const d of document.querySelectorAll("dialog[open]")) d.close();
  filter = "Alle"; suche = ""; $("#meldung").hidden = true;
  zeigen(); scrollTo(0, 0);
  if (zielListe) $("#liste-" + zielListe)?.scrollIntoView();
  zielListe = null;
});
addEventListener("storage", e => { if (e.key === SPEICHER) { daten = laden(); zeigen(); } });

zeigen();
navigator.storage?.persist?.();            // Gerät bitten, die Listen nicht von selbst zu löschen
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
