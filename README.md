# Knautsch

Knautsch verkleinert und komprimiert Bilder direkt im Browser – einzeln mit
Vorher-Nachher-Vergleich oder im Stapel. Die Bilder verlassen den Rechner dabei
nicht: Der Container liefert nur statische Dateien aus, die gesamte
Verarbeitung läuft im Browser.

Knautsch ist aus [Squoosh](https://github.com/GoogleChromeLabs/squoosh) (Google
Chrome Labs, Apache-2.0) hervorgegangen, dessen Entwicklung seit August 2024
ruht, und bewusst auf das Nötige reduziert:

|                |                                                                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **Lesen**      | JPEG, PNG, HEIC/HEIF, TIFF, PSD, WebP, AVIF, JPEG XL, GIF, BMP, ICO, SVG, QOI – und was der jeweilige Browser zusätzlich kann |
| **Schreiben**  | JPEG, PNG und TIFF; PNG und TIFF wahlweise mit oder ohne Transparenz                                                          |
| **Bearbeiten** | Größe ändern, Kompressionsstufe, drehen – im Editor mit Live-Vorschau, im Bulk-Modus für viele Dateien                        |

HEIC/HEIF, das Format von iPhone-Fotos, liest Knautsch in jedem Browser mit
libheif; bei Serien- und Live-Fotos wird das Hauptbild genommen. Von
Photoshop-Dateien (PSD/PSB) wird das zusammengerechnete Bild gelesen, das
Photoshop mit „Kompatibilität maximieren“ speichert.

Beim Schreiben bleibt Transparenz in PNG und TIFF erhalten; mit der Option
„Keep transparency“ aus wird das Bild stattdessen auf Weiß gesetzt. JPEG kennt
keine Transparenz, dort werden transparente Bereiche immer weiß.

TIFF wird in den üblichen Varianten gelesen: mit und ohne Kompression (LZW,
Deflate, PackBits, JPEG, Fax), als Streifen oder Kacheln, RGB, Palette,
Graustufen, CMYK und YCbCr, 1 bis 32 Bit pro Kanal. Geschrieben wird TIFF mit
8 Bit pro Kanal, wahlweise verlustfrei mit Deflate komprimiert oder
unkomprimiert; Transparenz bleibt erhalten.

## Was ist anders als bei Squoosh?

|                       | Squoosh                                        | Knautsch                                   |
| --------------------- | ---------------------------------------------- | ------------------------------------------ |
| Ausgabeformate        | 10, teils experimentell                        | JPEG, PNG und TIFF                         |
| TIFF                  | –                                              | lesen und schreiben                        |
| Optionen              | viele Fachparameter je Codec                   | Qualität bzw. Aufwand, Größe               |
| „Reduce palette“      | ✓                                              | entfernt                                   |
| Stapelverarbeitung    | –                                              | ✓ **Bulk-Modus** mit ZIP-Download          |
| Sprache               | Englisch                                       | Deutsch und Englisch, umschaltbar          |
| Google Analytics      | aktiv                                          | entfernt, keine externen Aufrufe           |
| Codecs                | Stand 2021–2024                                | aktuelle Versionen, neu gebaut             |
| Build-Werkzeuge       | Rollup 2, TypeScript 4.4, 91 `npm audit`-Funde | Rollup 4, TypeScript 5.9, 0 Funde          |
| Container             | kein offizielles Image                         | nginx ohne Root, Port 8080, strenge Header |
| Abhängigkeits-Updates | –                                              | Dependabot (npm, Actions, Basis-Image)     |

