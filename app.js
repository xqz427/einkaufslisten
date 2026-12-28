"use strict";
const VERSION = "0.5.0";
const APPNAME = "Konto sagt NEIN! 🎀";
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
      .concat(eigene.filter(e => e.kategorie === k.name).map(e => ({ id: e.id, name: e.name, bild: "🛍️", marke: "Eigenes Produkt", link: e.link })))
  }));
  const rest = eigene.filter(e => !l.kategorien.some(k => k.name === e.kategorie));
  // Geteilte Produkte stehen ganz vorn: So wächst nach und nach der eigene Katalog.
  if (rest.length) kats.unshift({ name: "Geteilt", produkte: rest.map(e => ({ id: e.id, name: e.name, bild: "🛍️", marke: "Aus dem Shop geteilt", link: e.link })) });
  return kats;
}
function mengeSetzen(l, produkt, menge) {
  const id = l + ":" + produkt.id, alt = aufListe(l, produkt.id);
  if (menge < 1) return aendern("posten", id, { geloescht: true });
  if (alt) return aendern("posten", id, { menge });
  aendern("posten", id, { laden: l, produkt: produkt.id, name: produkt.name, menge, notiz: "", link: produkt.link || "", erledigt: false, geloescht: false, angelegt: Date.now() });
}

/* ---------- Bilder ----------
   Liegen in der Datenbank des Browsers (IndexedDB), also nur auf diesem Gerät.
   Schlüssel ist "Laden:Produkt", genau wie bei den Einträgen auf der Liste. */
const fotos = new Map();                    // Schlüssel → Adresse zum Anzeigen
const datenbank = new Promise((ok, fehler) => {
  const r = indexedDB.open("einkaufslisten", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("bilder");
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fehler(r.error);
});
datenbank.catch(() => {});                  // ohne Datenbank läuft die App weiter, nur ohne Bilder
async function bildDb(art, tun) {
  const t = (await datenbank).transaction("bilder", art), r = tun(t.objectStore("bilder"));
  return new Promise((ok, fehler) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => fehler(t.error); });
}
async function fotosLaden() {
  const schluessel = await bildDb("readonly", s => s.getAllKeys());
  for (const k of schluessel) {
    if (k === "eingang") continue;
    if (daten.eigene[k.slice(k.indexOf(":") + 1)]?.geloescht) { await bildDb("readwrite", s => s.delete(k)); continue; }
    fotos.set(k, URL.createObjectURL(await bildDb("readonly", s => s.get(k))));
  }
}
function fotoSetzen(k, blob) {              // blob null = Bild löschen
  if (blob) fotos.set(k, URL.createObjectURL(blob)); else fotos.delete(k);
  bildDb("readwrite", s => blob ? s.put(blob, k) : s.delete(k)).catch(() => melden("Das Bild ließ sich nicht speichern."));
}
// Ausschnitt in Anteilen von 0 bis 1. Verkleinern spart Platz: höchstens 900 Pixel lang.
async function verkleinern(datei, a = { x: 0, y: 0, b: 1, h: 1 }) {
  const b = await createImageBitmap(datei), breit = b.width * a.b, hoch = b.height * a.h, f = Math.min(1, 900 / Math.max(breit, hoch));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(breit * f)); c.height = Math.max(1, Math.round(hoch * f));
  const x = c.getContext("2d");
  x.fillStyle = "#FFF"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, b.width * a.x, b.height * a.y, breit, hoch, 0, 0, c.width, c.height);
  return new Promise((ok, fehler) => c.toBlob(r => r ? ok(r) : fehler(new Error("leer")), "image/jpeg", .85));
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
const PFEIL = "M9 5l7 7-7 7", STIFT = "M4 20h4L19 9l-4-4L4 16v4z", RAUS = "M8 5H5v14h14v-3M13 5h6v6M19 5l-9 9";

/* ---------- Echter Shop ---------- */
const shopAdresse = (l, wort) => wort && l.suche ? l.suche + encodeURIComponent(wort) : l.shop;
const shopKnopf = (text, adresse) => el("a", { klasse: "zum-shop", href: adresse, target: "_blank", rel: "noopener noreferrer" }, text, zeichen(RAUS));

let meldungUhr;
function melden(text, knopf, tun) {
  const m = $("#meldung");
  m.replaceChildren(el("span", {}, text), knopf ? el("button", { klick: () => { m.hidden = true; tun(); } }, knopf) : "");
  m.hidden = false;
  clearTimeout(meldungUhr);
  meldungUhr = setTimeout(() => { m.hidden = true; }, knopf ? 7000 : 4000);
}

