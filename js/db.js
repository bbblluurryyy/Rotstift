// Speicher auf dem Gerät. Nichts davon wird irgendwo hochgeladen.

let verbindung;
function oeffne() {
  verbindung ??= new Promise((ok, fehler) => {
    const anfrage = indexedDB.open('korrektur-app', 1);
    anfrage.onupgradeneeded = () => {
      anfrage.result.createObjectStore('aufgaben', { keyPath: 'id' });
      anfrage.result.createObjectStore('aufsaetze', { keyPath: 'id' }).createIndex('aufgabeId', 'aufgabeId');
    };
    anfrage.onsuccess = () => ok(anfrage.result);
    anfrage.onerror = () => fehler(anfrage.error);
  });
  return verbindung;
}

async function mit(speicher, modus, tu) {
  const db = await oeffne();
  return new Promise((ok, fehler) => {
    const tx = db.transaction(speicher, modus);
    const anfrage = tu(tx.objectStore(speicher));
    tx.oncomplete = () => ok(anfrage?.result);
    tx.onerror = tx.onabort = () => fehler(tx.error);
  });
}

const nachDatum = (liste) => liste.sort((a, b) => a.erstellt - b.erstellt);

export const db = {
  aufgaben: async () => nachDatum(await mit('aufgaben', 'readonly', (s) => s.getAll())).reverse(),
  aufgabe: (id) => mit('aufgaben', 'readonly', (s) => s.get(id)),
  speichereAufgabe: (a) => mit('aufgaben', 'readwrite', (s) => s.put(a)),
  aufsaetze: async (aufgabeId) =>
    nachDatum(await mit('aufsaetze', 'readonly', (s) => s.index('aufgabeId').getAll(aufgabeId))),
  alleAufsaetze: async () => nachDatum(await mit('aufsaetze', 'readonly', (s) => s.getAll())),
  aufsatz: (id) => mit('aufsaetze', 'readonly', (s) => s.get(id)),
  speichereAufsatz: (a) => mit('aufsaetze', 'readwrite', (s) => s.put(a)),
  loescheAufsatz: (id) => mit('aufsaetze', 'readwrite', (s) => s.delete(id)),
  async loescheAufgabe(id) {
    for (const a of await this.aufsaetze(id)) await this.loescheAufsatz(a.id);
    await mit('aufgaben', 'readwrite', (s) => s.delete(id));
  },
};

export const einstellungen = {
  get schluessel() { return localStorage.getItem('schluessel') || ''; },
  set schluessel(w) { w ? localStorage.setItem('schluessel', w) : localStorage.removeItem('schluessel'); },
  get kosten() { return Number(localStorage.getItem('kosten') || 0); },
  set kosten(w) { localStorage.setItem('kosten', String(w)); },
};
