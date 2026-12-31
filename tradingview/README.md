# Smart-Money-Indikatoren für TradingView

Zwei Pine-Script-Indikatoren:

- `smart_money_zones.pine` – Institutional Buy Zone und Smart Money Zone (Boxen)
- `smart_money_bands.pine` – Smart Money Bands (grünes Trendband mit Glow)
- `smart_money_zone_tool.pine` – dieselben Zonen, aber **von Hand aufgezogen wie ein Fibonacci**

## Smart Money Zone Tool (zum Aufziehen)

1. Skript wie unten beschrieben hinzufügen. TradingView fragt dann nach zwei Punkten – **Reihenfolge egal**: einer aufs **signifikante Hoch**, einer auf den **Start der Bewegung**. Der höhere Punkt ist automatisch das Hoch.
2. Die Punkte rasten auf das Hoch bzw. Tief der Kerzen in der Nähe ein (±3 Kerzen, abschaltbar – dann zählt genau der Preis, an den du ziehst).
3. Vom Hoch wird wie ein Fibonacci runtergezogen: **Institutional Buy Zone** 61,8–78,6 %, **Smart Money Zone** 78,6–82,6 %, dazu Fib-Linien 0 / 38,2 / 50 / 100 %.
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

Nach Peter DiCarlos Lektion „Drawing Smart Money Zones On Any Chart“ (AFRM Woche):

| Schritt | Regel |
|---|---|
| **Swing High** | jüngstes bedeutendes Hoch: kein höheres Hoch in den 6 Monaten davor (Tag 125, Woche 26 Kerzen) |
| **Swing Low** | Tief direkt vor der letzten großen Welle zum Hoch – davor lag ein Rücksetzer von mindestens 30 % |
| Fib | vom Swing Low (1) zum Swing High (0) |
| **Institutional Buy Zone** (blau) | 0,618 bis 0,786 |
| **Smart Money Zone** (violett) | 0,786 bis 0,826 – Stop knapp darunter |
| Zonenbeginn | sobald der Kurs nach dem Swing Low über 0,618 schließt, dann nach rechts |
| **Frühere Setups** | die Swings davor bleiben als blasse Zonen stehen, bis das nächste Setup beginnt (Standard 2) |
| Jeder Anstieg | Jeder Anstieg zwischen Rücksetzern von mindestens 30 % bekommt seine Zone (Standard: die letzten 6). Intakte Zonen laufen bis zum rechten Rand, die jüngste intakte kräftig mit Fib-Linien und Alarmen. |
| Gescheitert | Schlusskurs unter der Smart Money Zone → Zone grau bis zum Bruch. Beispiel STRL: 281 → 1005 gescheitert; intakt sind 236 → 340 (IBZ 258–276) und 96 → 419 (IBZ 165–220) |

Nachgerechnet mit echten AFRM-Wochendaten: Swing 52,48 / 15,97 → IBZ 23,79–29,92 (DiCarlo: 23,75–29,82); Swing 100 / 32,32 → IBZ 46,80–58,17; Swing 82,53 / 22,25 → IBZ 35,15–45,28, SMZ 32,74–35,15.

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

## BX-Trender (`bx_trender.pine`)

Eigene Umsetzung des öffentlich beschriebenen B-Xtrender (IFTA Journal, Bharat Jhunjhunwala), den Peter DiCarlo auf Woche und Monat nutzt. Unteres Fenster:

| Teil | Berechnung | Bedeutung |
|---|---|---|
| Histogramm | RSI(15) von EMA(5) − EMA(20), minus 50 | über 0 Kaufdruck (grün), unter 0 Verkaufsdruck (rot); hell/dunkel = nimmt zu / lässt nach |
| Signallinie | T3-Glättung (Länge 5, Faktor 0,7) des Histogramms | grün steigend, rot fallend; Punkt = Wendepunkt |
| Langfristig (optional) | RSI(15) von EMA(20), minus 50 | großer Trend als blasse Balken |

Alarme: Kaufdruck beginnt / Verkaufsdruck beginnt / Signallinie dreht.
