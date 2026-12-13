# Smart Money & Institutional Buy Zones (TradingView)

Pine-Script-Indikator (`smart_money_zones.pine`), der die Basis starker Bewegungen als Kauf- und Verkaufszonen einzeichnet.

## Installieren

1. In TradingView unten den **Pine Editor** öffnen.
2. Inhalt von `smart_money_zones.pine` komplett hineinkopieren (vorhandenen Code ersetzen).
3. **Speichern**, dann **Zum Chart hinzufügen**.
4. Am besten im **Tages- oder Wochenchart** nutzen.

## So funktioniert er

| Schritt | Regel |
|---|---|
| Swings | Pivot-Hochs/-Tiefs mit *Swing-Länge* Kerzen links und rechts |
| Strukturbruch (CHoS) | Schlusskurs über dem letzten Swing-Hoch |
| Starke Bewegung | vom tiefsten Punkt seit dem Swing-Hoch mindestens *X × ATR* (Standard 2×) |
| Basiskerze | letzte rote Kerze am Tief der Bewegung |
| **Institutional Buy Zone** (blau) | Hoch der Basiskerze bis Unterkante ihres Körpers |
| **Smart Money Zone** (violett) | Körper-Unterkante bis zum Tief der Bewegung – Stop knapp darunter |
| Ungültig | Schlusskurs unter der Smart Money Zone → Zone wird entfernt (oder grau) |
| Verkaufszonen | spiegelbildlich nach Bruch eines Swing-Tiefs |

Zusätzlich:

- **Discount/Premium:** Hoch und Tief der letzten *n* Kerzen (Standard 120). Unter 50 % ist Discount, mit Linien bei 61,8 % und 78,6 %.
- **SMA 50 und 200 (Tag)** im Tageschart, **SMA 200 (Woche)** im Tages- und Wochenchart.

## Alarme

In TradingView **Alarm erstellen**, dann als Bedingung den Indikator „SMZ“ wählen. Es gibt drei Alarme:

- Kurs erreicht die Institutional Buy Zone
- Kurs erreicht die Smart Money Zone
- Kurs erreicht eine Verkaufszone

## Hinweis

Dies ist eine eigene Umsetzung des öffentlich beschriebenen Smart-Money-Zonen-Prinzips. Es ist **nicht** der Original-Indikator von Peter DiCarlo; dessen genaue Regeln stehen nur in seinen Kursen. Die jüngste Zone erscheint erst, wenn der Strukturbruch bestätigt ist, also nach Beginn der Bewegung. Ältere Zonen ändern sich nicht mehr. Keine Anlageberatung.
