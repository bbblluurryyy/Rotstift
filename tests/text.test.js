import test from 'node:test';
import assert from 'node:assert/strict';
import { verorte, ersetzeStelle, zerlege, uebungswoerter, klassenueberblick } from '../js/text.js';

const f = (stelle, davor = '', art = 'R', korrektur = 'x') => ({ stelle, davor, art, korrektur, erklaerung: '' });

test('findet ganze Wörter, nicht Wortteile', () => {
  const [r] = verorte('Ich weiß dass das Haus brennt', [f('das')]);
  assert.equal(r.von, 14);
});

test('nutzt die Wörter davor bei mehrfachen Stellen', () => {
  const text = 'dan ging er. Und dan kam sie.';
  assert.equal(verorte(text, [f('dan', 'Und')])[0].von, 17);
});

test('gleiche Stellen werden nacheinander vergeben', () => {
  const r = verorte('dan und dan und dan', [f('dan'), f('dan'), f('dan')]);
  assert.deepEqual(r.map((x) => x.von), [0, 8, 16]);
});

test('unauffindbare Fehler bleiben erhalten', () => {
  const r = verorte('Der Hund bellt', [f('Kaze'), f('Hund')]);
  assert.deepEqual(r.map((x) => x.von), [4, -1]);
});

test('eine Stelle am Textanfang gilt als gefunden', () => {
  assert.equal(verorte('ich gehe', [f('ich')])[0].von, 0);
});

test('Umlaute und Satzzeichen', () => {
  const r = verorte('Er lief über die straße.', [f('straße.', 'die', 'Z')]);
  assert.equal(r[0].von, 17);
});

test('zerlegte Stücke ergeben wieder den Text', () => {
  const text = 'Eines Tages gink Tom raus.\n\nEr sah ein Hund.';
  const teile = zerlege(text, verorte(text, [f('gink'), f('ein Hund', 'sah', 'Gr')]));
  assert.equal(teile.map((t) => t.text).join(''), text);
  assert.equal(teile.filter((t) => t.typ === 'fehler').length, 2);
});

test('Überblick zählt Kinder, nicht nur Fehler', () => {
  const a = (fehler, stufe) => ({ fehler, kriterien: [{ name: 'Aufbau', stufe }] });
  const u = klassenueberblick(
    [a([f('a', '', 'R', 'dann'), f('b', '', 'R', 'dann')], 2), a([f('a', '', 'R', 'dann')], 4)],
    ['Aufbau'],
  );
  assert.deepEqual(u.arten, [{ art: 'R', anzahl: 3, kinder: 2 }]);
  assert.deepEqual(u.woerter, [{ wort: 'dann', kinder: 2 }]);
  assert.equal(u.kriterien[0].schnitt, 3);
  assert.deepEqual(uebungswoerter([f('a', '', 'Z', '.')]), []);
});

test('ausgetauschte Lesart verschiebt spätere Fehler', () => {
  const text = 'Der Hud gink weg.';
  const vorher = verorte(text, [f('Hud'), f('gink')]);
  const r = ersetzeStelle(text, vorher, 4, 7, 'Hund');
  assert.equal(r.text, 'Der Hund gink weg.');
  assert.equal(r.fehler.length, 1);
  assert.equal(r.text.slice(r.fehler[0].von, r.fehler[0].bis), 'gink');
});
