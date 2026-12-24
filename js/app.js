import { db, einstellungen } from './db.js';
import { FEHLERARTEN, zerlege, ersetzeStelle, zaehleWoerter, klassenueberblick } from './text.js';
import { verkleinere, drehe, schwaerzer } from './foto.js';
import { schreibeBogen, alsDateien, STUFEN } from './bogen.js';
import { lies, liesKriterien, pruefe, pruefeSchluessel, KiFehler } from './ki.js';
import { beispiel } from './beispiel.js';

const app = document.getElementById('app');
const blatt = document.getElementById('blatt');
const $ = (wahl, in_ = app) => in_.querySelector(wahl);
const $$ = (wahl, in_ = app) => [...in_.querySelectorAll(wahl)];
const sicher = (s) => String(s ?? '').replace(/[&<>"']/g, (z) => `&#${z.charCodeAt(0)};`);
const zeilen = (s) => s.split('\n').map((z) => z.trim()).filter(Boolean);
const gehe = (pfad) => { location.hash = pfad; };
const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

const KRITERIEN = {
  Bildergeschichte: ['Alle Bilder sind beschrieben', 'Richtige Reihenfolge', 'Spannender Höhepunkt', 'Gefühle und wörtliche Rede', 'Abwechslungsreiche Satzanfänge'],
  Erlebniserzählung: ['Einleitung, Hauptteil, Schluss', 'Spannender Höhepunkt', 'Gefühle und Gedanken', 'Wörtliche Rede', 'Abwechslungsreiche Satzanfänge'],
  Fantasiegeschichte: ['Einleitung, Hauptteil, Schluss', 'Eigene, fantasievolle Ideen', 'Spannender Höhepunkt', 'Treffende Adjektive und Verben', 'Abwechslungsreiche Satzanfänge'],
  Reizwortgeschichte: ['Alle Reizwörter kommen sinnvoll vor', 'Einleitung, Hauptteil, Schluss', 'Spannender Höhepunkt', 'Wörtliche Rede', 'Abwechslungsreiche Satzanfänge'],
  Nacherzählung: ['Alles Wichtige ist enthalten', 'Richtige Reihenfolge', 'Eigene Worte', 'Durchgehend Vergangenheit'],
  Beschreibung: ['Genaue und vollständige Angaben', 'Sinnvolle Reihenfolge', 'Treffende Adjektive', 'Sachliche Sprache, Gegenwart'],
  Vorgangsbeschreibung: ['Material ist vollständig', 'Alle Schritte in richtiger Reihenfolge', 'Verständliche, genaue Sätze', 'Einheitliche Form und Gegenwart'],
  Brief: ['Ort, Datum, Anrede und Gruß', 'Passender Inhalt', 'Bezug auf den Empfänger', 'Freundliche, klare Sprache'],
  Sachtext: ['Wichtige Informationen sind enthalten', 'Sinnvolle Gliederung', 'Eigene Worte', 'Sachliche Sprache'],
};

const MAX_PDF = 15 * 1024 * 1024;

// ---------- Kleinteile ----------

let hinweisUhr;
function melde(text) {
  const h = document.getElementById('hinweis');
  h.textContent = text;
  h.classList.add('da');
  clearTimeout(hinweisUhr);
  hinweisUhr = setTimeout(() => h.classList.remove('da'), 3500);
}

function zeigeBlatt(html) {
  blatt.innerHTML = `<div class="blatt-innen" tabindex="-1" autofocus>${html}</div>`;
  blatt.showModal();
  $$('[data-zu]', blatt).forEach((k) => { k.onclick = () => blatt.close(); });
  return blatt;
}
blatt.addEventListener('click', (e) => { if (e.target === blatt) blatt.close(); });

function frageNach(titel, text, ja, tu) {
  zeigeBlatt(`<h2>${sicher(titel)}</h2><p>${sicher(text)}</p>
    <div class="knopfreihe"><button class="knopf still" data-zu>Abbrechen</button><button class="knopf gefahr" id="ja">${sicher(ja)}</button></div>`);
  $('#ja', blatt).onclick = async () => { blatt.close(); await tu(); };
}

const kopf = (titel, { zurueck, rechts = '' } = {}) => `<header class="kopf">
  ${zurueck ? `<a class="zurueck" href="#${zurueck}" aria-label="Zurück"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>` : ''}
  <h1>${sicher(titel)}</h1>${rechts}</header>`;

let bildUrls = [];
const bildUrl = (blob) => {
  const u = URL.createObjectURL(blob);
  bildUrls.push(u);
  return u;
};

// ---------- Warteschlange: lesen und prüfen im Hintergrund ----------

const inArbeit = new Set();
const PARALLEL = 2;
let wachhalter = null;

async function haltWach() {
  if (wachhalter || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try {
    wachhalter = await navigator.wakeLock.request('screen');
    wachhalter.addEventListener('release', () => { wachhalter = null; });
  } catch { /* Nicht erlaubt, etwa im Stromsparmodus. Geht auch ohne. */ }
}

async function arbeite() {
  if (inArbeit.size >= PARALLEL) return;
  const naechster = (await db.alleAufsaetze()).find((a) => a.status === 'wartet' && !inArbeit.has(a.id));
  if (!naechster) {
    if (!inArbeit.size) wachhalter?.release();
    return;
  }
  if (inArbeit.has(naechster.id) || inArbeit.size >= PARALLEL) return;
  inArbeit.add(naechster.id);
  haltWach();
  arbeite();
  try {
    await bearbeite(naechster);
  } finally {
    inArbeit.delete(naechster.id);
    aktualisiere(naechster);
    arbeite();
  }
}

/** Speichert Ergebnisse nur, wenn der Aufsatz inzwischen nicht gelöscht wurde. */
async function ergaenze(id, neu) {
  const aktuell = await db.aufsatz(id);
  if (!aktuell) return null;
  Object.assign(aktuell, neu);
  await db.speichereAufsatz(aktuell);
  return aktuell;
}

async function bearbeite(aufsatz) {
  try {
    if (!aufsatz.text) {
      aufsatz = await ergaenze(aufsatz.id, await lies(aufsatz.fotos));
      if (!aufsatz) return;
      aktualisiere(aufsatz);
    }
    const aufgabe = await db.aufgabe(aufsatz.aufgabeId);
    if (!aufgabe) return;
    await ergaenze(aufsatz.id, { ...(await pruefe(aufgabe, aufsatz)), status: 'bereit', meldung: '', versuche: 0 });
  } catch (e) {
    if (!(e instanceof KiFehler)) console.error(e);
    // iOS trennt Verbindungen, sobald der Bildschirm ausgeht. Dann von selbst weitermachen.
    const versuche = (aufsatz.versuche || 0) + 1;
    const nochmal = e.nochmal && navigator.onLine && versuche < 3;
    await ergaenze(aufsatz.id, { status: nochmal ? 'wartet' : 'fehler', versuche, meldung: e instanceof KiFehler ? e.message : 'Da ist etwas schiefgegangen.' });
  }
}

function aktualisiere(aufsatz) {
  const [, seite, id] = location.hash.split('/');
  if ((seite === 'aufgabe' && id === aufsatz.aufgabeId) || (seite === 'aufsatz' && id === aufsatz.id)) zeige();
}

async function stelleAn(aufsatz) {
  if (!einstellungen.schluessel) {
    melde('Bitte zuerst den Schlüssel eintragen.');
    gehe('/einstellungen');
    return false;
  }
  Object.assign(aufsatz, { status: 'wartet', meldung: '', versuche: 0 });
  await db.speichereAufsatz(aufsatz);
  arbeite();
  return true;
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') arbeite(); });
window.addEventListener('online', arbeite);

// ---------- Seiten ----------

const seiten = {
  async ''() {
    const [aufgaben, alle] = [await db.aufgaben(), await db.alleAufsaetze()];
    const installiert = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    app.innerHTML = `${kopf('Rotstift', { rechts: '<a class="rund" href="#/einstellungen" aria-label="Einstellungen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg></a>' })}
      <main>
        ${installiert ? '' : `<section class="karte tipp"><h2>Als App auf den Homescreen</h2>
          <p>In Safari unten auf Teilen tippen, dann „Zum Home-Bildschirm“. Öffne Rotstift danach immer über das Symbol. Dort liegen auch deine Aufsätze und der Schlüssel.</p></section>`}
        ${!einstellungen.schluessel && aufgaben.length ? '<a class="karte tipp" href="#/einstellungen"><h2>Schlüssel fehlt noch</h2><p>Damit Rotstift Fotos lesen kann, braucht es einmalig einen Schlüssel. Hier eintragen.</p></a>' : ''}
        ${aufgaben.map((a) => {
          const dazu = alle.filter((x) => x.aufgabeId === a.id);
          const fertig = dazu.filter((x) => x.status === 'fertig').length;
          return `<a class="heft" href="#/aufgabe/${a.id}"><span class="etikett"><strong>${sicher(a.titel)}</strong><span>${sicher(a.art)}, ${sicher(a.klasse)}</span>
            <span class="stand">${dazu.length ? `${fertig} von ${dazu.length} fertig` : 'Noch keine Aufsätze'}</span></span></a>`;
        }).join('')}
        ${aufgaben.length ? '' : `<section class="leer"><h2>Welchen Aufsatz habt ihr geschrieben?</h2>
          <p>Lege den Aufsatz mit seinen Bewertungskriterien an. Danach fotografierst du die Hefte.</p>
          <button class="knopf still" id="beispiel">Erst mit einem Beispiel ausprobieren</button></section>`}
      </main>
      <footer class="fuss"><a class="knopf" href="#/neu">Aufsatz anlegen</a></footer>`;
    const b = $('#beispiel');
    if (b) b.onclick = async () => {
      const { aufgabe, aufsaetze } = beispiel();
      await db.speichereAufgabe(aufgabe);
      for (const a of aufsaetze) await db.speichereAufsatz(a);
      gehe(`/aufgabe/${aufgabe.id}`);
    };
  },

  async neu(id) {
    const alt = id && (await db.aufgabe(id));
    const a = alt || { titel: '', art: 'Bildergeschichte', klasse: localStorage.getItem('klasse') || '3. Klasse', hinweis: '', kriterien: KRITERIEN.Bildergeschichte };
    const wahl = (werte, w) => werte.map((x) => `<option${x === w ? ' selected' : ''}>${sicher(x)}</option>`).join('');
    app.innerHTML = `${kopf(alt ? 'Aufsatz ändern' : 'Aufsatz anlegen', { zurueck: alt ? `/aufgabe/${id}` : '/' })}
      <main><form id="f">
        <label>Thema<input name="titel" required maxlength="90" value="${sicher(a.titel)}" placeholder="Zum Beispiel: Der verlorene Ball"></label>
        <div class="zwei"><label>Textsorte<select name="art">${wahl([...Object.keys(KRITERIEN), 'Anderer Text'], a.art)}</select></label>
        <label>Klasse<select name="klasse">${wahl(['2. Klasse', '3. Klasse', '4. Klasse'], a.klasse)}</select></label></div>
        <label>Bewertungskriterien <small>eins pro Zeile</small><textarea name="kriterien" rows="6" required>${sicher(a.kriterien.join('\n'))}</textarea></label>
        <div class="einlesen"><label class="knopf still dateiwahl"><span id="einlesen">Aus PDF oder Foto einlesen</span><input type="file" id="vorlage" accept="image/*,application/pdf" multiple></label>
        <p class="klein" id="gelesen" role="status">Zum Beispiel dein Bewertungsbogen oder eine Checkliste. Danach kannst du alles noch ändern.</p></div>
        <label>Was habt ihr geübt? <small>freiwillig</small><textarea name="hinweis" rows="3" placeholder="Zum Beispiel: Satzanfänge, wörtliche Rede. Kommas bei Aufzählungen kennen die Kinder schon.">${sicher(a.hinweis)}</textarea></label>
        ${alt ? '<button type="button" class="knopf text gefahr-text" id="weg">Aufsatz mit allen Texten löschen</button>' : ''}
      </form></main>
      <footer class="fuss"><button class="knopf" form="f">${alt ? 'Speichern' : 'Weiter zu den Fotos'}</button></footer>`;
    const f = $('#f');
    const istVorlage = () => Object.values(KRITERIEN).some((k) => k.join('\n') === f.kriterien.value.trim());
    f.art.onchange = () => {
      if ((istVorlage() || !f.kriterien.value.trim()) && KRITERIEN[f.art.value]) f.kriterien.value = KRITERIEN[f.art.value].join('\n');
    };
    $('#vorlage').onchange = async (e) => {
      const dateien = [...e.target.files];
      e.target.value = '';
      if (!dateien.length) return;
      // Nicht zu den Einstellungen springen, sonst wären die Eingaben weg.
      if (!einstellungen.schluessel) return melde('Dafür braucht es erst den Schlüssel in den Einstellungen.');
      const [wahlfeld, knopf, status] = [$('#vorlage'), $('.fuss .knopf'), $('#gelesen')];
      const zeigeStand = (laeuft, text) => {
        wahlfeld.disabled = knopf.disabled = f.kriterien.readOnly = laeuft;
        $('#einlesen').textContent = laeuft ? 'Kriterien werden gelesen …' : 'Aus PDF oder Foto einlesen';
        status.textContent = text;
      };
      zeigeStand(true, 'Lass Rotstift so lange geöffnet.');
      try {
        const istPdf = (d) => d.type === 'application/pdf' || /\.pdf$/i.test(d.name);
        const pdfs = dateien.filter(istPdf);
        if (pdfs.reduce((summe, d) => summe + d.size, 0) > MAX_PDF) throw new KiFehler('Das PDF ist zu groß. Bis 15 MB klappt es.');
        const fotos = [];
        for (const d of dateien.filter((x) => !istPdf(x))) {
          fotos.push(await verkleinere(d).catch(() => { throw new KiFehler('Dieses Bild lässt sich nicht öffnen.'); }));
        }
        const neu = await liesKriterien({ fotos, pdfs });
        if (!f.isConnected) return;
        const bisher = zeilen(f.kriterien.value);
        const eigene = bisher.length && !istVorlage();
        f.kriterien.value = (eigene ? [...new Set([...bisher, ...neu.kriterien])] : neu.kriterien).join('\n');
        f.kriterien.rows = Math.min(14, Math.max(6, zeilen(f.kriterien.value).length + 2));
        if (!f.titel.value.trim()) f.titel.value = neu.titel.slice(0, 90);
        if (!f.hinweis.value.trim()) f.hinweis.value = neu.hinweis;
        zeigeStand(false, `${mehrzahl(neu.kriterien.length, 'Kriterium', 'Kriterien')} gelesen${eigene ? ' und zu deinen dazugeschrieben' : ''}. Bitte kurz durchsehen.`);
      } catch (fehler) {
        if (!(fehler instanceof KiFehler)) console.error(fehler);
        if (f.isConnected) zeigeStand(false, fehler instanceof KiFehler ? fehler.message : 'Das hat nicht geklappt. Bitte noch einmal versuchen.');
      }
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      const kriterien = [...new Set(zeilen(f.kriterien.value))];
      if (!kriterien.length) return melde('Bitte mindestens ein Kriterium eintragen.');
      const neu = { id: id || crypto.randomUUID(), erstellt: a.erstellt || Date.now(), titel: f.titel.value.trim(), art: f.art.value, klasse: f.klasse.value, hinweis: f.hinweis.value.trim(), kriterien };
      localStorage.setItem('klasse', neu.klasse);
      await db.speichereAufgabe(neu);
      if (alt && kriterien.join('\n') !== alt.kriterien.join('\n')) melde('Neue Kriterien gelten ab dem nächsten Prüfen.');
      gehe(alt ? `/aufgabe/${neu.id}` : `/foto/${neu.id}`);
    };
    if (alt) $('#weg').onclick = () => frageNach('Alles löschen?', 'Fotos, Texte und Rückmeldungen zu diesem Aufsatz werden vom Gerät gelöscht.', 'Löschen', async () => {
      await db.loescheAufgabe(id);
      gehe('/');
    });
  },

  async aufgabe(id) {
    const a = await db.aufgabe(id);
    if (!a) return gehe('/');
    const liste = await db.aufsaetze(id);
    const ausgewertet = liste.filter((x) => ['bereit', 'fertig'].includes(x.status));
    const text = (x) => ({
      wartet: inArbeit.has(x.id) ? (x.text ? 'Wird geprüft …' : 'Handschrift wird gelesen …') : 'Wartet',
      bereit: `${mehrzahl(x.fehler?.length || 0, 'Markierung', 'Markierungen')}, bitte ansehen`,
      fertig: 'Fertig',
      fehler: 'Hat nicht geklappt',
    })[x.status];
    app.innerHTML = `${kopf(a.titel, { zurueck: '/', rechts: `<a class="textlink" href="#/neu/${id}">Ändern</a>` })}
      <main>
        ${ausgewertet.length > 1 ? `<a class="karte zeile" href="#/klasse/${id}"><strong>Überblick über die Klasse</strong><span>Häufige Fehler und was ihr üben könnt</span></a>` : ''}
        ${liste.length ? `<ul class="liste">${liste.map((x) => `<li><a href="#/aufsatz/${x.id}" class="${x.status}">
          <strong>${sicher(x.kuerzel || 'Ohne Namen')}</strong><span>${text(x)}</span></a></li>`).join('')}</ul>`
          : '<section class="leer"><h2>Jetzt die Hefte fotografieren</h2><p>Du kannst alle nacheinander aufnehmen. Rotstift liest und prüft sie währenddessen.</p></section>'}
      </main>
      <footer class="fuss"><a class="knopf" href="#/foto/${id}">Heft fotografieren</a></footer>`;
  },

  async foto(id) {
    const aufgabe = await db.aufgabe(id);
    if (!aufgabe) return gehe('/');
    let fotos = [];
    app.innerHTML = `${kopf('Heft fotografieren', { zurueck: `/aufgabe/${id}` })}
      <main><label>Name oder Kürzel <small>bleibt auf diesem Gerät</small><input id="kuerzel" maxlength="30" autocomplete="off" placeholder="Zum Beispiel: Mia"></label>
        <div id="fotos" class="fotos"></div>
        <label class="knopf still dateiwahl"><span id="mehr"></span><input type="file" id="datei" accept="image/*" multiple></label>
        <p class="klein">Am besten bei Tageslicht, gerade von oben und nur eine Seite pro Bild. Steht der Name auf der Seite, decke ihn ab, bevor das Foto verschickt wird.</p></main>
      <footer class="fuss"><button class="knopf" id="ab">Prüfen und nächstes Heft</button></footer>`;

    const male = () => {
      $('#mehr').textContent = fotos.length ? 'Weitere Seite aufnehmen' : 'Foto aufnehmen oder auswählen';
      $('#ab').disabled = !fotos.length;
      $('#fotos').innerHTML = fotos.map((f, i) => `<figure><img src="${bildUrl(f)}" alt="Seite ${i + 1}"><figcaption>
        <button data-schwarz="${i}">Name abdecken</button><button data-dreh="${i}">Drehen</button><button data-weg="${i}">Löschen</button></figcaption></figure>`).join('');
      $$('[data-weg]').forEach((k) => { k.onclick = () => { fotos.splice(+k.dataset.weg, 1); male(); }; });
      $$('[data-dreh]').forEach((k) => { k.onclick = async () => { k.disabled = true; fotos[+k.dataset.dreh] = await drehe(fotos[+k.dataset.dreh]); male(); }; });
      $$('[data-schwarz]').forEach((k) => { k.onclick = () => schwaerze(+k.dataset.schwarz); });
    };
    const schwaerze = async (i) => {
      zeigeBlatt(`<h2>Name abdecken</h2><p>Mit dem Finger über den Namen ziehen.</p><canvas class="schwaerzer"></canvas>
        <div class="knopfreihe"><button class="knopf still" id="undo">Rückgängig</button><button class="knopf" id="ok">Übernehmen</button></div>`);
      const s = await schwaerzer($('canvas', blatt), fotos[i]);
      $('#undo', blatt).onclick = () => s.zurueck();
      $('#ok', blatt).onclick = async () => { fotos[i] = await s.fertig(); blatt.close(); male(); };
    };
    $('#datei').onchange = async (e) => {
      const dateien = [...e.target.files];
      e.target.value = '';
      $('#mehr').textContent = 'Foto wird vorbereitet …';
      for (const d of dateien) {
        try { fotos.push(await verkleinere(d)); } catch { melde('Dieses Bild lässt sich nicht öffnen.'); }
      }
      male();
    };
    $('#ab').onclick = async () => {
      $('#ab').disabled = true;
      const aufsatz = { id: crypto.randomUUID(), aufgabeId: id, erstellt: Date.now(), kuerzel: $('#kuerzel').value.trim(), fotos, text: '', unsicher: [], fehler: [], kriterien: [], lob: [], tipps: [], uebung: '' };
      if (!(await stelleAn(aufsatz))) {
        await db.speichereAufsatz({ ...aufsatz, status: 'fehler', meldung: 'Es fehlt noch der Schlüssel.' });
        return;
      }
      melde(`${aufsatz.kuerzel || 'Aufsatz'} wird geprüft.`);
      fotos = [];
      $('#kuerzel').value = '';
      male();
      window.scrollTo(0, 0);
    };
    male();
  },

  async aufsatz(id, reiter = 'text') {
    const x = await db.aufsatz(id);
    if (!x) return gehe('/');
    const aufgabe = await db.aufgabe(x.aufgabeId);
    const oben = kopf(x.kuerzel || 'Ohne Namen', { zurueck: `/aufgabe/${x.aufgabeId}`, rechts: '<button class="textlink" id="mehr">Mehr</button>' });
    const fotos = x.fotos.map((f, i) => `<img src="${bildUrl(f)}" alt="Heftseite ${i + 1}">`).join('');

    if (x.status === 'wartet' || x.status === 'fehler') {
      app.innerHTML = `${oben}<main>${x.status === 'wartet'
        ? `<section class="leer"><div class="stift" aria-hidden="true"></div><h2>${x.text ? 'Der Text wird geprüft' : 'Die Handschrift wird gelesen'}</h2><p>Das kann ein paar Minuten dauern. Lass Rotstift solange geöffnet, du kannst schon das nächste Heft fotografieren.</p></section>`
        : `<section class="leer"><h2>Das hat nicht geklappt</h2><p>${sicher(x.meldung)}</p><button class="knopf" id="nochmal">Noch einmal versuchen</button></section>`}
        <div class="heftseiten">${fotos}</div></main>`;
      const n = $('#nochmal');
      if (n) n.onclick = async () => { if (await stelleAn(x)) zeige(); };
      $('#mehr').onclick = () => mehr(x);
      return;
    }

    const sichere = () => db.speichereAufsatz(x);
    const reiterLeiste = `<nav class="reiter">${[['text', 'Text'], ['kind', 'Rückmeldung']].map(([k, n]) => `<a href="#/aufsatz/${id}/${k}"${k === reiter ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;

    if (reiter === 'text') {
      const unsicher = new Set(x.unsicher.flatMap((u) => u.match(/[\p{L}\p{N}]+/gu) || []));
      const stuecke = zerlege(x.text, x.fehler);
      const ohneStelle = x.fehler.filter((f) => f.von === -1);
      const arten = Object.keys(FEHLERARTEN).map((k) => [k, x.fehler.filter((f) => f.art === k).length]).filter(([, n]) => n);
      app.innerHTML = `${oben}${reiterLeiste}<main>
        ${fotos ? `<details class="vergleich"${sessionStorage.getItem('foto') === 'zu' ? '' : ' open'}><summary>Heftseite <small>antippen zum Vergrößern</small></summary><div class="heftseiten">${fotos}</div></details>` : ''}
        <p class="bilanz">${mehrzahl(zaehleWoerter(x.text), 'Wort', 'Wörter')}${arten.map(([k, n]) => `<span title="${FEHLERARTEN[k]}"><b>${k}</b> ${n}</span>`).join('')}</p>
        <article class="lineatur" lang="de">${stuecke.map((s, i) => {
          if (s.typ === 'rest') return sicher(s.text);
          if (s.typ === 'fehler') return `<button class="fehler" data-i="${i}">${sicher(s.text)}<i>${s.fehler.art}</i></button>`;
          return `<span class="wort${unsicher.has(s.text) ? ' unsicher' : ''}" data-i="${i}">${sicher(s.text)}</span>`;
        }).join('')}</article>
        <p class="klein">${unsicher.size ? 'Gepunktet: war schwer zu lesen, bitte mit dem Heft vergleichen. ' : ''}Tippe auf eine Markierung, um sie zu prüfen, oder auf ein Wort, um selbst etwas anzustreichen.</p>
        ${ohneStelle.length ? `<section class="karte"><h2>Ohne genaue Stelle</h2>${ohneStelle.map((f) => `<p>„${sicher(f.stelle)}“ wird zu „${sicher(f.korrektur)}“ (${FEHLERARTEN[f.art]}) <button class="textlink" data-weg="${f.id}">Entfernen</button></p>`).join('')}</section>` : ''}
      </main><footer class="fuss"><a class="knopf" href="#/aufsatz/${id}/kind">Weiter zur Rückmeldung</a></footer>`;
      ordneRand();
      const v = $('.vergleich');
      if (v) v.ontoggle = () => sessionStorage.setItem('foto', v.open ? 'auf' : 'zu');
      $$('.vergleich img').forEach((b) => { b.onclick = () => b.classList.toggle('gross'); });
      $('.lineatur').onclick = (e) => {
        const el = e.target.closest('[data-i]');
        if (el) stelle(x, stuecke[+el.dataset.i], sichere);
      };
      $$('[data-weg]').forEach((k) => { k.onclick = async () => { x.fehler = x.fehler.filter((f) => f.id !== k.dataset.weg); await sichere(); zeige(); }; });
    } else {
      const feld = (name, titel, wert, r) => `<label>${titel}<textarea name="${name}" rows="${r}">${sicher(wert)}</textarea></label>`;
      app.innerHTML = `${oben}${reiterLeiste}<main>
        <section class="karte"><h2>Kriterien</h2>${x.kriterien.map((k, i) => `<div class="kriterium"><strong>${sicher(k.name)}</strong>
          <div class="stufen" role="group" aria-label="${sicher(k.name)}">${[1, 2, 3, 4].map((s) => `<button data-k="${i}" data-s="${s}" class="${s <= k.stufe ? 'voll' : ''}" aria-pressed="${s === k.stufe}" aria-label="${STUFEN[s]}"></button>`).join('')}<span>${STUFEN[k.stufe] || 'offen'}</span></div>
          ${k.begruendung ? `<p>${sicher(k.begruendung)}</p>` : ''}</div>`).join('')}</section>
        <form id="kind"><h2>Hallo${x.kuerzel ? ` ${sicher(x.kuerzel)}` : ''},</h2>
          ${feld('lob', 'Das ist dir gut gelungen', x.lob.join('\n\n'), 6)}
          ${feld('tipps', 'Daran kannst du noch arbeiten', x.tipps.join('\n\n'), 6)}
          ${feld('uebung', 'Probier mal das', x.uebung, 4)}</form>
      </main><footer class="fuss zweifach"><button class="knopf still" id="bogen">Drucken</button><button class="knopf" id="fertig">Fertig</button></footer>`;
      $$('[data-k]').forEach((b) => { b.onclick = async () => {
        x.kriterien[+b.dataset.k].stufe = +b.dataset.s;
        await sichere();
        const oben_ = scrollY;
        await zeige();
        scrollTo(0, oben_);
      }; });
      const f = $('#kind');
      const passeAn = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; };
      $$('textarea', f).forEach(passeAn);
      f.oninput = (e) => {
        x.lob = zeilen(f.lob.value);
        x.tipps = zeilen(f.tipps.value);
        x.uebung = f.uebung.value.trim();
        passeAn(e.target);
        sichere();
      };
      $('#bogen').onclick = () => teile(aufgabe, x);
      $('#fertig').onclick = async () => {
        x.status = 'fertig';
        await sichere();
        const naechster = (await db.aufsaetze(x.aufgabeId)).find((a) => a.status === 'bereit');
        melde(naechster ? `Fertig. Weiter mit ${naechster.kuerzel || 'dem nächsten Aufsatz'}.` : 'Fertig.');
        gehe(naechster ? `/aufsatz/${naechster.id}` : `/aufgabe/${x.aufgabeId}`);
      };
    }
    $('#mehr').onclick = () => mehr(x);
  },

  async klasse(id) {
    const a = await db.aufgabe(id);
    if (!a) return gehe('/');
    const liste = (await db.aufsaetze(id)).filter((x) => ['bereit', 'fertig'].includes(x.status));
    const u = klassenueberblick(liste, a.kriterien);
    app.innerHTML = `${kopf('Überblick', { zurueck: `/aufgabe/${id}` })}<main>
      <p class="klein">Aus ${mehrzahl(liste.length, 'geprüften Aufsatz', 'geprüften Aufsätzen')} zu „${sicher(a.titel)}“.</p>
      <section class="karte"><h2>Kriterien, schwächstes zuerst</h2>${u.kriterien.map((k) => `<div class="kriterium"><strong>${sicher(k.name)}</strong><meter min="0" max="4" value="${k.schnitt}">${k.schnitt}</meter><p>Im Schnitt ${k.schnitt.toLocaleString('de', { maximumFractionDigits: 1 })} von 4</p></div>`).join('')}</section>
      <section class="karte"><h2>Fehlerarten</h2>${u.arten.map((f) => `<p class="paar"><span>${FEHLERARTEN[f.art]}</span><span>${f.anzahl} bei ${mehrzahl(f.kinder, 'Kind', 'Kindern')}</span></p>`).join('') || '<p>Keine Fehler markiert.</p>'}</section>
      ${u.woerter.length ? `<section class="karte"><h2>Wörter zum Üben</h2><p class="woerter">${u.woerter.map((w) => `<span>${sicher(w.wort)}${w.kinder > 1 ? ` <b>${w.kinder}×</b>` : ''}</span>`).join('')}</p></section>` : ''}
      </main>`;
  },

  async einstellungen() {
    const da = einstellungen.schluessel;
    app.innerHTML = `${kopf('Einstellungen', { zurueck: '/' })}<main>
      <form id="f"><label>Schlüssel für Claude<input name="s" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${da ? 'Gespeichert. Zum Ändern neu eintragen' : 'sk-ant-…'}"></label>
        <button class="knopf">Prüfen und speichern</button>
        ${da ? '<button type="button" class="knopf text gefahr-text" id="weg">Schlüssel vom Gerät löschen</button>' : ''}</form>
      <section class="karte"><h2>So bekommst du einen Schlüssel</h2>
        <p>Auf platform.claude.com ein Konto anlegen, Guthaben aufladen und unter „API Keys“ einen Schlüssel erstellen. Dort lässt sich auch eine Obergrenze für die Ausgaben setzen.</p>
        <p class="paar"><span>Bisher auf diesem Gerät</span><span>etwa ${einstellungen.kosten.toLocaleString('de', { style: 'currency', currency: 'USD' })}</span></p></section>
      <section class="karte"><h2>Was wohin geht</h2>
        <p>Fotos, Texte und Namen liegen nur auf diesem iPhone. Zum Lesen und Prüfen gehen das Foto und der Text an Anthropic, den Anbieter von Claude. Dort können sie bis zu 30 Tage gespeichert werden.</p>
        <p>Der eingetippte Name wird nie mitgeschickt. Steht er auf dem Foto, decke ihn vorher ab. Ob du die App für Schülertexte einsetzen darfst, klärst du am besten mit der Schulleitung.</p></section>
      </main>`;
    $('#f').onsubmit = async (e) => {
      e.preventDefault();
      const s = e.target.s.value.trim();
      if (!s) return melde('Bitte den Schlüssel eintragen.');
      const k = $('#f .knopf');
      k.disabled = true;
      try {
        await pruefeSchluessel(s);
        einstellungen.schluessel = s;
        melde('Der Schlüssel funktioniert und ist gespeichert.');
        gehe('/');
      } catch (f) {
        melde(f.message);
        k.disabled = false;
      }
    };
    if (da) $('#weg').onclick = () => { einstellungen.schluessel = ''; zeige(); };
  },
};

/** Mehrere Kürzel in derselben Zeile stehen im Korrekturrand nebeneinander. */
function ordneRand() {
  const jeZeile = new Map();
  for (const i of $$('.lineatur .fehler i')) {
    i.dataset.art ??= i.textContent;
    i.textContent = i.dataset.art;
    const oben = Math.round(i.getBoundingClientRect().top / 20);
    const erstes = jeZeile.get(oben) || jeZeile.get(oben - 1) || jeZeile.get(oben + 1);
    if (!erstes) {
      jeZeile.set(oben, i);
      continue;
    }
    erstes.textContent += ` ${i.dataset.art}`;
    i.textContent = '';
  }
}
window.addEventListener('resize', ordneRand);

// ---------- Blätter zum Aufsatz ----------

/** Eine Markierung prüfen, ein Wort anstreichen oder eine falsche Lesart berichtigen. */
function stelle(x, s, sichere) {
  const f = s.fehler;
  zeigeBlatt(`<form id="s"><h2>${f ? FEHLERARTEN[f.art] : 'Wort'}</h2>
    <label>Gelesen<input name="gelesen" value="${sicher(s.text)}" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
    <label>Richtig ist<input name="korrektur" value="${sicher(f?.korrektur || '')}" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Nur ausfüllen, wenn es ein Fehler ist"></label>
    <fieldset class="arten"><legend>Fehlerart</legend>${Object.entries(FEHLERARTEN).map(([k, n]) => `<label><input type="radio" name="art" value="${k}"${k === (f?.art || 'R') ? ' checked' : ''}><span>${n}</span></label>`).join('')}</fieldset>
    ${f?.erklaerung ? `<p class="erklaerung">${sicher(f.erklaerung)}</p>` : ''}
    <div class="knopfreihe">${f ? '<button type="button" class="knopf still" id="kein">Kein Fehler</button>' : '<button type="button" class="knopf still" data-zu>Abbrechen</button>'}<button class="knopf">${f ? 'Stimmt so' : 'Speichern'}</button></div></form>`);
  const form = $('#s', blatt);
  const fertig = async () => {
    await sichere();
    blatt.close();
    const y = scrollY;
    await zeige();
    scrollTo(0, y);
  };
  if (f) $('#kein', blatt).onclick = () => { x.fehler = x.fehler.filter((e) => e.id !== f.id); fertig(); };
  form.onsubmit = (e) => {
    e.preventDefault();
    const gelesen = form.gelesen.value.trim() || s.text;
    const korrektur = form.korrektur.value.trim();
    const art = form.art.value;
    if (gelesen !== s.text) {
      Object.assign(x, ersetzeStelle(x.text, x.fehler, s.von, s.bis, gelesen));
      x.unsicher = x.unsicher.filter((u) => u !== s.text);
    } else {
      x.fehler = x.fehler.filter((g) => g.id !== f?.id);
    }
    if (korrektur && korrektur !== gelesen) {
      x.fehler.push({
        id: f?.id || crypto.randomUUID(), stelle: gelesen, korrektur, art, von: s.von, bis: s.von + gelesen.length,
        erklaerung: f && f.korrektur === korrektur && f.art === art ? f.erklaerung : '',
      });
      x.fehler.sort((a, b) => (a.von === -1) - (b.von === -1) || a.von - b.von);
    }
    fertig();
  };
}

function mehr(x) {
  zeigeBlatt(`<h2>${sicher(x.kuerzel || 'Ohne Namen')}</h2>
    <form id="n"><label>Name oder Kürzel<input name="k" maxlength="30" value="${sicher(x.kuerzel)}"></label><button class="knopf still">Namen speichern</button></form>
    ${x.text ? '<button class="knopf still" id="bearbeiten">Abschrift bearbeiten und neu prüfen</button>' : ''}
    ${x.fotos.length ? '<button class="knopf still" id="lesen">Foto noch einmal lesen</button>' : ''}
    <button class="knopf text gefahr-text" id="weg">Diesen Text löschen</button>
    <button class="knopf text" data-zu>Schließen</button>`);
  $('#n', blatt).onsubmit = async (e) => {
    e.preventDefault();
    await ergaenze(x.id, { kuerzel: e.target.k.value.trim() });
    blatt.close();
    zeige();
  };
  $('#weg', blatt).onclick = () => {
    blatt.close();
    frageNach('Text löschen?', 'Fotos, Abschrift und Rückmeldung werden vom Gerät gelöscht.', 'Löschen', async () => {
      await db.loescheAufsatz(x.id);
      gehe(`/aufgabe/${x.aufgabeId}`);
    });
  };
  const neu = async (aenderung) => {
    blatt.close();
    if (await stelleAn(Object.assign(x, aenderung))) zeige();
  };
  const l = $('#lesen', blatt);
  if (l) l.onclick = () => neu({ text: '', unsicher: [] });
  const b = $('#bearbeiten', blatt);
  if (b) b.onclick = () => {
    blatt.close();
    zeigeBlatt(`<h2>Abschrift bearbeiten</h2><p>Lass die Fehler des Kindes stehen. Beim Prüfen werden deine Änderungen an Markierungen und Rückmeldung ersetzt.</p>
      <textarea id="t" rows="12" autocapitalize="off" autocorrect="off" spellcheck="false">${sicher(x.text)}</textarea>
      <div class="knopfreihe"><button class="knopf still" data-zu>Abbrechen</button><button class="knopf" id="ok">Neu prüfen</button></div>`);
    $('#ok', blatt).onclick = () => {
      const text = $('#t', blatt).value.trim();
      if (text) neu({ text, unsicher: [] });
    };
  };
}

async function teile(aufgabe, x) {
  // Seiten erst erzeugen, dann ein eigener Tipp fürs Teilen: iOS verlangt dafür eine frische Berührung.
  const seiten_ = schreibeBogen(aufgabe, x);
  const dateien = await alsDateien(seiten_, `Rueckmeldung-${(x.kuerzel || 'Aufsatz').replace(/[^\p{L}\p{N}]+/gu, '-')}`);
  zeigeBlatt(`<h2>Rückmeldebogen</h2><div class="vorschau">${dateien.map((d, i) => `<img src="${bildUrl(d)}" alt="Seite ${i + 1}">`).join('')}</div>
    <p class="klein">Im nächsten Menü kannst du drucken, sichern oder verschicken.</p>
    <div class="knopfreihe"><button class="knopf still" data-zu>Schließen</button><button class="knopf" id="teilen">Drucken oder teilen</button></div>`);
  $('#teilen', blatt).onclick = async () => {
    if (navigator.canShare?.({ files: dateien })) {
      try { await navigator.share({ files: dateien }); } catch (e) { if (e.name !== 'AbortError') melde('Das Teilen hat nicht geklappt.'); }
      return;
    }
    for (const d of dateien) {
      const a = document.createElement('a');
      a.href = bildUrl(d);
      a.download = d.name;
      a.click();
    }
  };
}

// ---------- Start ----------

async function zeige() {
  const [, seite = '', ...rest] = location.hash.split('/');
  const alte = bildUrls;
  bildUrls = [];
  try {
    await (seiten[seite] || seiten[''])(...rest);
  } catch (e) {
    console.error(e);
    app.innerHTML = `${kopf('Rotstift', { zurueck: '/' })}<main><section class="leer"><h2>Diese Seite ließ sich nicht öffnen</h2><p>Bitte Rotstift schließen und neu starten.</p></section></main>`;
  }
  alte.forEach((u) => URL.revokeObjectURL(u));
}

window.addEventListener('hashchange', async () => {
  if (blatt.open) blatt.close();
  await zeige();
  scrollTo(0, 0);
});
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Offline-Start nicht verfügbar', e));
zeige();
arbeite();
