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

# Smart Money Zones – großes Bild

Pine-Script-Indikator (`smart_money_zones.pine`). Er sucht automatisch das **signifikante Hoch** und zieht von dort **wie ein Fibonacci nach unten** zum Start der Bewegung.

## Installieren

1. In TradingView unten den **Pine Editor** öffnen.
2. Inhalt von `smart_money_zones.pine` komplett hineinkopieren (vorhandenen Code ersetzen).
3. **Speichern**, dann **Zum Chart hinzufügen**.
4. Am besten im **Tages- oder Wochenchart** nutzen.

## So funktioniert es

| Schritt | Regel |
|---|---|
| **Major-Hoch** | höchstes Hoch im Fenster. Automatisch: Tag 500 Kerzen (≈ 2 Jahre), Woche 156 (3 Jahre), Monat 120 (10 Jahre), Intraday 400 |
| **Start** | tiefstes Tief vor diesem Hoch = Beginn der Rally |
| **Institutional Buy Zone** (türkis) | 61,8 % bis 78,6 % Rücksetzer vom Hoch |
| **Smart Money Zone** (amber) | 78,6 % bis 88,6 % Rücksetzer – Stop knapp darunter |
| Fib-Linien | 0 %, 38,2 %, 50 % (gestrichelt) und 100 % |
| Gescheitert | Schlusskurs unter der Smart Money Zone → Zone wird grau |
| Folgesetups (optional, „Anzahl Setups“ 2–3) | nach dem Rücksetzer das nächste Hoch, wieder runtergezogen bis zum Tief des Rücksetzers; nur wenn die Bewegung mindestens 30 % der Hauptbewegung groß ist |

Alle Grenzen (61,8 / 78,6 / 88,6 %), das Fenster und die Farben sind einstellbar. Ist das Fenster zu klein und nimmt er ein Zwischenhoch, das Fenster vergrößern. Für ein bestimmtes Hoch von Hand gibt es das **Smart Money Zone Tool** (oben).

Zusätzlich:

- **Discount/Premium:** standardmäßig aus. Hoch und Tief der letzten *n* Kerzen (Standard 120). Unter 50 % ist Discount, mit Linien bei 61,8 % und 78,6 %.
- **SMA 50 und 200 (Tag)** im Tageschart, **SMA 200 (Woche)** im Tages- und Wochenchart.

## Alarme

In TradingView **Alarm erstellen**, dann als Bedingung den Indikator „SMZ“ wählen. Die Alarme gelten für das jüngste gültige Setup:

- Kurs erreicht Institutional Buy Zone
- Kurs erreicht Smart Money Zone
- Schluss unter der Smart Money Zone (Setup gescheitert)

## Hinweis

Dies ist eine eigene Umsetzung des öffentlich beschriebenen Smart-Money-Zonen-Prinzips. Es ist **nicht** der Original-Indikator von Peter DiCarlo; dessen genaue Regeln stehen nur in seinen Kursen. Die Zonen gehen bis zum aktuellen Hoch mit: Macht der Kurs ein neues Hoch, rutschen die Zonen nach oben. Keine Anlageberatung.
