# Rotstift

**App öffnen: <https://bbblluurryyy.github.io/Rotstift/>** (großes R)

Web-App fürs iPhone, die Grundschullehrkräften beim Korrigieren handgeschriebener Übungsaufsätze hilft.

1. Aufsatz mit Bewertungskriterien anlegen, auf Wunsch aus einem PDF oder Foto eingelesen
2. Hefte nacheinander fotografieren, Namen auf dem Foto abdecken
3. Claude liest die Handschrift und markiert Rechtschreib-, Komma- und Grammatikfehler
4. Lehrkraft prüft die Vorschläge, passt die Rückmeldung an und druckt den Bogen

## Auf dem iPhone einrichten

1. Die Seite in Safari öffnen, Teilen, „Zum Home-Bildschirm“
2. Rotstift über das neue Symbol öffnen und erst dort unter Einstellungen den Schlüssel eintragen. Safari und die App auf dem Homescreen haben getrennte Speicher.

Der Schlüssel kommt von <https://platform.claude.com>. Dort eine Ausgabengrenze setzen.

## Datenschutz

- **Der Schlüssel gehört nie in dieses Repository.** Es ist öffentlich. Der Schlüssel liegt nur im Speicher des jeweiligen Geräts.
- Fotos, Texte und Namen liegen in der IndexedDB des Geräts. Es gibt keinen eigenen Server.
- Foto und Abschrift, ebenso eingelesene Bewertungsbögen, gehen zur Auswertung an die Claude API. Das Modell setzt eine Speicherung von 30 Tagen voraus. Eingetippte Namen werden nicht mitgeschickt.
- Der Einsatz mit echten Schülertexten sollte mit der Schulleitung geklärt sein.

## Entwicklung

Kein Build nötig, GitHub Pages liefert die Dateien direkt aus.

```sh
npm install
npm start        # http://localhost:8080
npm test
npm run vendor   # js/vendor/anthropic.js nach einem SDK-Update neu bauen
```

`js/ki.js` enthält Modell und Anweisungen, `js/text.js` die Zuordnung der Fehler zum Text. Kommt eine Datei hinzu, gehört sie in die Liste in `sw.js`.
