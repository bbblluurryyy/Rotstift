// Fotos verkleinern, drehen und Namen schwärzen, alles auf dem Gerät.

const MAX_KANTE = 2400;

const alsJpeg = (leinwand) => new Promise((ok, fehler) =>
  leinwand.toBlob((b) => (b ? ok(b) : fehler(new Error('Foto konnte nicht gespeichert werden'))), 'image/jpeg', 0.86));

async function lade(blob) {
  const bild = new Image();
  bild.src = URL.createObjectURL(blob);
  try {
    await bild.decode();
  } finally {
    URL.revokeObjectURL(bild.src);
  }
  return bild;
}

export async function verkleinere(datei) {
  const bild = await lade(datei);
  const f = Math.min(1, MAX_KANTE / Math.max(bild.naturalWidth, bild.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(bild.naturalWidth * f);
  c.height = Math.round(bild.naturalHeight * f);
  c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
  return alsJpeg(c);
}

export async function drehe(blob) {
  const bild = await lade(blob);
  const c = document.createElement('canvas');
  c.width = bild.naturalHeight;
  c.height = bild.naturalWidth;
  const g = c.getContext('2d');
  g.translate(c.width, 0);
  g.rotate(Math.PI / 2);
  g.drawImage(bild, 0, 0);
  return alsJpeg(c);
}

/** Zeichenfläche, auf der man mit dem Finger Balken über Namen zieht. */
export async function schwaerzer(leinwand, blob) {
  const bild = await lade(blob);
  const balken = [];
  let zug = null;
  leinwand.width = bild.naturalWidth;
  leinwand.height = bild.naturalHeight;
  const g = leinwand.getContext('2d');

  const male = () => {
    g.drawImage(bild, 0, 0);
    g.fillStyle = '#16233f';
    for (const b of zug ? [...balken, zug] : balken) g.fillRect(b.x, b.y, b.b, b.h);
  };
  const punkt = (e) => {
    const r = leinwand.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * leinwand.width, y: ((e.clientY - r.top) / r.height) * leinwand.height };
  };
  let start;
  leinwand.onpointerdown = (e) => {
    leinwand.setPointerCapture(e.pointerId);
    start = punkt(e);
  };
  leinwand.onpointermove = (e) => {
    if (!start) return;
    const p = punkt(e);
    zug = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), b: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
    male();
  };
  leinwand.onpointerup = leinwand.onpointercancel = () => {
    if (zug && zug.b > 8 && zug.h > 8) balken.push(zug);
    start = zug = null;
    male();
  };
  male();
  return {
    zurueck() { balken.pop(); male(); },
    fertig: () => alsJpeg(leinwand),
  };
}
