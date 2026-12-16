# Knautsch

Knautsch komprimiert, konvertiert und verkleinert Bilder direkt im Browser –
einzeln mit Vorher-Nachher-Vergleich oder im Stapel. Die Bilder verlassen den
Rechner dabei nicht: Der Container liefert nur statische Dateien aus, die
gesamte Verarbeitung läuft per WebAssembly im Browser.

Knautsch ist ein gepflegter Fork von
[Squoosh](https://github.com/GoogleChromeLabs/squoosh) (Google Chrome Labs,
Apache-2.0), dessen Entwicklung seit August 2024 ruht. Die Bedienung des
Editors ist unverändert, bestehende Squoosh-Anleitungen und -Lernvideos passen
also weiterhin.

## Was ist anders als bei Squoosh?

|                                      | Squoosh                                        | Knautsch                                     |
| ------------------------------------ | ---------------------------------------------- | -------------------------------------------- |
| Editor (Vergleich, Codecs, Optionen) | ✓                                              | ✓ unverändert                                |
| Stapelverarbeitung                   | –                                              | ✓ **Bulk-Modus** mit ZIP-Download            |
| Sprache                              | Englisch                                       | Deutsch und Englisch, umschaltbar            |
| Google Analytics                     | aktiv                                          | entfernt, keine externen Aufrufe             |
| Codecs                               | Stand 2021–2024                                | aktuelle Versionen, neu gebaut (siehe unten) |
| Build-Werkzeuge                      | Rollup 2, TypeScript 4.4, 91 `npm audit`-Funde | Rollup 4, TypeScript 5.9, 0 Funde            |
| Container                            | kein offizielles Image                         | nginx ohne Root, Port 8080, strenge Header   |
| Abhängigkeits-Updates                | –                                              | Dependabot (npm, Actions, Basis-Image)       |

Sichtbare Unterschiede in der Oberfläche: Name und Logo (ein neutraler
Platzhalter, per [Theme](#theme-eigenes-logo-farben-und-schriften) austauschbar),
der Link „Bulk compress“ und der Link „Licenses“ im Fuß. Die Startseite füllt
genau einen Bildschirm: Beispielbilder und Infotexte von Squoosh entfallen, es
wird nicht gescrollt. Das regelt das Theme; ein eigenes Theme kann es anders
halten.

## Sprache

Die Oberfläche gibt es auf Deutsch und Englisch. Auf der Startseite steht oben
links ein Umschalter „DE | EN“. Vorgabe ist die Sprache des Browsers, die Wahl
wird im Browser gemerkt. Im englischen Modus entspricht die Oberfläche
wortgleich Squoosh und damit vorhandenen Anleitungen und Lernvideos.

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
   - **Reduce palette** und **Compress**: dieselben Codecs und Optionen wie im
     Editor (MozJPEG, WebP, AVIF, JPEG XL, OxiPNG …).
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
- Es gibt keine Datenbank. Ein Volume und die Variable `KNAUTSCH_THEME` sind
  nur für eigene Themes nötig.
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

### Image selbst bauen

```sh
docker build -t knautsch .
# optional, für absolute URLs in den Seiten-Metadaten:
docker build --build-arg SITE_ORIGIN=https://bilder.example.com -t knautsch .
```

## Privacy

Knautsch sendet keine Bilder und keine Nutzungsdaten an einen Server. Es gibt
kein Tracking und keine Aufrufe fremder Adressen; die Content-Security-Policy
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

- Codecs und Bildoperationen sind aus aktuellen Upstream-Versionen neu gebaut
  (MozJPEG 4.1.5, libwebp 1.6.0, libavif 1.4.2 mit libaom 3.15.3, libjxl
  0.13.0, OxiPNG 10.2.1, resize 0.8.9, dazu aktuelle Stände von WebP 2 und
  QOI). Unverändert ist nur „Reduce palette“ (libimagequant 2.12.1): Neuere
  Versionen sind eine Neuentwicklung in Rust mit anderer Schnittstelle. Alle
  Module laufen in der Sandbox des Browsers und verarbeiten nur Bilder, die
  man selbst hineingibt.
- Die Content-Security-Policy muss `'unsafe-inline'` und `'unsafe-eval'` für
  Skripte erlauben (vorgerenderte Startseite, Emscripten-Bindings der Codecs).

## Lizenz

Apache License 2.0, siehe [LICENSE](LICENSE) und [NOTICE](NOTICE). Knautsch ist
ein unabhängiges Projekt und steht in keiner Verbindung zu Google.

Die mitgelieferten Codecs stehen unter eigenen Lizenzen, siehe
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Wichtig bei Weitergabe:
**libimagequant** („Reduce palette“) steht unter der **GPL-3.0-or-later**.
