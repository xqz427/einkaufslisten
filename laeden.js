/* Läden und Produkte. Diese Datei darfst du gefahrlos ändern.

   Neues Produkt: eine Zeile kopieren und anpassen, zum Beispiel
     ["badeschaum", "Badeschaum", "🛁", "z. B. Balea"],
      Kennung       Name          Bild  Untertitel (darf fehlen)

   Die Kennung kommt je Laden nur einmal vor und bleibt für immer gleich,
   weil sich die Einkaufsliste das Produkt darüber merkt.
   adresse  daran erkennt die App geteilte Links
   shop     Startseite des echten Shops
   suche    Suchadresse des Shops, das Suchwort wird angehängt (New Yorker hat keine)

   Nach einer Änderung in app.js und sw.js die VERSION erhöhen. */

const LAEDEN = [
  {
    id: "dm", name: "dm", gruss: "Was brauchst du aus der Drogerie?",
    adresse: "dm.de", shop: "https://www.dm.de/", suche: "https://www.dm.de/search?query=",
    kategorien: [
      { name: "Pflege", produkte: [
        ["duschgel", "Duschgel", "🚿", "z. B. Balea"],
        ["bodylotion", "Bodylotion", "🧴", "z. B. Balea"],
        ["gesichtscreme", "Gesichtscreme", "🫙", "z. B. alverde"],
        ["waschgel", "Waschgel fürs Gesicht", "🫧", "z. B. Balea"],
        ["gesichtsmaske", "Gesichtsmaske", "🧖‍♀️", "z. B. Balea"],
        ["handcreme", "Handcreme", "🤲", "z. B. alverde"],
        ["deo", "Deo", "🌸", "z. B. Balea"],
        ["lippenpflege", "Lippenpflege", "👄", "z. B. alverde"],
        ["sonnencreme", "Sonnencreme", "☀️", "z. B. Sundance"],
        ["rasierer", "Rasierer", "🪒", "z. B. Balea"] ] },
      { name: "Haare", produkte: [
        ["shampoo", "Shampoo", "🧴", "z. B. Langhaarmädchen"],
        ["spuelung", "Spülung", "💧", "z. B. Balea"],
        ["haarkur", "Haarkur", "💆‍♀️", "z. B. Langhaarmädchen"],
        ["haarspray", "Haarspray", "💨"],
        ["haargummis", "Haargummis", "🎀", "z. B. ebelin"],
        ["buerste", "Haarbürste", "🪮", "z. B. ebelin"] ] },
      { name: "Make-up", produkte: [
        ["mascara", "Mascara", "👁️", "z. B. trend !t up"],
        ["lippenstift", "Lippenstift", "💄", "z. B. trend !t up"],
        ["foundation", "Foundation", "🧴", "z. B. trend !t up"],
        ["puder", "Puder und Rouge", "🪞", "z. B. alverde"],
        ["nagellack", "Nagellack", "💅", "z. B. trend !t up"],
        ["pinsel", "Pinsel und Schwämmchen", "🖌️", "z. B. ebelin"],
        ["wattepads", "Wattepads", "☁️", "z. B. ebelin"] ] },
      { name: "Gesundheit", produkte: [
        ["zahnpasta", "Zahnpasta", "🦷", "z. B. Dontodent"],
        ["zahnbuerste", "Zahnbürste", "🪥", "z. B. Dontodent"],
        ["binden", "Binden und Tampons", "🩷", "z. B. Jessa"],
        ["pflaster", "Pflaster", "🩹", "z. B. Mivolis"],
        ["taschentuecher", "Taschentücher", "🤧", "z. B. Soft & Sicher"],
        ["vitamine", "Vitamine", "💊", "z. B. Mivolis"] ] },
      { name: "Haushalt", produkte: [
        ["waschmittel", "Waschmittel", "🧺", "z. B. Denkmit"],
        ["spuelmittel", "Spülmittel", "🍽️", "z. B. Denkmit"],
        ["toilettenpapier", "Toilettenpapier", "🧻", "z. B. Sanft & Sicher"],
        ["schwaemme", "Schwämme", "🧽", "z. B. Profissimo"],
        ["muellbeutel", "Müllbeutel", "🗑️", "z. B. Profissimo"],
        ["kerzen", "Kerzen", "🕯️", "z. B. Profissimo"] ] },
      { name: "Essen", produkte: [
        ["nuesse", "Nüsse", "🥜", "z. B. dmBio"],
        ["riegel", "Riegel", "🍫", "z. B. dmBio"],
        ["tee", "Tee", "🍵", "z. B. dmBio"],
        ["nudeln", "Nudeln", "🍝", "z. B. dmBio"] ] }
    ]
  },
  {
    id: "rossmann", name: "Rossmann", gruss: "Was fehlt zu Hause?",
    adresse: "rossmann.de", shop: "https://www.rossmann.de/de/", suche: "https://www.rossmann.de/de/search/?text=",
    kategorien: [
      { name: "Pflege", produkte: [
        ["duschgel", "Duschgel", "🚿", "z. B. Isana"],
        ["bodylotion", "Bodylotion", "🧴", "z. B. Isana"],
        ["gesichtscreme", "Gesichtscreme", "🫙", "z. B. Alterra"],
        ["waschgel", "Waschgel fürs Gesicht", "🫧", "z. B. Isana"],
        ["gesichtsmaske", "Gesichtsmaske", "🧖‍♀️", "z. B. Isana"],
        ["handcreme", "Handcreme", "🤲", "z. B. Isana"],
        ["deo", "Deo", "🌸", "z. B. Isana"],
        ["lippenpflege", "Lippenpflege", "👄", "z. B. Alterra"],
        ["sonnencreme", "Sonnencreme", "☀️", "z. B. Sunozon"],
        ["rasierer", "Rasierer", "🪒", "z. B. Isana"] ] },
      { name: "Haare", produkte: [
        ["shampoo", "Shampoo", "🧴", "z. B. Isana"],
        ["spuelung", "Spülung", "💧", "z. B. Alterra"],
        ["haarkur", "Haarkur", "💆‍♀️", "z. B. Isana"],
        ["haarspray", "Haarspray", "💨", "z. B. Isana"],
        ["haargummis", "Haargummis", "🎀"],
        ["buerste", "Haarbürste", "🪮"] ] },
      { name: "Make-up", produkte: [
        ["mascara", "Mascara", "👁️", "z. B. Rival de Loop"],
        ["lippenstift", "Lippenstift", "💄", "z. B. Rival de Loop"],
        ["foundation", "Foundation", "🧴", "z. B. Rival de Loop"],
        ["puder", "Puder und Rouge", "🪞", "z. B. Alterra"],
        ["nagellack", "Nagellack", "💅", "z. B. Rival de Loop"],
        ["pinsel", "Pinsel und Schwämmchen", "🖌️"],
        ["wattepads", "Wattepads", "☁️", "z. B. Isana"] ] },
      { name: "Gesundheit", produkte: [
        ["zahnpasta", "Zahnpasta", "🦷"],
        ["zahnbuerste", "Zahnbürste", "🪥"],
        ["binden", "Binden und Tampons", "🩷", "z. B. facelle"],
        ["pflaster", "Pflaster", "🩹", "z. B. altapharma"],
        ["taschentuecher", "Taschentücher", "🤧"],
        ["vitamine", "Vitamine", "💊", "z. B. altapharma"] ] },
      { name: "Haushalt", produkte: [
        ["waschmittel", "Waschmittel", "🧺", "z. B. domol"],
        ["spuelmittel", "Spülmittel", "🍽️", "z. B. domol"],
        ["toilettenpapier", "Toilettenpapier", "🧻"],
        ["schwaemme", "Schwämme", "🧽", "z. B. domol"],
        ["muellbeutel", "Müllbeutel", "🗑️", "z. B. domol"],
        ["kerzen", "Kerzen", "🕯️"] ] },
      { name: "Essen", produkte: [
        ["nuesse", "Nüsse", "🥜", "z. B. enerBiO"],
        ["riegel", "Riegel", "🍫", "z. B. enerBiO"],
        ["tee", "Tee", "🍵", "z. B. enerBiO"],
        ["nudeln", "Nudeln", "🍝", "z. B. enerBiO"] ] },
      { name: "Foto", produkte: [
        ["fotos", "Fotos ausdrucken", "📷"],
        ["bilderrahmen", "Bilderrahmen", "🖼️"] ] }
    ]
  },
  {
    id: "cunda", name: "C&A", gruss: "Mode für jeden Tag",
    adresse: "c-and-a.com", shop: "https://www.c-and-a.com/de/de/shop", suche: "https://www.c-and-a.com/de/de/shop/search?q=",
    kategorien: [
      { name: "Oberteile", produkte: [
        ["tshirt", "T-Shirt", "👕"], ["langarm", "Langarmshirt", "👕"], ["top", "Top", "🎽"],
        ["bluse", "Bluse", "👚"], ["pullover", "Pullover", "🧶"], ["sweatshirt", "Sweatshirt", "🧥"] ] },
      { name: "Hosen", produkte: [
        ["jeans", "Jeans", "👖"], ["stoffhose", "Stoffhose", "👖"], ["leggings", "Leggings", "🦵"],
        ["jogginghose", "Jogginghose", "🏃‍♀️"], ["shorts", "Shorts", "🩳"] ] },
      { name: "Kleider & Röcke", produkte: [ ["kleid", "Kleid", "👗"], ["rock", "Rock", "💃"] ] },
      { name: "Jacken", produkte: [
        ["jacke", "Jacke", "🧥"], ["winterjacke", "Winterjacke", "❄️"], ["strickjacke", "Strickjacke", "🧶"] ] },
      { name: "Wäsche", produkte: [
        ["unterwaesche", "Unterwäsche", "🩲"], ["bh", "BH", "👙"], ["socken", "Socken", "🧦"],
        ["strumpfhose", "Strumpfhose", "🧦"], ["schlafanzug", "Schlafanzug", "🌙"], ["bademode", "Bademode", "🩱"] ] },
      { name: "Accessoires", produkte: [
        ["schal", "Schal", "🧣"], ["muetze", "Mütze", "🧢"], ["handschuhe", "Handschuhe", "🧤"],
        ["guertel", "Gürtel", "➰"], ["tasche", "Tasche", "👜"] ] }
    ]
  },
  {
    id: "hm", name: "H&M", gruss: "Was suchst du heute?",
    adresse: "hm.com", shop: "https://www2.hm.com/de_de/index.html", suche: "https://www2.hm.com/de_de/search-results.html?q=",
    kategorien: [
      { name: "Oberteile", produkte: [
        ["tshirt", "T-Shirt", "👕"], ["top", "Top", "🎽"], ["bluse", "Bluse", "👚"], ["hemd", "Hemd", "👔"],
        ["pullover", "Pullover", "🧶"], ["hoodie", "Hoodie", "🧥"] ] },
      { name: "Hosen", produkte: [
        ["jeans", "Jeans", "👖"], ["stoffhose", "Stoffhose", "👖"], ["leggings", "Leggings", "🦵"],
        ["jogginghose", "Jogginghose", "🏃‍♀️"], ["shorts", "Shorts", "🩳"] ] },
      { name: "Kleider & Röcke", produkte: [ ["kleid", "Kleid", "👗"], ["rock", "Rock", "💃"] ] },
      { name: "Jacken", produkte: [
        ["jacke", "Jacke", "🧥"], ["blazer", "Blazer", "🤵‍♀️"], ["mantel", "Mantel", "🧥"], ["strickjacke", "Strickjacke", "🧶"] ] },
      { name: "Wäsche", produkte: [
        ["unterwaesche", "Unterwäsche", "🩲"], ["bh", "BH", "👙"], ["socken", "Socken", "🧦"],
        ["schlafanzug", "Schlafanzug", "🌙"], ["bademode", "Bademode", "🩱"] ] },
      { name: "Sport", produkte: [
        ["sporttop", "Sport-Top", "🎽"], ["sportleggings", "Sport-Leggings", "🤸‍♀️"] ] },
      { name: "Schuhe & mehr", produkte: [
        ["schuhe", "Schuhe", "👟"], ["tasche", "Tasche", "👜"], ["schmuck", "Schmuck", "💍"],
        ["haarschmuck", "Haarschmuck", "🎀"], ["sonnenbrille", "Sonnenbrille", "🕶️"], ["muetze", "Mütze", "🧢"] ] },
      { name: "Wohnen", produkte: [
        ["kissen", "Kissenbezug", "🛋️"], ["bettwaesche", "Bettwäsche", "🛏️"], ["kerze", "Duftkerze", "🕯️"], ["vase", "Vase", "🏺"] ] }
    ]
  },
  {
    id: "bershka", name: "Bershka", gruss: "Dein nächster Look",
    adresse: "bershka.com", shop: "https://www.bershka.com/de/", suche: "https://www.bershka.com/de/q/",
    kategorien: [
      { name: "Oberteile", produkte: [
        ["tshirt", "T-Shirt", "👕"], ["croptop", "Crop-Top", "🎽"], ["body", "Body", "🩱"],
        ["bluse", "Bluse", "👚"], ["sweatshirt", "Sweatshirt", "🧥"], ["strick", "Strickpullover", "🧶"] ] },
      { name: "Jeans & Hosen", produkte: [
        ["jeans-weit", "Weite Jeans", "👖", "Baggy, Wide Leg"], ["jeans-eng", "Enge Jeans", "👖", "Skinny, Slim"],
        ["cargohose", "Cargohose", "🪖"], ["jogginghose", "Jogginghose", "🏃‍♀️"], ["shorts", "Shorts", "🩳"] ] },
      { name: "Kleider & Röcke", produkte: [ ["kleid", "Kleid", "👗"], ["rock", "Rock", "💃"], ["jumpsuit", "Jumpsuit", "🧍‍♀️"] ] },
      { name: "Jacken", produkte: [
        ["jacke", "Jacke", "🧥"], ["lederjacke", "Jacke in Lederoptik", "🏍️"], ["jeansjacke", "Jeansjacke", "🧥"], ["pufferjacke", "Pufferjacke", "❄️"] ] },
      { name: "Schuhe", produkte: [ ["sneaker", "Sneaker", "👟"], ["stiefel", "Stiefel", "👢"], ["sandalen", "Sandalen", "👡"] ] },
      { name: "Accessoires", produkte: [
        ["tasche", "Tasche", "👜"], ["schmuck", "Schmuck", "💍"], ["guertel", "Gürtel", "➰"],
        ["sonnenbrille", "Sonnenbrille", "🕶️"], ["muetze", "Mütze", "🧢"], ["parfum", "Parfum", "🌸"] ] }
    ]
  },
  {
    id: "newyorker", name: "New Yorker", gruss: "Was kommt in den Schrank?",
    adresse: "newyorker.de", shop: "https://www.newyorker.de/products/",
    kategorien: [
      { name: "Oberteile", produkte: [
        ["tshirt", "T-Shirt", "👕"], ["top", "Top", "🎽"], ["croptop", "Crop-Top", "🎽"], ["hemd", "Hemd", "👔"],
        ["hoodie", "Hoodie", "🧥"], ["pullover", "Pullover", "🧶"] ] },
      { name: "Hosen", produkte: [
        ["jeans", "Jeans", "👖"], ["cargohose", "Cargohose", "🪖"], ["leggings", "Leggings", "🦵"],
        ["jogginghose", "Jogginghose", "🏃‍♀️"], ["shorts", "Shorts", "🩳"] ] },
      { name: "Kleider & Röcke", produkte: [ ["kleid", "Kleid", "👗"], ["rock", "Rock", "💃"] ] },
      { name: "Jacken", produkte: [ ["jacke", "Jacke", "🧥"], ["winterjacke", "Winterjacke", "❄️"], ["jeansjacke", "Jeansjacke", "🧥"] ] },
      { name: "Wäsche", produkte: [
        ["unterwaesche", "Unterwäsche", "🩲"], ["bh", "BH", "👙"], ["socken", "Socken", "🧦"], ["bademode", "Bademode", "🩱"] ] },
      { name: "Accessoires", produkte: [
        ["tasche", "Tasche", "👜"], ["schmuck", "Schmuck", "💍"], ["guertel", "Gürtel", "➰"],
        ["cap", "Cap", "🧢"], ["sonnenbrille", "Sonnenbrille", "🕶️"], ["schal", "Schal", "🧣"] ] }
    ]
  },
  {
    id: "pandora", name: "Pandora", gruss: "Was soll funkeln?",
    adresse: "pandora.net", shop: "https://de.pandora.net/de/", suche: "https://de.pandora.net/de/search?q=",
    kategorien: [
      { name: "Charms", produkte: [
        ["charm", "Charm", "✨"], ["charm-anhaenger", "Charm-Anhänger", "🪩"], ["charm-buchstabe", "Buchstaben-Charm", "🔤"],
        ["charm-sternzeichen", "Sternzeichen-Charm", "♌"], ["charm-herz", "Herz-Charm", "💖"], ["clip", "Clip oder Zwischenelement", "🔗"] ] },
      { name: "Armbänder", produkte: [
        ["charm-armband", "Charm-Armband", "📿"], ["armreif", "Armreif", "⭕"], ["armband", "Armband", "📿"] ] },
      { name: "Ringe", produkte: [ ["ring", "Ring", "💍"], ["ring-stapel", "Stapelring", "💍"], ["ring-gravur", "Ring mit Gravur", "✍️"] ] },
      { name: "Ohrringe", produkte: [ ["ohrstecker", "Ohrstecker", "👂"], ["creolen", "Creolen", "➰"], ["ohrhaenger", "Ohrhänger", "💧"] ] },
      { name: "Ketten", produkte: [ ["kette", "Halskette", "📿"], ["anhaenger", "Kettenanhänger", "💎"] ] },
      { name: "Geschenke & Pflege", produkte: [
        ["geschenkset", "Geschenkset", "🎁"], ["gutschein", "Gutschein", "💌"], ["schmuckbox", "Schmuckkästchen", "🗃️"], ["pflege", "Schmuckpflege", "🧼"] ] }
    ]
  }
];
