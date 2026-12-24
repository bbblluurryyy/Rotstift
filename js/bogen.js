// Rückmeldebogen als A4-Seiten (150 dpi) zum Drucken oder Verschicken.
import { uebungswoerter, zerlege } from './text.js';

const B = 1240, H = 1754, RAND = 110;
const TINTE = '#16233f', BLAU = '#2449a8', ROT = '#c4233b', GRAU = '#5b6780', LINIE = '#c9d6ec';
const SCHRIFT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
export const STUFEN = ['', 'noch üben', 'teilweise gelungen', 'gut gelungen', 'sehr gut gelungen'];

export function schreibeBogen(aufgabe, aufsatz) {
  const seiten = [];
  let g, y;

  const neueSeite = () => {
    const c = document.createElement('canvas');
    c.width = B;
    c.height = H;
    g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, B, H);
    g.textBaseline = 'alphabetic';
    seiten.push(c);
    y = RAND + 30;
  };
  const platz = (h) => { if (y + h > H - RAND) neueSeite(); };
  const stil = (groesse, farbe = TINTE, gewicht = 400) => {
    g.font = `${gewicht} ${groesse}px ${SCHRIFT}`;
    g.fillStyle = farbe;
  };
  const absatz = (text, { groesse = 30, farbe = TINTE, gewicht = 400, x = RAND, breite = B - RAND - x, abstand = 16 } = {}) => {
    const zh = groesse * 1.45;
    stil(groesse, farbe, gewicht);
    for (const teil of String(text).split('\n')) {
      let zeile = '';
      const raus = () => {
        platz(zh);
        stil(groesse, farbe, gewicht);
        g.fillText(zeile, x, y);
        y += zh;
      };
      for (const wort of teil.split(/\s+/)) {
        const versuch = zeile ? `${zeile} ${wort}` : wort;
        if (zeile && g.measureText(versuch).width > breite) {
          raus();
          zeile = wort;
        } else zeile = versuch;
      }
      raus();
    }
    y += abstand;
  };
  const titel = (text) => {
    platz(150);
    y += 26;
    absatz(text, { groesse: 34, farbe: BLAU, gewicht: 700, abstand: 6 });
  };
  const punkte = (liste) => {
    for (const eintrag of liste) {
      platz(50);
      g.fillStyle = BLAU;
      g.beginPath();
      g.arc(RAND + 9, y - 10, 6, 0, 7);
      g.fill();
      absatz(eintrag, { x: RAND + 38, abstand: 10 });
    }
  };

  neueSeite();
  absatz(aufgabe.titel, { groesse: 26, farbe: GRAU, abstand: 8 });
  y += 24;
  absatz(aufsatz.kuerzel ? `Hallo ${aufsatz.kuerzel},` : 'Hallo,', { groesse: 48, gewicht: 700, abstand: 0 });
  if (aufsatz.lob.length) { titel('Das ist dir gut gelungen'); punkte(aufsatz.lob); }
  if (aufsatz.tipps.length) { titel('Daran kannst du noch arbeiten'); punkte(aufsatz.tipps); }
  if (aufsatz.uebung) { titel('Probier mal das'); absatz(aufsatz.uebung); }

  const bewertet = aufsatz.kriterien.filter((k) => k.stufe);
  if (bewertet.length) {
    titel('Darauf haben wir geachtet');
    for (const k of bewertet) {
      platz(60);
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(B - RAND - 14 - (3 - i) * 40, y - 10, 13, 0, 7);
        g.lineWidth = 3;
        g.strokeStyle = g.fillStyle = BLAU;
        if (i < k.stufe) g.fill();
        g.stroke();
      }
      absatz(k.name, { breite: B - 2 * RAND - 200, abstand: 12 });
    }
  }
  const woerter = uebungswoerter(aufsatz.fehler).slice(0, 12);
  if (woerter.length) { titel('Deine Übungswörter'); absatz(woerter.join('   ·   ')); }

  zeichneText();
  return seiten;

  // Aufsatz auf Linien, Verbesserung über der Stelle, Kürzel im Korrekturrand.
  function zeichneText() {
    neueSeite();
    absatz('Dein Text', { groesse: 34, farbe: BLAU, gewicht: 700, abstand: 40 });
    const zh = 92, rechts = B - RAND - 130;
    let x = RAND, kuerzel = [];
    const zeileZu = () => {
      g.strokeStyle = LINIE;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(RAND, y + 12);
      g.lineTo(B - RAND, y + 12);
      g.stroke();
      stil(24, ROT, 700);
      g.fillText(kuerzel.join(' '), rechts + 24, y);
      kuerzel = [];
      x = RAND;
      y += zh;
      if (y > H - RAND) neueSeite();
    };
    for (const s of zerlege(aufsatz.text, aufsatz.fehler)) {
      const zeilen = s.typ === 'rest' ? s.text.split('\n') : [s.text];
      zeilen.forEach((t, i) => {
        if (i > 0 && (x > RAND || t)) zeileZu();
        if (x === RAND) t = t.replace(/^ +/, '');
        if (!t) return;
        stil(32);
        const w = g.measureText(t).width;
        stil(24, ROT, 600);
        const wk = s.fehler ? g.measureText(s.fehler.korrektur).width + 10 : 0;
        const breite = Math.max(w, wk);
        if (x > RAND && x + breite > rechts) {
          zeileZu();
          if (!t.trim()) return;
        }
        stil(32);
        g.fillText(t, x, y);
        if (s.fehler) {
          stil(24, ROT, 600);
          g.fillText(s.fehler.korrektur, x, y - 34);
          g.fillRect(x, y + 5, w, 4);
          kuerzel.push(s.fehler.art);
        }
        x += breite;
      });
    }
    if (x > RAND) zeileZu();
  }
}

export const alsDateien = (seiten, name) => Promise.all(seiten.map((c, i) => new Promise((ok) =>
  c.toBlob((b) => ok(new File([b], `${name}-${i + 1}.png`, { type: 'image/png' })), 'image/png'))));
