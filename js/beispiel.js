// Erfundene Aufsätze, um die App ohne Schlüssel auszuprobieren.
import { verorte } from './text.js';

const f = (stelle, davor, korrektur, art, erklaerung) => ({ stelle, davor, korrektur, art, erklaerung });

const KRITERIEN = ['Spannender Höhepunkt', 'Roter Faden: Einleitung, Hauptteil, Schluss', 'Wörtliche Rede', 'Abwechslungsreiche Satzanfänge'];

const TEXTE = [
  {
    kuerzel: 'Mia',
    text: 'Der verschwundene Schlüssel\n\nAn einem regnerischen Nachmittag ging Lena mit irem Hund Bruno in den Wald. Dann hat Bruno plötzlich gebelt. Dann lief er zu einem alten baum. Lena rief: „Bruno, komm zurück!“ Aber er hörte nicht. Als sie näher kam sah sie etwas glitzern. Es war ein kleiner goldener Schlüssel! Lenas Herz klopfte ganz laut. Dann nahm sie den Schlüssel mit nach Hause. Am Abend las sie in der Zeitung das der Schlüssel dem Förster gehört. Sie brachte in zurück und bekam eine Tafel Schokolade.',
    unsicher: ['glitzern'],
    fehler: [
      f('irem', 'mit', 'ihrem', 'R', '„Ihr“ schreibt man mit h: ihr, ihre, ihrem.'),
      f('hat Bruno plötzlich gebelt', 'Dann', 'bellte Bruno plötzlich', 'Zf', 'Geschichten schreibst du in der Vergangenheit: Er bellte.'),
      f('baum', 'alten', 'Baum', 'R', 'Der Baum: Vor Namenwörter passt ein Artikel, also groß.'),
      f('kam', 'sie näher', 'kam,', 'Z', 'Nach dem Nebensatz mit „als“ steht ein Komma.'),
      f('Dann', 'laut.', 'Vorsichtig', 'W', '„Dann“ kommt oft vor. Ein anderer Satzanfang macht es spannender.'),
      f('Zeitung', 'in der', 'Zeitung,', 'Z', 'Vor „dass“ steht ein Komma.'),
      f('das', 'Zeitung', 'dass', 'R', 'Hier passt nicht „dieses“ oder „welches“, also dass mit ss.'),
      f('gehört', 'dem Förster', 'gehörte', 'Zf', 'Bleibe in der Vergangenheit.'),
      f('in', 'brachte', 'ihn', 'R', 'Wen brachte sie zurück? Ihn, mit h.'),
    ],
    stufen: [[4, 'Das Glitzern und „Lenas Herz klopfte ganz laut“ bauen echte Spannung auf.'], [3, 'Alle drei Teile sind da, der Schluss ist kurz.'], [2, 'Es gibt eine wörtliche Rede, am Höhepunkt würde eine zweite gut passen.'], [2, '„Dann“ steht dreimal am Satzanfang.']],
    lob: ['Du schreibst „Lenas Herz klopfte ganz laut“. Da spürt man richtig, wie aufgeregt sie ist!', 'Dein Anfang ist toll: Man weiß sofort, wer unterwegs ist und wo die Geschichte spielt.'],
    tipps: ['Beginne deine Sätze unterschiedlich. Statt „Dann“ kannst du „Plötzlich“, „Kurz darauf“ oder „Vorsichtig“ schreiben.', 'Lass Lena beim Finden des Schlüssels etwas sagen. Was ruft sie wohl?'],
    uebung: 'Suche in deinem Text alle Sätze, die mit „Dann“ anfangen. Schreibe zwei davon mit einem neuen Anfang auf.',
  },
  {
    kuerzel: 'Emil',
    text: 'Der Schlüssel im Wald\n\nTom war im Wald. Er hat ein Schlüssel gefunden. Der Schlüssel war gros und ferostet. Tom dachte das er zu einer Schatzkiste gehört. Er suchte überall und fand eine Höle. Da war eine Kiste drin. Er machte sie auf und da war ganz viel Gold. Tom war sehr glüklich.',
    unsicher: [],
    fehler: [
      f('ein', 'hat', 'einen', 'Gr', 'Wen oder was hat er gefunden? Einen Schlüssel.'),
      f('gros', 'war', 'groß', 'R', 'Langes o, dann ß: groß, größer.'),
      f('ferostet', 'und', 'verrostet', 'R', 'Die Vorsilbe ver- schreibt man mit v. Danach kommt „rostet“.'),
      f('dachte', 'Tom', 'dachte,', 'Z', 'Vor „dass“ steht ein Komma.'),
      f('das', 'dachte', 'dass', 'R', 'Hier passt nicht „dieses“, also dass mit ss.'),
      f('Höle', 'eine', 'Höhle', 'R', 'Die Höhle hat ein Dehnungs-h, wie hohl.'),
      f('glüklich', 'sehr', 'glücklich', 'R', 'Glück: Nach kurzem ü steht ck.'),
    ],
    stufen: [[2, 'Der Fund der Kiste wird nur in einem Satz erzählt.'], [3, 'Die Reihenfolge ist klar, die Einleitung ist sehr knapp.'], [1, 'Es kommt noch keine wörtliche Rede vor.'], [2, 'Viele Sätze beginnen mit „Er“ oder „Tom“.']],
    lob: ['Die Idee mit der Schatzkiste in der Höhle ist richtig spannend!', 'Man kann deiner Geschichte von Anfang bis Ende gut folgen.'],
    tipps: ['Erzähle die spannendste Stelle langsamer. Was hört, sieht und fühlt Tom, als er die Kiste öffnet?', 'Lass Tom etwas sagen. Setze es in Anführungszeichen.'],
    uebung: 'Schreibe drei Sätze zu dem Moment, in dem Tom die Kiste öffnet. In einem davon spricht Tom.',
  },
];

export function beispiel() {
  const id = crypto.randomUUID();
  const jetzt = Date.now();
  return {
    aufgabe: {
      id, erstellt: jetzt, titel: 'Beispiel: Der geheimnisvolle Schlüssel', art: 'Fantasiegeschichte', klasse: '4. Klasse',
      hinweis: 'Geübt haben wir Satzanfänge und wörtliche Rede.', kriterien: KRITERIEN,
    },
    aufsaetze: TEXTE.map((t, i) => ({
      id: crypto.randomUUID(), aufgabeId: id, erstellt: jetzt + i, status: 'bereit', fotos: [],
      kuerzel: t.kuerzel, text: t.text, unsicher: t.unsicher, lob: t.lob, tipps: t.tipps, uebung: t.uebung,
      fehler: verorte(t.text, t.fehler).map((x) => ({ ...x, id: crypto.randomUUID() })),
      kriterien: KRITERIEN.map((name, k) => ({ name, stufe: t.stufen[k][0], begruendung: t.stufen[k][1] })),
    })),
  };
}
