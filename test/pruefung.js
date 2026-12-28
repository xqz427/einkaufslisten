// Prüft die App in einem echten Browser. Start im Projektordner: node test/pruefung.js  (braucht Playwright)
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const APP = [path.join(__dirname, "..", "app"), path.join(__dirname, "..")].find(p => fs.existsSync(path.join(p, "index.html")));
const BILDER = process.argv[2];
const TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" };
let gut = 0, schlecht = 0;
const pruefe = (name, ok, info = "") => { ok ? gut++ : schlecht++; console.log((ok ? "✓ " : "✗ ") + name + (ok ? "" : "  " + info)); };

(async () => {
  const server = http.createServer((q, a) => {
    const f = path.join(APP, q.url.split("?")[0] === "/" ? "index.html" : path.basename(q.url.split("?")[0]));
    if (!fs.existsSync(f)) { a.writeHead(404); return a.end(); }
    a.writeHead(200, { "Content-Type": TYP[path.extname(f)] }); a.end(fs.readFileSync(f));
  }).listen(0);
  const URL0 = "http://localhost:" + server.address().port + "/";
  const lies = f => fs.readFileSync(path.join(APP, f), "utf8");
  const v = f => lies(f).match(/VERSION = "([^"]+)"/)[1];
  pruefe("Version in app.js und sw.js gleich", v("app.js") === v("sw.js"));
  const LAEDEN = new Function(lies("laeden.js") + ";return LAEDEN")();
  for (const l of LAEDEN) {
    const ids = l.kategorien.flatMap(k => k.produkte.map(p => p[0]));
    pruefe(l.name + ": Kennungen eindeutig (" + ids.length + " Produkte)", new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i).join());
  }

  const b = await chromium.launch();
  const kontext = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const s = await kontext.newPage(); const fehler = [], fremd = [];
  s.on("pageerror", e => fehler.push(e.message)); s.on("console", m => m.type() === "error" && fehler.push(m.text()));
  s.on("request", r => r.url().startsWith(URL0) || fremd.push(r.url()));
  const bild = async n => BILDER && s.screenshot({ path: path.join(BILDER, n + ".png") });
  const zurListe = async () => { await s.click("#zur-liste"); await s.waitForSelector(".listen"); };
  const auf = async id => { await s.click("#menue-auf"); await s.click(`#menue [data-laden=${id}]`); await s.waitForSelector(`body[data-laden=${id}] #produkte`); };

  await s.goto(URL0);
  pruefe("Startseite zeigt sieben getrennte Listen", await s.locator(".liste").count() === 7);
  const k = await s.locator("#menue-auf").boundingBox();
  pruefe("Drei Striche oben links", k.x < 20 && k.y < 20);
  await s.click("#menue-auf"); await s.waitForTimeout(300);
  pruefe("Menü zeigt die sieben Läden", (await s.locator("#menue button").allInnerTexts()).slice(1).map(t => t.trim().toLowerCase()).join() === "dm,rossmann,c&a,h&m,bershka,new yorker,pandora");
  await bild("menue"); await s.mouse.click(350, 400);
  pruefe("Tippen daneben schließt das Menü", !await s.locator("#menue").evaluate(d => d.open));

  for (const l of LAEDEN) {
    await auf(l.id);
    pruefe(l.name + ": kein Querscrollen", await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await s.click("[data-produkt] >> nth=0"); await s.click("[data-produkt] >> nth=1");
    await s.evaluate(() => scrollTo(0, 0)); await bild(l.id);
  }
  await auf("dm"); await s.click('[data-produkt=duschgel] .plus');
  pruefe("Anzahl erhöhen", await s.innerText("[data-produkt=duschgel] b") === "2");
  await s.click("[data-produkt=bodylotion] .minus");
  pruefe("Auf null nimmt vom Zettel", await s.locator("[data-produkt=bodylotion].drauf").count() === 0);
  await s.fill(".suche", "zahn");
  pruefe("Suche findet Zahnpasta und Zahnbürste", await s.locator(".kachel").count() === 2);
  await s.fill(".suche", "<b>Badekugel</b>"); await s.click(".eigenes"); await s.click("#blatt .haupt");
  pruefe("Eigenes Produkt steht auf der Liste, Sonderzeichen bleiben Text", await s.locator(".kachel.drauf", { hasText: "<b>Badekugel</b>" }).count() === 1);
  await s.fill(".suche", ""); await s.click("#reiter >> text=Haare");
  pruefe("Kategorie filtert", await s.locator(".kategorie").count() === 1);
  await zurListe();
  const dm = s.locator("#liste-dm");
  pruefe("Startseite: dm-Liste stimmt", (await dm.locator(".posten-name").allInnerTexts()).join("|") === "2 × Duschgel|<b>Badekugel</b>", (await dm.locator(".posten-name").allInnerTexts()).join("|"));
  pruefe("Listen bleiben getrennt", await s.locator("#liste-hm .posten").count() === 2 && !(await s.locator("#liste-hm").innerText()).includes("Duschgel"));

  await s.locator("#liste-hm .posten-mehr").first().click(); await s.fill("[name=notiz]", "Größe M, schwarz"); await s.click("#blatt .haupt");
  pruefe("Notiz erscheint", (await s.locator("#liste-hm").innerText()).includes("Größe M, schwarz"));
  await dm.locator("label").first().click();
  pruefe("Abhaken: erledigt und nach unten", (await dm.locator(".posten").last().getAttribute("class")).includes("erledigt") && (await dm.innerText()).includes("1 offen"));
  await s.evaluate(() => scrollTo(0, 0)); await bild("start");
  await s.reload(); pruefe("Nach Neustart alles noch da", await dm.locator(".erledigt").count() === 1 && await dm.locator(".posten").count() === 2);
  await dm.locator(".liste-fuss").click(); pruefe("Erledigte entfernen", await dm.locator(".posten").count() === 1);
  await s.click("#meldung button"); pruefe("Rückgängig holt sie zurück", await dm.locator(".posten").count() === 2);
  await auf("dm"); pruefe("Erledigtes lässt sich neu aufschreiben", await s.locator("[data-produkt=duschgel].drauf").count() === 0);
  await s.click("[data-produkt=duschgel] .neu"); pruefe("… und beginnt wieder bei 1", await s.innerText("[data-produkt=duschgel] b") === "1");
  await s.goBack(); await s.waitForSelector(".listen"); pruefe("Zurück führt zur Startseite", true);

  await s.evaluate(() => navigator.serviceWorker.ready); await s.waitForTimeout(500);
  await kontext.setOffline(true); await s.reload();
  pruefe("Startet ohne Internet", await s.locator(".liste").count() === 7);
  await s.goto(URL0 + "?title=Offline-Test&text=https%3A%2F%2Fwww.dm.de%2Fp%2Fd%2F1%2Foffline-test"); 
  pruefe("Teilen klappt auch ohne Internet", await s.inputValue("#blatt [name=name]") === "Offline-Test"); await s.click("#blatt >> text=Abbrechen");
  await kontext.setOffline(false);

  // Titel und Adressen echter Produktseiten, abgerufen am 28.12.2026
  const teile = async (title, text) => { await s.goto(URL0 + "?" + new URLSearchParams({ title, text })); return [await s.inputValue("#blatt [name=laden]"), await s.inputValue("#blatt [name=name]")].join(": "); };
  for (const [titel, link, soll] of [
    ["L'ORÉAL PARiS ELVITAL Shampoo Hydra Hyaluronic Pure, 250 ml dauerhaft günstig online kaufen | dm.de", "https://www.dm.de/p/d/3041969/l-oreal-paris-elvital-shampoo-hydra-hyaluronic-pure", "dm: L'ORÉAL PARiS ELVITAL Shampoo Hydra Hyaluronic Pure, 250 ml"],
    ["Alterra Rosmarin-Shampoo online kaufen | rossmann.de", "https://www.rossmann.de/de/pflege-und-duft-alterra-rosmarin-shampoo/p/4068134183286", "rossmann: Alterra Rosmarin-Shampoo"],
    ["Barrel Jeans - High Waist | C&A Online-Shop", "https://www.c-and-a.com/de/de/shop/barrel-jeans-high-waist-2268205/1", "cunda: Barrel Jeans - High Waist"],
    ["Wide Leg Jeans - Helles Denimgrau - Kids | H&M DE", "https://www2.hm.com/de_de/productpage.1165482028.html", "hm: Wide Leg Jeans - Helles Denimgrau - Kids"],
    ["Jeans mit weitem Bein und tiefem Bund - Damen | Bershka", "https://www.bershka.com/de/jeans-mit-weitem-bein-und-tiefem-bund-c0p252966464.html?colorId=433", "bershka: Jeans mit weitem Bein und tiefem Bund - Damen"],
    ["Langarm Cardigan | Helles Gelb | NEW YORKER", "https://www.newyorker.de/products/detail/03.01.106.0902/001?gender=FEMALE", "newyorker: Langarm Cardigan, Helles Gelb"],
    ["", "Schau mal: https://de.pandora.net/de/armbander/charm-armbander/moments-herz-und-schlangen-gliederarmband/594594C00.html", "pandora: Schau mal:"],
    ["", "https://de.pandora.net/de/armbander/charm-armbander/moments-herz-und-schlangen-gliederarmband/594594C00.html", "pandora: Moments herz und schlangen gliederarmband"],
    ["Irgendwas", "https://dm.de.boese.example/x", ": Irgendwas"]
  ]) { const ist = await teile(titel, link); pruefe("Teilen → " + soll, ist === soll, ist); }
  await teile("Wide Leg Jeans | H&M DE", "https://www2.hm.com/de_de/productpage.1165482028.html"); await s.fill("[name=notiz]", "Größe 36"); await bild("teilen"); await s.click("#blatt .haupt");
  const hm = s.locator("#liste-hm .posten", { hasText: "Wide Leg Jeans" });
  pruefe("Geteiltes steht mit Notiz auf der Liste", (await hm.innerText()).includes("Größe 36"));
  await s.reload(); pruefe("Neuladen legt nichts doppelt an", await hm.count() === 1 && !await s.locator("#blatt").evaluate(d => d.open));
  await teile("Wide Leg Jeans | H&M DE", "https://www2.hm.com/de_de/productpage.1165482028.html?x=1"); await s.click("#blatt .haupt");
  pruefe("Zweimal teilen ergibt einen Eintrag", await hm.count() === 1);
  await hm.locator(".posten-mehr").click();
  pruefe("Eintrag führt zum Produkt im Shop", (await s.getAttribute("#blatt .zum-shop", "href")).startsWith("https://www2.hm.com/de_de/productpage.1165482028.html")); await s.click("#blatt >> text=Abbrechen");
  await auf("hm"); pruefe("Geteiltes steht vorn im eigenen Katalog", (await s.locator(".kategorie").first().innerText()).includes("Wide Leg Jeans")); await bild("hm-geteilt");
  await s.fill(".suche", "rote & weite Hose");
  pruefe("Shop-Knopf sucht im echten Shop", await s.getAttribute("#shop a", "href") === "https://www2.hm.com/de_de/search-results.html?q=rote%20%26%20weite%20Hose");
  await auf("newyorker"); await s.fill(".suche", "Hoodie"); pruefe("New Yorker ohne Suche: Knopf öffnet den Shop", await s.getAttribute("#shop a", "href") === "https://www.newyorker.de/products/");

  await s.setViewportSize({ width: 820, height: 1180 }); await s.goto(URL0 + "#/"); await s.waitForSelector(".listen");
  pruefe("iPad: Listen nebeneinander", await s.evaluate(() => { const [a, c] = document.querySelectorAll(".liste"); return a.getBoundingClientRect().top === c.getBoundingClientRect().top; }));
  await bild("ipad-start"); await auf("bershka"); await bild("ipad-bershka");
  const f = await b.newPage(); await f.goto("file://" + path.join(APP, "index.html"));
  pruefe("Läuft auch per Doppelklick am PC", await f.locator(".liste").count() === 7);
  pruefe("Keine Fehler im Browser", !fehler.length, fehler.join(" | "));
  pruefe("Keine Anfrage an fremde Server", !fremd.length, fremd.join());
  await b.close(); server.close();
  console.log(`\n${gut} bestanden, ${schlecht} fehlgeschlagen`); process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
