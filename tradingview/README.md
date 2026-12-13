# Smart Money & Institutional Buy Zones (TradingView)

Pine-Script-Indikator (`smart_money_zones.pine`), der die Basis starker Bewegungen als Kauf- und Verkaufszonen einzeichnet.

## Installieren

1. In TradingView unten den **Pine Editor** öffnen.
2. Inhalt von `smart_money_zones.pine` komplett hineinkopieren (vorhandenen Code ersetzen).
3. **Speichern**, dann **Zum Chart hinzufügen**.
4. Am besten im **Tages- oder Wochenchart** nutzen.

## Stil (Einstellung „Darstellung → Stil“)

| Stil | Was erscheint |
|---|---|
| **DiCarlo-Zonen** (Standard) | wie in seinen Charts: dunkelblaue *Institutional Buy Zone*, direkt darunter die schmalere violette *Smart Money Zone*, ohne Rahmen, über die ganze Chartbreite, Beschriftung klein und mittig. Standardmäßig nur die jüngste aktive Kaufzone. |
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
| Basiskerze | letzte rote Kerze am Tief der Bewegung |
| **Institutional Buy Zone** (dunkelblau) | Hoch der Basiskerze bis Unterkante ihres Körpers |
| **Smart Money Zone** (violett) | Körper-Unterkante bis zum Tief der Bewegung – Stop knapp darunter |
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
