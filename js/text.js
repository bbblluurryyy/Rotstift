// Reine Textfunktionen ohne Browser-Abhängigkeit (siehe tests/).

export const FEHLERARTEN = {
  R: 'Rechtschreibung',
  Z: 'Komma und Satzzeichen',
  Gr: 'Grammatik',
  Zf: 'Zeitform',
  A: 'Ausdruck',
  W: 'Wiederholung',
};

const istWortzeichen = (z) => z !== undefined && /[\p{L}\p{N}]/u.test(z);

/** Trifft die Stelle ganze Wörter, also „das“ nicht mitten in „dass“? */
function anWortgrenze(text, von, bis) {
  const links = istWortzeichen(text[von]) && istWortzeichen(text[von - 1]);
  const rechts = istWortzeichen(text[bis - 1]) && istWortzeichen(text[bis]);
  return !links && !rechts;
}

function alleTreffer(text, stelle) {
  const treffer = [];
  for (let i = text.indexOf(stelle); i !== -1; i = text.indexOf(stelle, i + 1)) {
    if (anWortgrenze(text, i, i + stelle.length)) treffer.push(i);
  }
  return treffer;
}

/**
 * Ordnet Fehlern ihre Position im Text zu. Kommt eine Stelle mehrmals vor,
 * entscheidet `davor` (die Wörter direkt vor der Stelle), sonst die Reihenfolge.
 * Nicht gefundene Fehler behalten von = -1, damit sie nicht still verschwinden.
 */
export function verorte(text, fehler) {
  const belegt = [];
  const frei = (von, bis) => belegt.every((b) => bis <= b.von || von >= b.bis);
  let zeiger = 0;

  return fehler
    .map((f) => {
      const stelle = (f.stelle || '').trim();
      const kandidaten = stelle
        ? alleTreffer(text, stelle).filter((i) => frei(i, i + stelle.length))
        : [];
      const davor = (f.davor || '').trim();
      const passend = davor ? kandidaten.find((i) => text.slice(0, i).trimEnd().endsWith(davor)) : undefined;
      const start = passend ?? kandidaten.find((i) => i >= zeiger) ?? kandidaten[0] ?? -1;
      const bis = start === -1 ? -1 : start + stelle.length;
      if (start !== -1) {
        belegt.push({ von: start, bis });
        zeiger = bis;
      }
      return { stelle, korrektur: f.korrektur, art: f.art, erklaerung: f.erklaerung, von: start, bis };
    })
    .sort((a, b) => (a.von === -1) - (b.von === -1) || a.von - b.von);
}

/**
 * Tauscht eine falsch gelesene Stelle aus und verschiebt alle Fehler dahinter.
 * Fehler auf der Stelle selbst fallen weg, sie beruhten auf der falschen Lesart.
 */
export function ersetzeStelle(text, fehler, von, bis, neu) {
  const versatz = neu.length - (bis - von);
  return {
    text: text.slice(0, von) + neu + text.slice(bis),
    fehler: fehler
      .filter((f) => f.von === -1 || f.bis <= von || f.von >= bis)
      .map((f) => (f.von >= bis ? { ...f, von: f.von + versatz, bis: f.bis + versatz } : f)),
  };
}

/** Zerlegt den Text in Stücke: Fehlerstellen, Wörter und alles dazwischen. */
export function zerlege(text, fehler) {
  const stuecke = [];
  const woerter = (von, bis) => {
    for (const m of text.slice(von, bis).matchAll(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu)) {
      const start = von + m.index;
      stuecke.push({
        typ: istWortzeichen(m[0][0]) ? 'wort' : 'rest',
        text: m[0],
        von: start,
        bis: start + m[0].length,
      });
    }
  };
  let pos = 0;
  for (const f of [...fehler].filter((x) => x.von >= 0).sort((a, b) => a.von - b.von)) {
    if (f.von < pos) continue;
    woerter(pos, f.von);
    stuecke.push({ typ: 'fehler', text: text.slice(f.von, f.bis), von: f.von, bis: f.bis, fehler: f });
    pos = f.bis;
  }
  woerter(pos, text.length);
  return stuecke;
}

export const zaehleWoerter = (text) => (text.match(/[\p{L}\p{N}]+/gu) || []).length;

/** Richtige Schreibweisen aller Rechtschreibfehler, ohne Doppelte. */
export function uebungswoerter(fehler) {
  return [...new Set(fehler.filter((f) => f.art === 'R' && f.korrektur).map((f) => f.korrektur.trim()))];
}

/** Auswertung über die ganze Klasse: Fehlerarten, häufige Wörter, Kriterien. */
export function klassenueberblick(aufsaetze, kriterien) {
  const arten = Object.fromEntries(Object.keys(FEHLERARTEN).map((k) => [k, { anzahl: 0, kinder: 0 }]));
  const woerter = new Map();
  for (const a of aufsaetze) {
    const gesehen = new Set();
    for (const f of a.fehler) {
      if (!arten[f.art]) continue;
      arten[f.art].anzahl++;
      gesehen.add(f.art);
    }
    for (const art of gesehen) arten[art].kinder++;
    for (const w of uebungswoerter(a.fehler)) woerter.set(w, (woerter.get(w) || 0) + 1);
  }
  return {
    arten: Object.entries(arten).map(([art, w]) => ({ art, ...w })).filter((w) => w.anzahl).sort((a, b) => b.kinder - a.kinder || b.anzahl - a.anzahl),
    woerter: [...woerter].map(([wort, kinder]) => ({ wort, kinder })).sort((a, b) => b.kinder - a.kinder || a.wort.localeCompare(b.wort, 'de')).slice(0, 15),
    kriterien: kriterien
      .map((name) => {
        const stufen = aufsaetze.flatMap((a) => a.kriterien.filter((k) => k.name === name).map((k) => k.stufe));
        return { name, schnitt: stufen.length ? stufen.reduce((s, x) => s + x, 0) / stufen.length : null, anzahl: stufen.length };
      })
      .filter((k) => k.anzahl)
      .sort((a, b) => a.schnitt - b.schnitt),
  };
}