/* ---------- Startseite: alle Läden, einer lässt sich aufklappen ---------- */
let offeneListe = null;
function zeigeStart() {
  $("#inhalt").replaceChildren(el("div", { klasse: "listen" }, ...LAEDEN.map(listenKarte)));
}
function listenKarte(l) {
  const ps = postenVon(l.id), n = offen(l.id), fertig = ps.length - n, auf = offeneListe === l.id;
  const umschalten = () => { offeneListe = auf ? null : l.id; zeigen(); $("#liste-" + l.id + " .liste-kopf").focus({ preventScroll: true }); $("#liste-" + l.id).scrollIntoView({ block: "nearest" }); };
  return el("section", { klasse: "liste", "data-laden": l.id, id: "liste-" + l.id },
    el("button", { klasse: "liste-kopf", "aria-expanded": String(auf), klick: umschalten },
      el("h2", {}, l.name), el("span", {}, n ? n + " offen" : ps.length ? "Alles erledigt" : ""), zeichen(PFEIL)),
    ...(!auf ? [] : [
    ps.length ? el("ul", {}, ...ps.map(postenZeile)) : el("p", { klasse: "liste-leer" }, "Noch nichts auf der Liste."),
    fertig ? el("button", { klasse: "liste-fuss", klick: () => erledigteWeg(l.id) }, "Erledigte entfernen (" + fertig + ")") : null,
    el("button", { klasse: "liste-dazu", klick: () => { location.hash = "#/" + l.id; } }, "Produkte hinzufügen") ]));
}
function postenZeile(p) {
  const haken = el("input", { type: "checkbox", checked: p.erledigt, "data-posten": p.id });
  haken.addEventListener("change", () => {
    aendern("posten", p.id, { erledigt: haken.checked });
    zeigen();
    document.querySelector(`[data-posten="${CSS.escape(p.id)}"]`)?.focus({ preventScroll: true });
  });
  return el("li", { klasse: "posten" + (p.erledigt ? " erledigt" : "") },
    el("label", {}, haken, fotos.has(p.id) ? el("img", { klasse: "posten-foto", src: fotos.get(p.id), alt: "" }) : null, el("span", { klasse: "posten-text" },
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
    el("p", { klasse: "gruss" }, l.gruss), feld, el("div", { id: "shop" }),
    el("div", { klasse: "reiter", id: "reiter", role: "group", "aria-label": "Kategorien" }),
    el("div", { id: "produkte" }),
    el("button", { klasse: "eigenes", klick: () => eigenesBlatt(l) }, "Eigenes Produkt hinzufügen"),
    el("button", { klasse: "zur-liste", id: "zur-liste", klick: () => { offeneListe = l.id; location.hash = "#/"; } }));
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
  $("#shop").replaceChildren(shopKnopf(wort && l.suche ? "„" + suche.trim() + "“ im echten Shop suchen" : "Echten Shop von " + l.name + " öffnen", shopAdresse(l, suche.trim())));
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
      fotos.has(l.id + ":" + p.id) ? el("span", { klasse: "kachel-bild foto" }, el("img", { src: fotos.get(l.id + ":" + p.id), alt: "" }))
        : el("span", { klasse: "kachel-bild", "aria-hidden": "true" }, p.bild), el("span", { klasse: "kachel-name" }, p.name),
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
/* ---------- Zuschneiden ---------- */
let ausschnitt;                             // Anteile des Bildes: x, y, b(reite), h(öhe)
function rahmenZeichnen() {
  const p = v => v * 100 + "%";
  for (const e of [$("#schnitt-schatten"), $("#schnitt-rahmen")])
    Object.assign(e.style, { left: p(ausschnitt.x), top: p(ausschnitt.y), width: p(ausschnitt.b), height: p(ausschnitt.h) });
}
function rahmenZiehen(a, ecke, dx, dy) {    // dx, dy in Pixeln auf dem Bildschirm; a = Ausschnitt beim Anfassen
  const f = $("#schnitt-flaeche").getBoundingClientRect(), klemme = (v, von, bis) => Math.min(Math.max(v, von), Math.max(von, bis));
  dx /= f.width; dy /= f.height;
  if (!ecke) ausschnitt = { ...a, x: klemme(a.x + dx, 0, 1 - a.b), y: klemme(a.y + dy, 0, 1 - a.h) };
  else {
    const minB = Math.min(48 / f.width, a.b), minH = Math.min(48 / f.height, a.h);
    let l = a.x, o = a.y, r = a.x + a.b, u = a.y + a.h;
    if (ecke[0] === "l") l = klemme(l + dx, 0, r - minB); else r = klemme(r + dx, l + minB, 1);
    if (ecke[1] === "o") o = klemme(o + dy, 0, u - minH); else u = klemme(u + dy, o + minH, 1);
    ausschnitt = { x: l, y: o, b: r - l, h: u - o };
  }
  rahmenZeichnen();
}
{
  const r = $("#schnitt-rahmen"); let zug = null;
  r.addEventListener("pointerdown", e => {
    if (zug) return;                        // zweiter Finger zählt nicht
    zug = { id: e.pointerId, x: e.clientX, y: e.clientY, a: ausschnitt, ecke: e.target.dataset.ecke };
    r.setPointerCapture(e.pointerId);
  });
  r.addEventListener("pointermove", e => { if (zug?.id === e.pointerId) rahmenZiehen(zug.a, zug.ecke, e.clientX - zug.x, e.clientY - zug.y); });
  for (const art of ["pointerup", "pointercancel"]) r.addEventListener(art, e => { if (zug?.id === e.pointerId) zug = null; });
  r.addEventListener("keydown", e => {
    const s = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (s) { e.preventDefault(); rahmenZiehen(ausschnitt, e.target.dataset.ecke, ...s); }
  });
}
async function zuschneiden(quelle) {        // ergibt den Ausschnitt oder null bei Abbrechen
  const d = $("#schnitt"), bild = $("#schnitt-bild"), flaeche = $("#schnitt-flaeche");
  bild.src = URL.createObjectURL(quelle);
  await bild.decode();
  ausschnitt = { x: .06, y: .06, b: .88, h: .88 };
  d.showModal();
  const passen = () => {                    // Bild so groß wie möglich, ohne Verzerren
    const platz = flaeche.parentElement, b = platz.clientWidth - 28, h = platz.clientHeight - 28;
    const f = Math.min(b / bild.naturalWidth, h / bild.naturalHeight);
    flaeche.style.width = bild.naturalWidth * f + "px"; flaeche.style.height = bild.naturalHeight * f + "px";
  };
  passen(); rahmenZeichnen();
  addEventListener("resize", passen);
  return new Promise(ok => {
    let ergebnis = null;
    $("#schnitt-fertig").onclick = () => { ergebnis = ausschnitt; d.close(); };
    $("#schnitt-weg").onclick = () => d.close();
    d.addEventListener("close", () => { removeEventListener("resize", passen); URL.revokeObjectURL(bild.src); ok(ergebnis); }, { once: true });
  });
}

function bildFeld(vorhanden, geteilt) {     // sichern(Schlüssel) übernimmt die Auswahl erst beim Speichern
  let quelle = null;                        // Bild in voller Größe, damit der Ausschnitt scharf bleibt
  let neu;                                  // undefined = unverändert, null = entfernt, sonst neues Bild
  const kiste = el("div"), datei = el("input", { type: "file", accept: "image/*" });
  const zeichnen = () => {
    const adresse = neu ? URL.createObjectURL(neu) : neu === null ? "" : vorhanden;
    kiste.replaceChildren(...[
      adresse && el("img", { klasse: "bild-vorschau", src: adresse, alt: "Produktbild" }),
      el("div", { klasse: "bild-knoepfe" }, adresse && el("button", { type: "button", klick: schneiden }, "Zuschneiden"), el("label", {}, datei, adresse ? "Bild ändern" : "Bild hinzufügen"),
        adresse && el("button", { type: "button", klick: () => { neu = quelle = null; zeichnen(); } }, "Bild entfernen"))
    ].filter(Boolean));
  };
  const schneiden = async () => {
    try {
      const q = quelle || await (await fetch(vorhanden)).blob(), a = await zuschneiden(q);
      if (a) { neu = await verkleinern(q, a); quelle = q; zeichnen(); }
    } catch (e) { melden("Das Zuschneiden hat nicht geklappt."); }
  };
  const nehmen = async d => {
    try { neu = await verkleinern(d); quelle = d; zeichnen(); } catch (e) { melden("Dieses Bild lässt sich nicht öffnen."); }
    datei.value = "";
  };
  datei.addEventListener("change", () => { if (datei.files[0]) nehmen(datei.files[0]); });
  zeichnen();
  const fertig = geteilt ? nehmen(geteilt) : Promise.resolve();
  return { kiste, fertig, sichern: k => { if (neu !== undefined) fotoSetzen(k, neu); } };
}
const abbrechen = () => el("button", { type: "button", klick: () => $("#blatt").close() }, "Abbrechen");

function postenBlatt(p) {
  const l = ladenMit(p.laden), bild = bildFeld(fotos.get(p.id));
  $("#blatt").dataset.laden = p.laden;
  blatt(p.name, [
    bild.kiste,
    shopKnopf(p.link ? "Produkt bei " + l.name + " ansehen" : l.suche ? "Bei " + l.name + " suchen" : "Shop von " + l.name + " öffnen", p.link || shopAdresse(l, p.name)),
    feldMit("Anzahl", el("input", { name: "menge", type: "number", inputmode: "numeric", min: 1, max: 99, required: true, value: p.menge })),
    feldMit("Notiz, zum Beispiel Größe, Farbe oder Marke", el("input", { name: "notiz", maxlength: 120, value: p.notiz, autocomplete: "off" }))
  ], [
    el("button", { klasse: "haupt" }, "Speichern"),
    el("button", { type: "button", klick: () => {
      aendern("posten", p.id, { geloescht: true }); $("#blatt").close(); zeigen();
      melden(p.name + " entfernt", "Rückgängig", () => { aendern("posten", p.id, { geloescht: false }); zeigen(); });
    } }, "Von der Liste nehmen"),
    abbrechen()
  ], d => { bild.sichern(p.id); aendern("posten", p.id, { menge: Number(d.get("menge")), notiz: d.get("notiz").trim() }); zeigen(); });
}
function eigenesBlatt(l) {
  $("#blatt").dataset.laden = l.id;
  const bild = bildFeld();
  const wahl = el("select", { name: "kategorie" }, ...l.kategorien.map(k => el("option", {}, k.name)));
  if (l.kategorien.some(k => k.name === filter)) wahl.value = filter;
  blatt("Eigenes Produkt für " + l.name, [
    feldMit("Name", el("input", { name: "name", required: true, maxlength: 60, value: suche.trim(), autocomplete: "off" })),
    feldMit("Kategorie", wahl), bild.kiste
  ], [el("button", { klasse: "haupt" }, "Auf die Liste"), abbrechen()], d => {
    const name = d.get("name").trim();
    if (!name) return false;
    const id = "eigen-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    aendern("eigene", id, { laden: l.id, name, kategorie: d.get("kategorie"), geloescht: false });
    mengeSetzen(l.id, { id, name }, 1);
    bild.sichern(l.id + ":" + id);
    suche = ""; zeigen(); melden(name + " steht auf der Liste.");
  });
}

/* ---------- Teilen: Produkte aus Chrome oder den Laden-Apps annehmen ----------
   Der Service Worker (sw.js) legt Titel, Text und Bild ab und öffnet die App. Je nach App steckt der Link im Text,
   deshalb wird alles durchsucht. Vor dem Speichern lässt sich das Ergebnis korrigieren. */
function geteiltesLesen(werte) {
  const alles = ["title", "text", "url"].map(k => (werte.get(k) || "").trim());
  const link = (alles.join(" ").match(/https?:\/\/[^\s"<>]+/) || [""])[0].replace(/[).,;!]+$/, "");
  let ort = null;
  try { ort = new URL(link); } catch (e) { /* kein Link dabei */ }
  const passt = l => ort && (ort.hostname === l.adresse || ort.hostname.endsWith("." + l.adresse));
  const laden = LAEDEN.find(passt) || null;
  const ohneLink = alles.map(t => t.replace(/https?:\/\/\S+/g, "").trim());
  const name = nameAufraeumen(ohneLink[0]) || nameAufraeumen(ohneLink[1]) || nameAusLink(ort);
  return { name: name.slice(0, 100), link, laden };
}
function nameAufraeumen(t) {
  return t.replace(/\s*\|\s*(dm\.de|rossmann\.de|C&A[^|]*|H&M[^|]*|Bershka[^|]*|NEW YORKER|Pandora[^|]*)\s*$/i, "")
    .replace(/\s*(dauerhaft günstig )?online kaufen\s*$/i, "").replace(/\s*\|\s*/g, ", ").replace(/\s+/g, " ").trim();
}
function nameAusLink(ort) {
  if (!ort) return "";
  let teile;
  try { teile = decodeURIComponent(ort.pathname).split("/"); } catch (e) { return ""; }
  const wort = teile.filter(t => /[a-zäöü]{2,}-[a-zäöü]/i.test(t)).sort((a, b) => b.length - a.length)[0] || "";
  const name = wort.replace(/\.html?$/, "").replace(/-c0p\d+$/, "").replace(/-\d{5,}$/, "").replace(/-/g, " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}
function kennungAus(text) {                 // gleicher Link ergibt gleiche Kennung, also keine Doppelten
  let h = 5381;
  for (const z of text) h = (h * 33 ^ z.codePointAt(0)) >>> 0;
  return "geteilt-" + h.toString(36);
}
async function geteiltesBlatt(g) {
  const bild = bildFeld(undefined, g.bild);
  await bild.fertig;
  const wahl = el("select", { name: "laden", required: true }, g.laden ? null : el("option", { value: "" }, "Bitte wählen"), ...LAEDEN.map(l => el("option", { value: l.id }, l.name)));
  if (g.laden) wahl.value = g.laden.id;
  $("#blatt").dataset.laden = g.laden ? g.laden.id : "start";
  blatt("Geteiltes Produkt", [
    g.name ? null : el("p", { klasse: "blatt-text" }, "Der Name wurde nicht mitgeschickt. Bitte trag ihn kurz ein."), bild.kiste,
    feldMit("Name", el("input", { name: "name", required: true, maxlength: 100, value: g.name, autocomplete: "off" })),
    feldMit("Laden", wahl),
    feldMit("Notiz, zum Beispiel Größe oder Farbe", el("input", { name: "notiz", maxlength: 120, autocomplete: "off" }))
  ].filter(Boolean), [el("button", { klasse: "haupt" }, "Auf die Liste"), abbrechen()], d => {
    const name = d.get("name").trim(), l = d.get("laden");
    if (!name || !l) return false;
    const id = kennungAus(l + (g.link.split(/[?#]/)[0] || name.toLowerCase()));
    bild.sichern(l + ":" + id);
    aendern("eigene", id, { laden: l, name, kategorie: "Geteilt", link: g.link, geloescht: false });
    if (!aufListe(l, id)) mengeSetzen(l, { id, name, link: g.link }, 1);
    aendern("posten", l + ":" + id, { name, notiz: d.get("notiz").trim() });
    offeneListe = l; zeigen(); $("#liste-" + l)?.scrollIntoView();
    melden(name + " steht auf der Liste von " + ladenMit(l).name + ".");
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
for (const d of document.querySelectorAll("#menue, #blatt")) d.addEventListener("click", e => { if (e.target === d) {
  const r = d.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
} });

function zeigen() {
  const l = ladenMit(location.hash.slice(2));
  document.body.dataset.laden = l ? l.id : "start";
  // Eigenes Schleifenbild statt Emoji, weil 🎀 je nach Handy rot statt pink aussieht
  $("#titel").replaceChildren(...(l ? [l.name] : [APPNAME.replace("🎀", ""), el("img", { klasse: "schleife", src: "schleife.svg", alt: "🎀" })]));
  document.title = l ? l.name + " – " + APPNAME : APPNAME;
  $("meta[name=theme-color]").content = getComputedStyle(document.body).getPropertyValue("--kopf").trim();
  l ? zeigeLaden(l) : zeigeStart();
}
addEventListener("hashchange", () => {
  for (const d of document.querySelectorAll("dialog[open]")) d.close();
  filter = "Alle"; suche = ""; $("#meldung").hidden = true;
  zeigen(); scrollTo(0, 0);
  if (offeneListe) $("#liste-" + offeneListe)?.scrollIntoView({ block: "nearest" });
});
addEventListener("storage", e => { if (e.key === SPEICHER) { daten = laden(); zeigen(); } });

async function start() {
  let geteilt = new URLSearchParams(location.search);   // ältere Installationen schicken ?title=…&text=…
  const ausAblage = geteilt.has("geteilt"), direkt = ["title", "text", "url"].some(k => geteilt.get(k));
  if (ausAblage || direkt) history.replaceState(null, "", location.pathname);   // sonst käme es beim Neuladen noch einmal
  zeigen();
  try { await fotosLaden(); if (fotos.size) zeigen(); } catch (e) { /* dann eben ohne Bilder */ }
  let bild = null;
  if (ausAblage) {
    const e = await bildDb("readonly", s => s.get("eingang")).catch(() => null);
    if (!e) return melden("Beim Teilen ist nichts angekommen. Versuch es bitte noch einmal.");
    bildDb("readwrite", s => s.delete("eingang")).catch(() => {});
    geteilt = new URLSearchParams({ title: e.title, text: e.text, url: e.url }); bild = e.bild;
  }
  if (ausAblage || direkt) geteiltesBlatt({ ...geteiltesLesen(geteilt), bild });
}
start();
navigator.storage?.persist?.();            // Gerät bitten, die Listen nicht von selbst zu löschen
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
