# Smart-Money-Indikatoren für TradingView

Zwei Pine-Script-Indikatoren:

- `smart_money_zones.pine` – Institutional Buy Zone und Smart Money Zone (Boxen)
- `smart_money_bands.pine` – Smart Money Bands (grünes Trendband mit Glow)
- `smart_money_zone_tool.pine` – dieselben Zonen, aber **von Hand aufgezogen wie ein Fibonacci**

## Smart Money Zone Tool (zum Aufziehen)

1. Skript wie unten beschrieben hinzufügen. TradingView fragt dann nach zwei Punkten – **Reihenfolge egal**: einer aufs **signifikante Hoch**, einer auf den **Start der Bewegung**. Der höhere Punkt ist automatisch das Hoch.
2. Die Punkte rasten auf das Hoch bzw. Tief der Kerzen in der Nähe ein (±3 Kerzen, abschaltbar – dann zählt genau der Preis, an den du ziehst).
3. Vom Hoch wird wie ein Fibonacci runtergezogen: **Institutional Buy Zone** 61,8–78,6 %, **Smart Money Zone** 78,6–88,6 %, dazu Fib-Linien 0 / 38,2 / 50 / 100 %.
4. **Verschieben:** Indikator im Chart anklicken (z. B. auf eine Zone) – an Hoch und Start erscheinen Anfasser, die du wie beim Fibonacci-Werkzeug frei ziehen kannst. Die Zonen rechnen sich sofort neu.
5. **Neu setzen:** in den Einstellungen des Indikators unter „Punkte“ Datum und Preis eintragen, oder das Tool entfernen und neu hinzufügen.
6. Schluss unter der Smart Money Zone → Setup gescheitert, Zone wird grau. Für ein zweites Setup das Tool einfach noch einmal hinzufügen.

Alarme: Kurs erreicht Institutional Buy Zone, Kurs erreicht Smart Money Zone, Schluss unter der Smart Money Zone.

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
| **Swing Low** | Tief direkt vor der letzten großen Welle zum Hoch: davor lag ein Rücksetzer von mindestens 25 % (einstellbar, 0 = tiefstes Tief im Fenster). So zeichnet DiCarlo Swing High und Swing Low (Lektion 4, AFRM Woche: 52,65 / 15,75) |
| **Institutional Buy Zone** (türkis) | 61,8 % bis 78,6 % Rücksetzer vom Hoch |
| **Smart Money Zone** (amber) | 78,6 % bis 88,6 % Rücksetzer – Stop knapp darunter |
| Fib-Linien | 0 %, 38,2 %, 50 % (gestrichelt) und 100 % |
| Gescheitert | Schlusskurs unter der Smart Money Zone → Zone verschwindet (grau anzeigen ist einstellbar) |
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
