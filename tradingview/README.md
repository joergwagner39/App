# Smart-Money-Indikatoren für TradingView

Zwei Pine-Script-Indikatoren:

- `smart_money_zones.pine` – Institutional Buy Zone und Smart Money Zone (Boxen)
- `smart_money_bands.pine` – Smart Money Bands (grünes Trendband mit Glow)
- `smart_money_zone_tool.pine` – dieselben Zonen, aber **von Hand aufgezogen wie ein Fibonacci**

## Smart Money Zone Tool (zum Aufziehen)

1. Skript wie unten beschrieben hinzufügen. TradingView fragt dann nach zwei Klicks:
   **1. Klick** auf die Kerze am Tief der Bewegung, **2. Klick** auf die Kerze am Hoch.
2. Die Zonen erscheinen sofort: Institutional Buy Zone (Kerzenkörper der ganzen Bodenbildung rund um das Tief) und darunter die schmale Smart Money Zone (bis zum tiefsten Docht).
3. Die beiden **Ankerpunkte** sind als blaue Punkte „1“ (Tief) und „2“ (Hoch) mit gestrichelter Linie zu sehen – wie beim Fibonacci-Tool.
4. Verschieben: Indikator im Chart anklicken und die Anfasser an Tief bzw. Hoch ziehen – die Zonen rechnen sich neu.
5. Für eine zweite Zone (z. B. Woche und Tag) das Tool einfach ein zweites Mal hinzufügen.

Optional zeigt es Fibonacci 61,8 % und 78,6 % zwischen Tief und Hoch. Alarme: Kurs erreicht Institutional Buy Zone, Kurs erreicht Smart Money Zone, Schluss unter der Smart Money Zone.

Beide werden gleich installiert (siehe unten) und können zusammen auf einem Chart liegen.

## Smart Money Bands

| Element | Regel |
|---|---|
| Mittellinie | EMA 20 auf den Schlusskurs, noch einmal mit EMA 3 geglättet |
| Farbe | grün, wenn die Linie höher liegt als vor 6 Kerzen, sonst grau |
| Band | vier weich auslaufende Stufen bis 1,5 × ATR, oben etwas breiter |
| Alarme | Band dreht nach oben, Band dreht nach unten, Rücksetzer ins grüne Band |

Gedacht für den **Monats- und Wochenchart** („Long-Term Buy Zone“). Auf LMND im Monatschart liegt die Linie bei etwa 50, wie in seinem Chart. Seine Formel ist nicht öffentlich; dies ist eine eigene Nachbildung.

---

# Smart Money & Institutional Buy Zones

Pine-Script-Indikator (`smart_money_zones.pine`), der die Basis starker Bewegungen als Kauf- und Verkaufszonen einzeichnet.

## Installieren

1. In TradingView unten den **Pine Editor** öffnen.
2. Inhalt von `smart_money_zones.pine` komplett hineinkopieren (vorhandenen Code ersetzen).
3. **Speichern**, dann **Zum Chart hinzufügen**.
4. Am besten im **Tages- oder Wochenchart** nutzen.

## Stil (Einstellung „Darstellung → Stil“)

| Stil | Was erscheint |
|---|---|
| **DiCarlo-Zonen** (Standard) | breite türkise *Institutional Buy Zone* über die ganze Bodenbildung, darunter die schmale amberfarbene *Smart Money Zone*, über die ganze Chartbreite, mit Preisschildern rechts. Gezeigt wird die jüngste gültige Kaufzone. |
| Fibonacci-Linien | Golden Pocket, Hot Zone und Point of Control als Linien (siehe unten) |
| Beides | beides übereinander |

Tipp für die gleiche Optik: Wochenchart, schwarzer Hintergrund, grüne/rote Kerzen. Mehr Zonen, Verkaufszonen und die CHoS-Linie lassen sich in den Einstellungen wieder einschalten.

### Fibonacci-Linien

| Element | Regel |
|---|---|
| Großer Swing | höchstes Hoch der letzten *n* Kerzen (Standard 250) und das tiefste Tief davor |
| **Institutional Buying** (grün) | Golden Pocket: 61,8 % bis 78,6 % Rücksetzer des Swings |
| **Smart Money Zone** (orange) | „Hot Zone“: 78,6 % bis 82,6 % |
| **POC** (gelb, gestrichelt) | Point of Control: Preisstufe mit dem meisten Volumen im Fenster |

Die Linien werden nur gezeichnet, wenn das Tief vor dem Hoch liegt (Aufwärts-Swing). Farben, Linienstärke und Fenster sind einstellbar.

## DiCarlo-Zonen: so funktionieren sie

| Schritt | Regel |
|---|---|
| Swings | Pivot-Hochs/-Tiefs mit *Swing-Länge* Kerzen links und rechts |
| Strukturbruch (CHoS) | Schlusskurs über dem letzten Swing-Hoch |
| Starke Bewegung | vom tiefsten Punkt seit dem Swing-Hoch mindestens *X × ATR* (Standard 2×) |
| Bodenbildung | alle Kerzen rund um das Tief, die innerhalb von 1 × ATR über dem Tief schließen |
| **Institutional Buy Zone** (türkis) | oberster bis unterster Kerzenkörper der Bodenbildung |
| **Smart Money Zone** (amber) | unterster Körper bis zum tiefsten Docht (mind. 0,3 × ATR) – Stop knapp darunter |
| Ungültig | Schlusskurs unter der Smart Money Zone → Zone wird entfernt (oder grau) |
| Verkaufszonen | spiegelbildlich nach Bruch eines Swing-Tiefs |

Zusätzlich:

- **Discount/Premium:** standardmäßig aus. Hoch und Tief der letzten *n* Kerzen (Standard 120). Unter 50 % ist Discount, mit Linien bei 61,8 % und 78,6 %.
- **SMA 50 und 200 (Tag)** im Tageschart, **SMA 200 (Woche)** im Tages- und Wochenchart.

## Alarme

In TradingView **Alarm erstellen**, dann als Bedingung den Indikator „SMZ“ wählen. Es gibt fünf Alarme:

- Kurs erreicht Institutional Buying (61,8 %)
- Kurs erreicht Smart Money Zone (78,6 %)
- Kurs erreicht die Institutional Buy Zone (Box)
- Kurs erreicht die Smart Money Zone (Box)
- Kurs erreicht eine Verkaufszone

## Hinweis

Dies ist eine eigene Umsetzung des öffentlich beschriebenen Smart-Money-Zonen-Prinzips. Es ist **nicht** der Original-Indikator von Peter DiCarlo; dessen genaue Regeln und Optik stehen nur in seinen Kursen. Die Optik der DiCarlo-Zonen ist einem seiner veröffentlichten Charts ($SNDK, Wochenchart) nachempfunden. Die jüngste Zone erscheint erst, wenn der Strukturbruch bestätigt ist, also nach Beginn der Bewegung. Ältere Zonen ändern sich nicht mehr. Keine Anlageberatung.