Der Editor mit dem Vorher-Nachher-Schieber ist geblieben, sodass
Squoosh-Anleitungen im Grundsatz weiter passen; die dort gezeigten
zusätzlichen Formate und Fachoptionen gibt es nicht mehr. Die Startseite füllt
genau einen Bildschirm, ohne Beispielbilder und Infotexte. Name und Logo sind
ein neutraler Platzhalter und per
[Theme](#theme-eigenes-logo-farben-und-schriften) austauschbar.

## Sprache

Die Oberfläche gibt es auf Deutsch und Englisch. Auf der Startseite steht oben
links ein Umschalter „DE | EN“. Vorgabe ist die Sprache des Browsers, die Wahl
wird im Browser gemerkt.

Die Komponenten selbst sind englisch geschrieben. Die Übersetzung wird auf die
dargestellten Texte angewendet (`src/client/i18n`); eine weitere Sprache ist
eine Wörterbuch-Datei nach dem Muster von `de.ts`.

## Bulk-Modus

1. Auf der Startseite **mehrere Bilder gleichzeitig** ablegen oder auswählen –
   oder auf „Bulk compress“ klicken und dort Bilder bzw. einen ganzen Ordner
   hinzufügen.
2. Rechts einmal einstellen, was für alle Bilder gilt:
   - **Resize**: längste Seite, Breite, Höhe, in einen Rahmen einpassen oder
     Prozent. Das Seitenverhältnis bleibt erhalten; kleinere Bilder werden nur
     auf Wunsch vergrößert.
   - **Rotate**: alle Bilder um 90°, 180° oder 270° drehen.
   - **Compress**: JPEG, PNG oder TIFF mit denselben Optionen wie im Editor.
   - **Keep original if not smaller**: Hat ein Bild schon das Zielformat und
     wird nicht kleiner, bleibt die Originaldatei erhalten.
3. **Start** – die Bilder werden parallel verarbeitet. Pro Datei stehen Maße,
   Größe vorher/nachher und Ersparnis in der Liste.
4. **Download all as ZIP** oder einzelne Dateien herunterladen. Bei Ordnern
   bleibt die Unterordner-Struktur im ZIP erhalten.

Tipp: Einstellungen, die im Editor mit „Save side settings“ gespeichert wurden,
lassen sich im Bulk-Modus mit „Use saved editor settings“ übernehmen. So kann
man an einem Beispielbild die Qualität abstimmen und dann auf alle anwenden.

Grenzen: Das ZIP wird im Arbeitsspeicher des Browsers gebaut und ist auf 4 GB
und 65 535 Dateien begrenzt.

## Betrieb mit Docker

```sh
docker run -d --name knautsch -p 8080:8080 ghcr.io/joshlukas/knautsch:latest
```

Oder mit der mitgelieferten [compose.yaml](compose.yaml), die den Container
zusätzlich härtet (schreibgeschütztes Dateisystem, keine Capabilities):

```sh
docker compose up -d
```

Danach läuft Knautsch auf <http://localhost:8080>.

- Der Container läuft als unprivilegierter Benutzer (UID 101) und lauscht auf
  Port **8080**, nicht 80.
- Es gibt keine Datenbank. Volumes und Variablen sind nur für eigene Themes
  (`KNAUTSCH_THEME`, `/themes`) und die Statistik (`KNAUTSCH_STATS`, `/data`)
  nötig.
- `GET /healthz` antwortet mit `200 ok`; ein Docker-Healthcheck ist eingebaut.

### HTTPS

Browser schalten die schnellen Multi-Thread-Codecs (`SharedArrayBuffer`) und
den Offline-Modus nur auf `https://`-Adressen oder `localhost` frei. Über
`http://<IP>:8080` im Netzwerk funktioniert Knautsch trotzdem, rechnet dann
aber langsamer mit einem Thread. Für den Betrieb im Netz gehört daher ein
Reverse Proxy mit TLS davor (Traefik, Caddy, nginx Proxy Manager …). Der Proxy
darf die Header `Cross-Origin-Embedder-Policy` und
`Cross-Origin-Opener-Policy` des Containers nicht entfernen.

### Umstieg von einem Squoosh-Container

1. Im Compose-File bzw. Stack das Image durch
   `ghcr.io/joshlukas/knautsch:latest` ersetzen.
2. Den Container-Port prüfen: Knautsch lauscht auf **8080**. Lautete die
   Zuordnung bisher z. B. `"<host-port>:80"`, wird daraus
   `"<host-port>:8080"`; bei einem Reverse Proxy
   entsprechend den Ziel-Port anpassen.
3. Neu deployen (`docker compose pull && docker compose up -d`).
4. Squoosh hatte keine serverseitigen Daten, es muss nichts migriert werden.
   Im Browser gespeicherte Seiteneinstellungen bleiben erhalten, solange die
   Adresse dieselbe bleibt. Nach dem Wechsel einmal neu laden, damit der alte
   Offline-Cache ersetzt wird.

### Theme: eigenes Logo, Farben und Schriften

Logo, Icons, Farben und Schriften bilden ein Theme. Das Image bringt ein
neutrales Standard-Theme mit Platzhalter-Logo mit. Eigene Themes sind
ZIP-Dateien in einem Ordner auf dem Server; es können beliebig viele dort
liegen, aktiv ist immer genau eins.

**Umgeschaltet wird nur auf dem Server.** Die Web-Oberfläche hat dafür weder
eine Einstellung noch eine Schnittstelle, Besucher können das Theme also nicht
ändern. Der Themes-Ordner selbst ist über den Webserver nicht erreichbar.

Ein Theme `mein-theme.zip` enthält diese Dateien, direkt oder in einem
Unterordner:

| Datei               | Zweck                                                                                                     |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `theme.css`         | Farben und Schriften (CSS-Variablen, siehe Kommentare in der [Vorlage](src/copy/theme/theme.css))         |
| `logo.svg`          | Logo auf der Startseite, beliebiges Seitenverhältnis                                                      |
| `favicon.ico`       | Symbol im Browser-Tab                                                                                     |
| `icon.png`          | App-Icon, 1024 × 1024                                                                                     |
| `icon-maskable.png` | App-Icon mit Sicherheitsrand, 1024 × 1024                                                                 |
| optional            | Schriften (`.woff2`, `.woff`, `.ttf`, `.otf`) und Bilder, die `theme.css` per relativer Adresse einbindet |

Am einfachsten kopiert man `src/copy/theme/` als Ausgangspunkt und packt den
Ordner als ZIP. Andere Dateitypen im ZIP werden ignoriert, ein ZIP ohne die
fünf Pflichtdateien wird abgelehnt.

Den Ordner mit den ZIP-Dateien nach `/themes` mounten:

```yaml
services:
  knautsch:
    image: ghcr.io/joshlukas/knautsch:latest
    environment:
      KNAUTSCH_THEME: mein-theme # Vorgabe; ohne Angabe gilt das Standard-Theme
    volumes:
      - ./themes:/themes
```

Welches Theme aktiv ist, bestimmt in dieser Reihenfolge:

1. die Datei `active` im Themes-Ordner (eine Zeile mit dem Namen, also dem
   Dateinamen ohne `.zip`),
2. die Umgebungsvariable `KNAUTSCH_THEME`,
3. sonst das eingebaute Standard-Theme (Name `default`).

Umschalten im laufenden Betrieb, ohne Neustart:

```sh
docker exec knautsch knautsch-theme list           # vorhandene Themes, * = aktiv
docker exec knautsch knautsch-theme use mein-theme # umschalten
docker exec knautsch knautsch-theme use default    # zurück zum Standard
docker exec knautsch knautsch-theme status
```

`use` schreibt die Datei `active`; dafür muss der Themes-Ordner für den
Container beschreibbar sein (er läuft als UID 101). Genauso gut kann man die
Datei auf dem Server selbst ändern, etwa mit
`echo mein-theme > themes/active`. Der Container prüft den Ordner alle fünf
Sekunden und übernimmt eine geänderte Auswahl oder eine ausgetauschte
ZIP-Datei von selbst. Besucher sehen das neue Theme beim nächsten Laden der
Seite.

Zum Ausprobieren eines entpackten Themes ohne Container:

```sh
THEME_DIR=./mein-theme npm run serve
```

Der Ordner `themes-local/` in diesem Repository ist per `.gitignore`
ausgeschlossen und für private Themes gedacht. Marken, Logos und
Hausschriften gehören nicht ins Repository.

### Statistik: Dashboard unter `/stats/`

Auf Wunsch zählt der Container mit, wie die Instanz genutzt wird, und zeigt das
unter `/stats/` als Dashboard (Deutsch/Englisch, hell/dunkel, im Theme der
Instanz): Bilder pro Tag, Editor und Bulk-Modus, Aufrufe, eingesparte
Datenmenge, eingegangene und gespeicherte Formate, nicht lesbare Formate und
die Fehler der letzten 30 Tage mit Meldung.

Die Statistik ist **aus**, solange sie nicht eingeschaltet wird:

```yaml
environment:
  KNAUTSCH_STATS: 'on'
volumes:
  - ./data:/data # muss für UID 101 beschreibbar sein
```

- **Was gezählt wird:** je Seitenaufruf Sprache und Browser (z. B. „Chrome 131
  / Windows“); je gespeichertem Bild Modus, Ein- und Ausgabeformat, Dateigrößen,
  Bildmaße und Dauer; je Fehler Schritt, Format, Dateigröße, Browser und die
  Fehlermeldung.
- **Was nicht gezählt wird:** Dateinamen, Bildinhalte, IP-Adressen, Benutzer.
  Es gibt keine Cookies und keine Kennung, die Aufrufe einer Person verbindet.
  Die Bilder selbst bleiben wie bisher im Browser.
- **Wo es liegt:** als Textzeilen in `/data/events-JJJJ-MM.jsonl`, eine Datei je
  Monat. Löschen einer Datei löscht den Monat. Ohne beschreibbares Volume
  zählt der Container nur bis zum Neustart; das Dashboard weist darauf hin.
- **Wer es sieht:** jeder, der die Instanz erreicht. Soll das Dashboard nur
  bestimmten Personen offenstehen, `/stats/` und `/api/stats` im Reverse Proxy
  schützen.
- Technisch erledigt das ein kleines njs-Modul im nginx des Containers
  (`docker/knautsch-stats.mjs`): `POST /api/event` nimmt Zählereignisse an
  (begrenzte Größe und Rate, nur bekannte Felder), `GET /api/stats` liefert die
  Auswertung. Ein Theme kann das Dashboard über die `--stats-*`-Variablen in
  seiner `theme.css` einfärben (siehe `src/copy/stats/stats.css`).

### Image selbst bauen

```sh
docker build -t knautsch .
# optional, für absolute URLs in den Seiten-Metadaten:
docker build --build-arg SITE_ORIGIN=https://bilder.example.com -t knautsch .
```

## Privacy

Knautsch sendet keine Bilder an einen Server. Nutzungsdaten gehen nur an den
eigenen Server und nur, wenn dessen Betreiber die
[Statistik](#statistik-dashboard-unter-stats) eingeschaltet hat – anonyme
Zähler ohne Dateinamen, Bildinhalte oder IP-Adressen. Es gibt kein Tracking
und keine Aufrufe fremder Adressen; die Content-Security-Policy
des Containers erlaubt der Seite ausschließlich Verbindungen zur eigenen
Adresse. Im Browser werden nur die eigenen Einstellungen (`localStorage`) und
der Offline-Cache gespeichert.

## Entwicklung

Voraussetzung: Node.js 22 oder neuer (getestet mit 26).

```sh
npm ci
npm run build   # erzeugt build/
npm run serve   # Vorschau auf http://localhost:5000 mit den Headern des Containers
npm test        # Unit-Tests des Bulk-Modus
```

Aufbau:

- `src/client/lazy-app/Compress` – der Editor (von Squoosh übernommen)
- `src/client/lazy-app/Bulk` – der Bulk-Modus
- `src/features` – Codecs und Bildoperationen, `codecs/` – deren
  WebAssembly-Builds samt Build-Skripten
- `lib/` – die Rollup-Plugins des Builds
- `docker/nginx.conf` – Webserver-Konfiguration des Images

Die Codecs werden nicht bei jedem Build neu kompiliert, ihre
WebAssembly-Dateien liegen im Repository. Der Workflow „Build codecs“
(`.github/workflows/codecs.yml`) baut sie aus den in `codecs/*/Makefile`
festgelegten Versionen und lädt das Ergebnis als Artefakt hoch; lokal geht das
mit Docker über `codecs/build-cpp.sh` bzw. `codecs/build-rust.sh`.

## Bekannte Einschränkungen

- RAW-Formate von Kameras, PDF, EPS und JPEG 2000 werden nicht gelesen.
- Photoshop-Dateien nur mit 8 Bit pro Kanal und nur, wenn sie das
  zusammengerechnete Bild enthalten.
- CMYK-TIFFs werden ohne Farbprofil nach RGB umgerechnet; für die Ansicht und
  Weiterverarbeitung reicht das, farbverbindlich ist es nicht. Die
  Ausrichtungs-Angabe in TIFF-Dateien wird nicht ausgewertet.
- Ausgegeben wird immer mit 8 Bit pro Kanal in sRGB.
- Die Content-Security-Policy muss `'unsafe-inline'` und `'unsafe-eval'` für
  Skripte erlauben (vorgerenderte Startseite, Emscripten-Bindings der Codecs).

## Lizenz

Apache License 2.0, siehe [LICENSE](LICENSE) und [NOTICE](NOTICE). Knautsch ist
ein unabhängiges Projekt und steht in keiner Verbindung zu Google.

Die mitgelieferten Codecs und Bibliotheken stehen unter eigenen Lizenzen,
siehe [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Fast alle sind
freizügig (BSD, MIT, Apache-2.0, zlib). Die Ausnahme ist der HEIC-Decoder
**libheif** mit libde265 unter der **LGPL-3.0**: Er ist ein eigenes,
austauschbares Modul, sein Lizenztext wird mit ausgeliefert, und die Quellen
sind öffentlich. Eine GPL-Komponente ist nicht enthalten.
