// Prüft die App in einem echten Browser. Start im Projektordner: node test/pruefung.js  (braucht Playwright)
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const APP = [path.join(__dirname, "..", "app"), path.join(__dirname, "..")].find(p => fs.existsSync(path.join(p, "index.html")));
const BILDER = process.argv[2];
const TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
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
  // Beispielbilder: ein großes Hochformat wie ein Screenshot
  const maler = await b.newPage({ viewport: { width: 1080, height: 2340 } });
  await maler.setContent('<body style="margin:0;background:linear-gradient(#f7c6d0,#8fb7e8);display:grid;place-items:center;height:100vh;font-size:600px">👖');
  const SCREENSHOT = await maler.screenshot(); await maler.close();
  const kontext = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const s = await kontext.newPage(); const fehler = [], fremd = [];
  s.on("pageerror", e => fehler.push(e.message)); s.on("console", m => m.type() === "error" && fehler.push(m.text()));
  s.on("request", r => r.url().startsWith(URL0) || r.url().startsWith("blob:") || fremd.push(r.url()));
  const bild = async n => BILDER && s.screenshot({ path: path.join(BILDER, n + ".png") });
  const zurListe = async () => { await s.click("#zur-liste"); await s.waitForSelector(".listen"); };
  const auf = async id => { await s.click("#menue-auf"); await s.click(`#menue [data-laden=${id}]`); await s.waitForSelector(`body[data-laden=${id}] #produkte`); };

  const zeige = async id => { const k = s.locator(`#liste-${id} .liste-kopf`); if (await k.getAttribute("aria-expanded") === "false") await k.click(); };

  await s.goto(URL0);
  pruefe("Startseite zeigt sieben Läden", await s.locator(".liste").count() === 7);
  pruefe("App heißt „Konto sagt NEIN! 🎀“", (await s.innerText("#titel")).trim() === "Konto sagt NEIN!" && await s.locator("#titel img").evaluate(i => i.decode().then(() => i.alt === "🎀")) && await s.title() === "Konto sagt NEIN! 🎀" && JSON.parse(lies("manifest.webmanifest")).name === "Konto sagt NEIN! 🎀");
  pruefe("Name passt in eine Zeile", (await s.locator("#titel").boundingBox()).height < 40);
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
  await s.goto(URL0 + "#/"); await s.waitForSelector(".listen"); await s.reload();
  pruefe("Startseite zeigt erst nur Läden, keine Produkte", await s.locator(".posten").count() === 0 && (await s.innerText("#liste-dm")).includes("2 offen")); await bild("start-zu");
  await auf("dm"); await zurListe();
  pruefe("„Liste ansehen“ klappt den Laden auf", await s.locator("#liste-dm .posten").count() === 2);
  const dm = s.locator("#liste-dm");
  pruefe("Startseite: dm-Liste stimmt", (await dm.locator(".posten-name").allInnerTexts()).join("|") === "2 × Duschgel|<b>Badekugel</b>", (await dm.locator(".posten-name").allInnerTexts()).join("|"));
  await zeige("hm"); pruefe("Nur ein Laden ist offen", await dm.locator(".posten").count() === 0);
  pruefe("Listen bleiben getrennt", await s.locator("#liste-hm .posten").count() === 2 && !(await s.locator("#liste-hm").innerText()).includes("Duschgel"));

  await s.locator("#liste-hm .posten-mehr").first().click(); await s.fill("[name=notiz]", "Größe M, schwarz"); await s.click("#blatt .haupt");
  pruefe("Notiz erscheint", (await s.locator("#liste-hm").innerText()).includes("Größe M, schwarz"));
  await s.click("#liste-hm .liste-kopf"); pruefe("Nochmal tippen klappt zu", await s.locator(".posten").count() === 0);
  await zeige("dm"); await dm.locator("label").first().click();
  pruefe("Abhaken: erledigt und nach unten", (await dm.locator(".posten").last().getAttribute("class")).includes("erledigt") && (await dm.innerText()).includes("1 offen"));
  await s.evaluate(() => scrollTo(0, 0)); await bild("start");
  await s.reload(); await zeige("dm"); pruefe("Nach Neustart alles noch da", await dm.locator(".erledigt").count() === 1 && await dm.locator(".posten").count() === 2);
  await dm.locator(".liste-fuss").click(); pruefe("Erledigte entfernen", await dm.locator(".posten").count() === 1);
  await s.click("#meldung button"); pruefe("Rückgängig holt sie zurück", await dm.locator(".posten").count() === 2);
  await s.click("#liste-dm .liste-dazu"); await s.waitForSelector("body[data-laden=dm] #produkte"); pruefe("„Produkte hinzufügen“ führt in den Laden", true); pruefe("Erledigtes lässt sich neu aufschreiben", await s.locator("[data-produkt=duschgel].drauf").count() === 0);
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
  await s.reload(); await zeige("hm"); pruefe("Neuladen legt nichts doppelt an", await hm.count() === 1 && !await s.locator("#blatt").evaluate(d => d.open));
  await teile("Wide Leg Jeans | H&M DE", "https://www2.hm.com/de_de/productpage.1165482028.html?x=1"); await s.click("#blatt .haupt");
  pruefe("Zweimal teilen ergibt einen Eintrag", await hm.count() === 1);
  await hm.locator(".posten-mehr").click();
  pruefe("Eintrag führt zum Produkt im Shop", (await s.getAttribute("#blatt .zum-shop", "href")).startsWith("https://www2.hm.com/de_de/productpage.1165482028.html")); await s.click("#blatt >> text=Abbrechen");
  await auf("hm"); pruefe("Geteiltes steht vorn im eigenen Katalog", (await s.locator(".kategorie").first().innerText()).includes("Wide Leg Jeans")); await bild("hm-geteilt");
  await s.fill(".suche", "rote & weite Hose");
  pruefe("Shop-Knopf sucht im echten Shop", await s.getAttribute("#shop a", "href") === "https://www2.hm.com/de_de/search-results.html?q=rote%20%26%20weite%20Hose");
  await auf("newyorker"); await s.fill(".suche", "Hoodie"); pruefe("New Yorker ohne Suche: Knopf öffnet den Shop", await s.getAttribute("#shop a", "href") === "https://www.newyorker.de/products/");

  // Bilder: so schickt Android ein geteiltes Bild (Formular an "teilen")
  await s.goto(URL0);
  const alsFormular = (title, text, mitBild) => s.evaluate(([title, text, daten]) => {
    const f = Object.assign(document.createElement("form"), { method: "post", action: "teilen", enctype: "multipart/form-data" });
    for (const [n, w] of [["title", title], ["text", text]]) f.append(Object.assign(document.createElement("input"), { name: n, value: w }));
    if (daten) {
      const i = Object.assign(document.createElement("input"), { type: "file", name: "bilder" }), dt = new DataTransfer();
      dt.items.add(new File([Uint8Array.from(atob(daten), z => z.charCodeAt(0))], "Screenshot.png", { type: "image/png" })); i.files = dt.files; f.append(i);
    }
    document.body.append(f); f.submit();
  }, [title, text, mitBild ? SCREENSHOT.toString("base64") : ""]);
  await alsFormular("", "", true); await s.waitForSelector("#blatt[open] .bild-vorschau");
  pruefe("Geteilter Screenshot: Bild da, Name und Laden werden erfragt", await s.inputValue("#blatt [name=name]") === "" && await s.inputValue("#blatt [name=laden]") === "");
  await s.fill("#blatt [name=name]", "Jeans vom Screenshot"); await s.selectOption("#blatt [name=laden]", "bershka"); await bild("bild-teilen"); await s.click("#blatt .haupt");
  const foto = s.locator("#liste-bershka .posten", { hasText: "vom Screenshot" }).locator("img");
  pruefe("Bild steht auf der Liste", await foto.count() === 1);
  const masse = await foto.evaluate(async i => { await i.decode(); return [i.naturalWidth, i.naturalHeight, (await (await fetch(i.src)).blob()).size]; });
  pruefe("Bild wird verkleinert (" + masse[0] + "×" + masse[1] + ", " + Math.round(masse[2] / 1024) + " KB)", masse[1] === 900 && masse[2] < 200000, masse.join());
  await s.reload(); await zeige("bershka"); await foto.waitFor(); pruefe("Bild bleibt nach Neustart", await foto.count() === 1 && !await s.locator("#blatt").evaluate(d => d.open));
  await auf("bershka"); pruefe("Bild steht im Katalog", await s.locator(".kachel img").count() === 1);
  pruefe("Bild überdeckt den Namen nicht", await s.evaluate(() => { const i = document.querySelector(".kachel img"); return i.getBoundingClientRect().bottom <= i.closest(".kachel").querySelector(".kachel-name").getBoundingClientRect().top + 1; })); await s.evaluate(() => scrollTo(0, 0)); await bild("bild-katalog"); await zurListe();

  // Zuschneiden: Ecke links oben ziehen, Rahmen verschieben, übernehmen
  const zieh = async (loc, dx, dy) => { const r = await loc.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await s.mouse.move(x, y); await s.mouse.down(); await s.mouse.move(x + dx, y + dy, { steps: 4 }); await s.mouse.up(); };
  const rahmen = s.locator("#schnitt-rahmen"), px = () => rahmen.boundingBox(), schnitt = () => s.locator("#schnitt").evaluate(d => d.open);
  await foto.locator("xpath=ancestor::li").locator(".posten-mehr").click(); await s.click("#blatt >> text=Zuschneiden"); await s.waitForSelector("#schnitt[open]");
  const flaeche = await s.locator("#schnitt-flaeche").boundingBox();
  pruefe("Zuschneiden: Bild unverzerrt und ganz sichtbar", Math.abs(flaeche.width / flaeche.height - 415 / 900) < .01 && flaeche.y > 0 && flaeche.y + flaeche.height < 780, JSON.stringify(flaeche));
  const vorher = await px(); await zieh(s.locator("[data-ecke=lo]"), 30, 150); const nachher = await px();
  pruefe("Ecke ziehen verkleinert den Ausschnitt", Math.abs(vorher.width - nachher.width - 30) < 2 && Math.abs(vorher.height - nachher.height - 150) < 2); await bild("zuschneiden");
  await zieh(rahmen, -500, -900); const oben = await px();
  pruefe("Ausschnitt bleibt im Bild", Math.abs(oben.x - flaeche.x) < 2 && Math.abs(oben.y - flaeche.y) < 2 && Math.abs(oben.width - nachher.width) < 2);
  await zieh(s.locator("[data-ecke=ru]"), -900, -900); const klein = await px(); pruefe("Ausschnitt wird nicht zu klein", klein.width > 40 && klein.height > 40);
  await s.click("#schnitt-weg"); pruefe("Zuschneiden abbrechen: Blatt bleibt offen", !await schnitt() && await s.locator("#blatt").evaluate(d => d.open));
  await s.click("#blatt >> text=Zuschneiden"); await s.waitForSelector("#schnitt[open]"); await zieh(s.locator("[data-ecke=ru]"), 0, -250); const wahl = await px(); await s.click("#schnitt-fertig");
  await s.waitForFunction(() => { const i = document.querySelector("#blatt .bild-vorschau"); return i.naturalHeight && i.naturalHeight !== 900; }); await bild("zugeschnitten"); await s.click("#blatt .haupt");
  const neuMass = await foto.evaluate(async i => { await i.decode(); return i.naturalWidth / i.naturalHeight; });
  pruefe("Gespeichert wird genau der Ausschnitt", Math.abs(neuMass - wahl.width / wahl.height) < .03, neuMass + " statt " + wahl.width / wahl.height);
  await zeige("dm");
  await s.locator("#liste-dm .posten-mehr").first().click();
  await s.setInputFiles("#blatt input[type=file]", { name: "x.png", mimeType: "image/png", buffer: SCREENSHOT }); await s.waitForSelector("#blatt .bild-vorschau"); await s.click("#blatt >> text=Abbrechen");
  pruefe("Abbrechen speichert kein Bild", await s.locator("#liste-dm img").count() === 0);
  await s.locator("#liste-dm .posten-mehr").first().click();
  await s.setInputFiles("#blatt input[type=file]", { name: "x.png", mimeType: "image/png", buffer: SCREENSHOT }); await s.waitForSelector("#blatt .bild-vorschau"); await s.click("#blatt .haupt");
  pruefe("Eigenes Foto an ein Produkt der Liste hängen", await s.locator("#liste-dm img").count() === 1); await s.evaluate(() => scrollTo(0, 0)); await bild("bild-liste");
  await s.locator("#liste-dm .posten", { has: s.locator("img") }).locator(".posten-mehr").click(); await s.click("#blatt >> text=Bild entfernen"); await s.click("#blatt .haupt");
  // Der Browser schreibt im Hintergrund; erst wenn nur noch ein Bild gespeichert ist, neu laden
  await s.waitForFunction(() => new Promise(ok => { const r = indexedDB.open("einkaufslisten", 1); r.onsuccess = () => { const q = r.result.transaction("bilder").objectStore("bilder").count(); q.onsuccess = () => { r.result.close(); ok(q.result === 1); }; }; }));
  await s.reload(); await s.waitForFunction(() => fotos.size === 1); await zeige("dm"); pruefe("Bild entfernen", await s.locator("#liste-dm img").count() === 0);
  await s.locator("#liste-dm .posten-mehr").first().click(); await s.setInputFiles("#blatt input[type=file]", { name: "kaputt.png", mimeType: "image/png", buffer: Buffer.from("kein Bild") });
  await s.waitForSelector("#meldung:not([hidden])"); pruefe("Kaputte Datei wird gemeldet", (await s.innerText("#meldung")).includes("lässt sich nicht öffnen")); await s.click("#blatt >> text=Abbrechen");
  await kontext.setOffline(true); await alsFormular("Barrel Jeans - High Waist | C&A Online-Shop", "https://www.c-and-a.com/de/de/shop/barrel-jeans-high-waist-2268205/1", false); await s.waitForSelector("#blatt[open]");
  pruefe("Geteilter Link kommt auch auf diesem Weg an, ohne Internet", await s.inputValue("#blatt [name=name]") === "Barrel Jeans - High Waist" && await s.inputValue("#blatt [name=laden]") === "cunda");
  await kontext.setOffline(false); await s.click("#blatt >> text=Abbrechen");
  await s.goto(URL0 + "?geteilt=1"); await s.waitForSelector("#meldung:not([hidden])"); pruefe("Leeres Teilen wird gemeldet", (await s.innerText("#meldung")).includes("nichts angekommen"));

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
