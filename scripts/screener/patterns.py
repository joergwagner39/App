#!/usr/bin/env python3
"""Mustererkennung mit Wahrscheinlichkeiten für das Screener-Universum.

Für jede Aktie in data/screener/universe.json werden 10 Jahre Tageskurse
geladen. An jedem Handelstag wird geprüft, welche technischen Muster und
Unterstützungen auftreten – nur mit Daten, die an diesem Tag bekannt waren.
Danach wird gezählt, wie oft der Kurs 10 bzw. 20 Handelstage später höher lag.

Ausgabe: data/screener/patterns.json
  - base:       Basisrate (wie oft steigt eine Aktie im Universum überhaupt)
  - signals:    Trefferquote je Muster (Anzahl Fälle, % gestiegen, Ø-Rendite)
  - validation: Kontrolle der kombinierten Wahrscheinlichkeit auf Daten,
                die beim Zählen nicht verwendet wurden (letzte 30 % der Zeit)
  - stocks:     aktuelle Muster, Unterstützungen/Widerstände und die
                kombinierte Wahrscheinlichkeit je Aktie

Kombination mehrerer Muster: naive Bayes über Log-Odds, jede Trefferquote
zur Basisrate hin geschrumpft (wenige Fälle = wenig Gewicht) und bei mehreren
gleichzeitigen Mustern gedämpft, weil Muster oft zusammen auftreten.

Statistik aus der Vergangenheit, keine Prognose und keine Anlageberatung.

    python scripts/screener/patterns.py
"""

from __future__ import annotations

import json
import math
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run_screener import ROOT, UNIVERSE, fetch_chart  # noqa: E402

OUT = ROOT / "data" / "screener" / "patterns.json"

HORIZONS = (10, 20)
PIVOT_K = 5  # Kerzen links/rechts für Swing-Hochs/-Tiefs (bestätigt nach K Kerzen)
RECENT_DAYS = 5  # Muster der letzten 5 Handelstage gelten als „aktuell“
SHRINK = 40  # Schrumpfung zur Basisrate (in „Pseudo-Fällen“)
TRAIN_SHARE = 0.7

# key: (Bezeichnung, Gruppe, Richtung, Erklärung)
SIGNALS: dict[str, tuple[str, str, str, str]] = {
    # Kerzenmuster
    "hammer": ("Hammer", "Kerze", "bull", "Langer unterer Docht nach Rückgang: Käufer haben das Tief zurückgekauft."),
    "bull_engulf": ("Bullish Engulfing", "Kerze", "bull", "Grüne Kerze umschließt die rote Vortageskerze nach Rückgang."),
    "morning_star": ("Morning Star", "Kerze", "bull", "Drei-Kerzen-Umkehr: große rote, kleine, kräftige grüne Kerze."),
    "shooting_star": ("Shooting Star", "Kerze", "bear", "Langer oberer Docht nach Anstieg: Verkäufer drücken vom Hoch."),
    "bear_engulf": ("Bearish Engulfing", "Kerze", "bear", "Rote Kerze umschließt die grüne Vortageskerze nach Anstieg."),
    "evening_star": ("Evening Star", "Kerze", "bear", "Drei-Kerzen-Umkehr nach oben: große grüne, kleine, kräftige rote Kerze."),
    # Chartmuster
    "double_bottom": ("Doppelboden (Ausbruch)", "Chart", "bull", "Zwei ähnliche Tiefs, Schluss über der Nackenlinie dazwischen."),
    "inv_hs": ("Inverse Schulter-Kopf-Schulter", "Chart", "bull", "Drei Tiefs, das mittlere am tiefsten, Ausbruch über die Nackenlinie."),
    "range_break_up": ("Ausbruch aus Seitwärtsphase", "Chart", "bull", "Schluss über dem Hoch einer engen 20-Tage-Spanne."),
    "bull_flag": ("Bullische Flagge", "Chart", "bull", "Starker Anstieg, kurze flache Pause, Ausbruch nach oben."),
    "high_52w": ("Neues 52-Wochen-Hoch", "Chart", "bull", "Erster Schluss über dem höchsten Kurs der letzten 12 Monate."),
    "double_top": ("Doppeltop (Bruch)", "Chart", "bear", "Zwei ähnliche Hochs, Schluss unter der Nackenlinie dazwischen."),
    "hs_top": ("Schulter-Kopf-Schulter", "Chart", "bear", "Drei Hochs, das mittlere am höchsten, Bruch der Nackenlinie."),
    "range_break_down": ("Bruch aus Seitwärtsphase", "Chart", "bear", "Schluss unter dem Tief einer engen 20-Tage-Spanne."),
    "bear_flag": ("Bärische Flagge", "Chart", "bear", "Starker Abverkauf, kurze flache Erholung, Bruch nach unten."),
    "low_52w": ("Neues 52-Wochen-Tief", "Chart", "bear", "Erster Schluss unter dem tiefsten Kurs der letzten 12 Monate."),
    # Unterstützung / Widerstand
    "at_support": ("Am Unterstützungsbereich", "Niveau", "bull", "Kurs testet ein Niveau, an dem er mindestens 3-mal gedreht hat."),
    "at_sma50": ("Test SMA 50 Tage", "Niveau", "bull", "Tief berührt den 50-Tage-Durchschnitt, Schluss darüber."),
    "at_sma200": ("Test SMA 200 Tage", "Niveau", "bull", "Tief berührt den 200-Tage-Durchschnitt, Schluss darüber."),
    "at_sma200w": ("Test SMA 200 Wochen", "Niveau", "bull", "Tief berührt den 200-Wochen-Durchschnitt, Schluss darüber."),
    "at_fib618": ("Test Fibonacci 61,8 %", "Niveau", "bull", "Rücksetzer auf 61,8 % der letzten Aufwärtswelle."),
    "at_poc": ("Test Point of Control", "Niveau", "bull", "Kurs am Preis mit dem meisten Volumen der letzten 12 Monate."),
    "in_smz": ("In Smart Money Zone", "Niveau", "bull", "Kurs läuft in eine Institutional Buy Zone (Bodenbildung vor starkem Anstieg)."),
    "at_resistance": ("Am Widerstand", "Niveau", "bear", "Kurs testet ein Niveau, an dem er mindestens 3-mal nach unten gedreht hat."),
    # Momentum
    "rsi_oversold": ("RSI unter 30", "Momentum", "bull", "RSI(14) fällt unter 30: stark überverkauft."),
    "bull_div": ("Bullische RSI-Divergenz", "Momentum", "bull", "Tieferes Kurstief, aber höheres RSI-Tief: Abgabedruck lässt nach."),
    "golden_cross": ("Golden Cross", "Momentum", "bull", "SMA 50 kreuzt den SMA 200 von unten."),
    "rsi_overbought": ("RSI über 70", "Momentum", "bear", "RSI(14) steigt über 70: stark überkauft."),
    "bear_div": ("Bärische RSI-Divergenz", "Momentum", "bear", "Höheres Kurshoch, aber tieferes RSI-Hoch: Kaufdruck lässt nach."),
    "death_cross": ("Death Cross", "Momentum", "bear", "SMA 50 kreuzt den SMA 200 von oben."),
    # Trend (Zustand, nicht Ereignis)
    "trend_up": ("Aufwärtstrend", "Trend", "bull", "Kurs über steigendem 200-Tage-Durchschnitt."),
    "trend_down": ("Abwärtstrend", "Trend", "bear", "Kurs unter fallendem 200-Tage-Durchschnitt."),
}
STATE_SIGNALS = {"trend_up", "trend_down"}


# ── Indikatoren ─────────────────────────────────────────────────────────────


def sma(values: list[float], n: int) -> list[float | None]:
    out: list[float | None] = [None] * len(values)
    s = 0.0
    for i, v in enumerate(values):
        s += v
        if i >= n:
            s -= values[i - n]
        if i >= n - 1:
            out[i] = s / n
    return out


def rsi(closes: list[float], n: int = 14) -> list[float | None]:
    out: list[float | None] = [None] * len(closes)
    if len(closes) <= n:
        return out
    gains = losses = 0.0
    for i in range(1, n + 1):
        d = closes[i] - closes[i - 1]
        gains += max(d, 0)
        losses += max(-d, 0)
    ag, al = gains / n, losses / n
    out[n] = 100 - 100 / (1 + ag / al) if al else 100.0
    for i in range(n + 1, len(closes)):
        d = closes[i] - closes[i - 1]
        ag = (ag * (n - 1) + max(d, 0)) / n
        al = (al * (n - 1) + max(-d, 0)) / n
        out[i] = 100 - 100 / (1 + ag / al) if al else 100.0
    return out


def atr(h: list[float], l: list[float], c: list[float], n: int = 14) -> list[float | None]:
    out: list[float | None] = [None] * len(c)
    trs = [h[0] - l[0]] + [max(h[i] - l[i], abs(h[i] - c[i - 1]), abs(l[i] - c[i - 1])) for i in range(1, len(c))]
    if len(c) < n:
        return out
    a = sum(trs[:n]) / n
    out[n - 1] = a
    for i in range(n, len(c)):
        a = (a * (n - 1) + trs[i]) / n
        out[i] = a
    return out


def weekly_sma200(dates: list[int], closes: list[float]) -> list[float | None]:
    """SMA über 200 Wochenschlüsse, an jedem Tag mit dem bisherigen Wochenschluss."""
    out: list[float | None] = [None] * len(closes)
    done: list[float] = []
    s = 0.0  # Summe der letzten 199 abgeschlossenen Wochen
    week = None
    for i, (t, c) in enumerate(zip(dates, closes)):
        y, w, _ = datetime.fromtimestamp(t, timezone.utc).isocalendar()
        if week is not None and (y, w) != week:
            done.append(closes[i - 1])
            s += closes[i - 1]
            if len(done) > 199:
                s -= done[-200]
        week = (y, w)
        if len(done) >= 199:
            out[i] = (s + c) / 200
    return out


def clusters(points: list[float], tol: float = 0.015) -> list[tuple[float, int]]:
    """Fasst Preise innerhalb ±tol zu Niveaus zusammen: [(Niveau, Anzahl)]."""
    out: list[list[float]] = []
    for p in sorted(points):
        if out and p <= out[-1][0] * (1 + tol):
            out[-1].append(p)
            out[-1][0] = sum(out[-1][1:]) / (len(out[-1]) - 1)
        else:
            out.append([p, p])
    return [(c[0], len(c) - 1) for c in out]


def poc(h: list[float], l: list[float], v: list[float], a: int, b: int, rows: int = 50) -> float | None:
    hi, lo = max(h[a : b + 1]), min(l[a : b + 1])
    if hi <= lo:
        return None
    step = (hi - lo) / rows
    vols = [0.0] * rows
    for i in range(a, b + 1):
        x = min(rows - 1, int((l[i] - lo) / step))
        y = min(rows - 1, int((h[i] - lo) / step))
        share = v[i] / (y - x + 1)
        for k in range(x, y + 1):
            vols[k] += share
    k = vols.index(max(vols))
    return lo + (k + 0.5) * step


# ── Signale je Aktie ────────────────────────────────────────────────────────


def analyse(bars: dict) -> dict:
    """Berechnet für jeden Tag die Signale (Ereignisse) und den aktuellen Stand."""
    T, O, H, L, C, V = bars["t"], bars["o"], bars["h"], bars["l"], bars["c"], bars["v"]
    n = len(C)
    s50, s200 = sma(C, 50), sma(C, 200)
    s200w = weekly_sma200(T, C)
    r = rsi(C)
    a = atr(H, L, C)
    K = PIVOT_K

    piv_hi = [False] * n
    piv_lo = [False] * n
    for i in range(K, n - K):
        if all(H[i] > H[i - k] for k in range(1, K + 1)) and all(H[i] >= H[i + k] for k in range(1, K + 1)):
            piv_hi[i] = True
        if all(L[i] < L[i - k] for k in range(1, K + 1)) and all(L[i] <= L[i + k] for k in range(1, K + 1)):
            piv_lo[i] = True

    lows: list[int] = []  # bestätigte Swing-Tiefs (Index)
    highs: list[int] = []
    events: list[set[str]] = [set() for _ in range(n)]
    active_prev: set[str] = set()  # Niveau-Zustände am Vortag (für „erster Tag“)
    poc_val: float | None = None

    # Smart Money Zones (vereinfacht wie im TradingView-Indikator)
    last_high = last_high_bar = None
    high_broken = True
    zones: list[dict] = []

    for t in range(n):
        ev = events[t]
        # Pivots, die jetzt bestätigt sind
        j = t - K
        if j >= K:
            if piv_hi[j]:
                highs.append(j)
                last_high, last_high_bar, high_broken = H[j], j, False
            if piv_lo[j]:
                lows.append(j)
        if t < 30 or a[t] is None:
            continue
        at = a[t]
        o, h, l, c = O[t], H[t], L[t], C[t]
        body, rng = abs(c - o), max(h - l, 1e-9)
        upper, lower = h - max(o, c), min(o, c) - l
        declined = C[t - 1] < C[t - 6]
        rose = C[t - 1] > C[t - 6]

        # Kerzen
        if declined and lower >= 2 * body and upper <= 0.25 * rng and body >= 0.05 * rng:
            ev.add("hammer")
        if rose and upper >= 2 * body and lower <= 0.25 * rng and body >= 0.05 * rng:
            ev.add("shooting_star")
        pb = abs(C[t - 1] - O[t - 1])
        if declined and C[t - 1] < O[t - 1] and c > o and o <= C[t - 1] and c >= O[t - 1] and body > pb:
            ev.add("bull_engulf")
        if rose and C[t - 1] > O[t - 1] and c < o and o >= C[t - 1] and c <= O[t - 1] and body > pb:
            ev.add("bear_engulf")
        b2, b1 = C[t - 2] - O[t - 2], abs(C[t - 1] - O[t - 1])
        if C[t - 3] < C[t - 8] and b2 <= -0.6 * at and b1 <= 0.3 * at and c > o and c >= (O[t - 2] + C[t - 2]) / 2:
            ev.add("morning_star")
        if C[t - 3] > C[t - 8] and b2 >= 0.6 * at and b1 <= 0.3 * at and c < o and c <= (O[t - 2] + C[t - 2]) / 2:
            ev.add("evening_star")

        # Doppelboden / Doppeltop
        if len(lows) >= 2:
            i1, i2 = lows[-2], lows[-1]
            l1, l2 = L[i1], L[i2]
            if 10 <= i2 - i1 <= 120 and abs(l2 - l1) / l1 <= 0.03 and t - i2 <= 40:
                neck = max(H[i1 : i2 + 1])
                if neck >= 1.06 * min(l1, l2) and c > neck >= C[t - 1]:
                    ev.add("double_bottom")
        if len(highs) >= 2:
            i1, i2 = highs[-2], highs[-1]
            h1, h2 = H[i1], H[i2]
            if 10 <= i2 - i1 <= 120 and abs(h2 - h1) / h1 <= 0.03 and t - i2 <= 40:
                neck = min(L[i1 : i2 + 1])
                if neck <= 0.94 * max(h1, h2) and c < neck <= C[t - 1]:
                    ev.add("double_top")
        # Schulter-Kopf-Schulter
        if len(lows) >= 3:
            ia, ib, ic = lows[-3], lows[-2], lows[-1]
            A, B, Cc = L[ia], L[ib], L[ic]
            if ic - ia <= 150 and B < 0.97 * A and B < 0.97 * Cc and abs(A - Cc) / A <= 0.06 and t - ic <= 40:
                neck = (max(H[ia : ib + 1]) + max(H[ib : ic + 1])) / 2
                if c > neck >= C[t - 1]:
                    ev.add("inv_hs")
        if len(highs) >= 3:
            ia, ib, ic = highs[-3], highs[-2], highs[-1]
            A, B, Cc = H[ia], H[ib], H[ic]
            if ic - ia <= 150 and B > 1.03 * A and B > 1.03 * Cc and abs(A - Cc) / A <= 0.06 and t - ic <= 40:
                neck = (min(L[ia : ib + 1]) + min(L[ib : ic + 1])) / 2
                if c < neck <= C[t - 1]:
                    ev.add("hs_top")

        # Seitwärtsphase
        hh, ll = max(H[t - 20 : t]), min(L[t - 20 : t])
        if (hh - ll) / ll <= 0.12:
            if c > hh and C[t - 1] <= hh:
                ev.add("range_break_up")
            if c < ll and C[t - 1] >= ll:
                ev.add("range_break_down")

        # Flaggen
        if t >= 26:
            top, plow = C[t - 8], min(L[t - 25 : t - 7])
            fh, fl = max(H[t - 7 : t]), min(L[t - 7 : t])
            if top >= 1.15 * plow and fh <= top * 1.03 and fl >= top - 0.5 * (top - plow) and c > fh and C[t - 1] <= fh:
                ev.add("bull_flag")
            bot, phigh = C[t - 8], max(H[t - 25 : t - 7])
            if bot <= 0.87 * phigh and fl >= bot * 0.97 and fh <= bot + 0.5 * (phigh - bot) and c < fl and C[t - 1] >= fl:
                ev.add("bear_flag")

        # 52 Wochen
        if t >= 252:
            h52, l52 = max(H[t - 252 : t]), min(L[t - 252 : t])
            if c > h52 and C[t - 1] <= h52 and max(C[t - 20 : t]) <= h52:
                ev.add("high_52w")
            if c < l52 and C[t - 1] >= l52 and min(C[t - 20 : t]) >= l52:
                ev.add("low_52w")

        # Niveaus (Zustände; als Ereignis zählt der erste Tag)
        state: set[str] = set()
        for key, m, tol in (("at_sma50", s50[t], 0.01), ("at_sma200", s200[t], 0.015), ("at_sma200w", s200w[t], 0.02)):
            if m and l <= m * (1 + tol) and c >= m * (1 - tol / 2) and C[t - 1] > m:
                state.add(key)
        if t >= 260:
            hi_i = t - 251 + H[t - 251 : t + 1].index(max(H[t - 251 : t + 1]))
            if hi_i > t - 240:
                lo_from = max(0, hi_i - 252)
                lo_v = min(L[lo_from : hi_i + 1])
                if H[hi_i] >= lo_v * 1.15:
                    f618 = H[hi_i] - 0.618 * (H[hi_i] - lo_v)
                    if l <= f618 * 1.01 and c >= f618 * 0.99:
                        state.add("at_fib618")
            if t % 5 == 0 or poc_val is None:
                poc_val = poc(H, L, V, t - 251, t)
            if poc_val and l <= poc_val * 1.01 and c >= poc_val * 0.99 and C[t - 1] > poc_val:
                state.add("at_poc")
        piv_prices = [L[i] for i in lows if i >= t - 500] + [H[i] for i in highs if i >= t - 500]
        for lvl, cnt in clusters(piv_prices):
            if cnt < 3:
                continue
            if lvl < C[t - 1] and l <= lvl * 1.01 and c >= lvl * 0.995:
                state.add("at_support")
            if lvl > C[t - 1] and h >= lvl * 0.99 and c <= lvl * 1.005:
                state.add("at_resistance")
        for key in state - active_prev:
            ev.add(key)
        active_prev = state

        # Smart Money Zones
        if not high_broken and last_high is not None and c > last_high:
            high_broken = True
            lo_i = min(range(last_high_bar, t + 1), key=lambda i: L[i])
            if c - L[lo_i] >= 2 * at:
                lim = L[lo_i] + at
                s_, e_ = lo_i, lo_i
                while s_ > max(lo_i - 10, 0) and C[s_ - 1] <= lim and O[s_ - 1] <= lim:
                    s_ -= 1
                while e_ < min(lo_i + 10, t - 1) and C[e_ + 1] <= lim:
                    e_ += 1
                top_z = max(max(O[i], C[i]) for i in range(s_, e_ + 1))
                zones.append({"top": top_z, "floor": min(L[lo_i], min(min(O[i], C[i]) for i in range(s_, e_ + 1)) - 0.3 * at), "t": t})
        for z in zones:
            if not z.get("dead") and t > z["t"]:
                if c < z["floor"]:
                    z["dead"] = True
                elif l <= z["top"] < L[t - 1]:
                    ev.add("in_smz")

        # Momentum
        if r[t] is not None and r[t - 1] is not None:
            if r[t] < 30 <= r[t - 1]:
                ev.add("rsi_oversold")
            if r[t] > 70 >= r[t - 1]:
                ev.add("rsi_overbought")
        if j >= K and piv_lo[j] and len(lows) >= 2:
            p = lows[-2]
            if j - p <= 60 and L[j] < L[p] and r[j] and r[p] and r[j] > r[p] and r[j] < 40:
                ev.add("bull_div")
        if j >= K and piv_hi[j] and len(highs) >= 2:
            p = highs[-2]
            if j - p <= 60 and H[j] > H[p] and r[j] and r[p] and r[j] < r[p] and r[j] > 60:
                ev.add("bear_div")
        if s50[t] and s200[t] and s50[t - 1] and s200[t - 1]:
            if s50[t] > s200[t] and s50[t - 1] <= s200[t - 1]:
                ev.add("golden_cross")
            if s50[t] < s200[t] and s50[t - 1] >= s200[t - 1]:
                ev.add("death_cross")

        # Trend (Zustand)
        if s200[t] and t >= 20 and s200[t - 20]:
            if c > s200[t] and s200[t] > s200[t - 20]:
                ev.add("trend_up")
            elif c < s200[t] and s200[t] < s200[t - 20]:
                ev.add("trend_down")

    # Aktuelle Unterstützungen und Widerstände
    price = C[-1]
    levels: list[dict] = []
    piv_prices = [L[i] for i in lows if i >= n - 500] + [H[i] for i in highs if i >= n - 500]
    for lvl, cnt in clusters(piv_prices):
        if cnt >= 2:
            levels.append({"price": lvl, "label": f"Swing-Niveau ({cnt}× gedreht)", "strength": cnt})
    for name, val in (("SMA 50 Tage", s50[-1]), ("SMA 200 Tage", s200[-1]), ("SMA 200 Wochen", s200w[-1])):
        if val:
            levels.append({"price": val, "label": name, "strength": 3})
    if n >= 252:
        pv = poc(H, L, V, n - 252, n - 1)
        if pv:
            levels.append({"price": pv, "label": "Point of Control (1 J.)", "strength": 3})
        hi_i = n - 252 + H[n - 252 :].index(max(H[n - 252 :]))
        lo_v = min(L[max(0, hi_i - 252) : hi_i + 1])
        if H[hi_i] >= lo_v * 1.15:
            levels.append({"price": H[hi_i] - 0.618 * (H[hi_i] - lo_v), "label": "Fibonacci 61,8 %", "strength": 2})
    live = [z for z in zones if not z.get("dead")]
    if live:
        z = live[-1]
        levels.append({"price": z["top"], "label": "Smart Money Zone (Oberkante)", "strength": 3})
        levels.append({"price": z["floor"], "label": "Smart Money Zone (Stop)", "strength": 3})
    for lv in levels:
        lv["kind"] = "support" if lv["price"] < price else "resistance"
        lv["dist"] = (lv["price"] / price - 1) * 100
    sup = sorted([x for x in levels if x["kind"] == "support"], key=lambda x: -x["price"])[:5]
    res = sorted([x for x in levels if x["kind"] == "resistance"], key=lambda x: x["price"])[:4]

    return {"events": events, "levels": res[::-1] + sup}


# ── Statistik ───────────────────────────────────────────────────────────────


def logit(p: float) -> float:
    p = min(max(p, 1e-4), 1 - 1e-4)
    return math.log(p / (1 - p))


def build_stats(rows: list[tuple[str, int, set[str], dict[int, float]]], hz: int) -> tuple[float, dict]:
    """rows: (Ticker, Tag, Ereignisse, {Horizont: Rendite}). Liefert Basisrate und Werte je Signal."""
    ups = cnt = 0
    per: dict[str, list[float]] = {k: [] for k in SIGNALS}
    for _, _, ev, fwd in rows:
        if hz not in fwd:
            continue
        ret = fwd[hz]
        cnt += 1
        ups += ret > 0
        for k in ev:
            per[k].append(ret)
    base = ups / cnt if cnt else 0.5
    stats = {}
    for k, rets in per.items():
        nk = len(rets)
        up = sum(1 for x in rets if x > 0)
        stats[k] = {
            "n": nk,
            "up": up / nk if nk else None,
            "avg": sum(rets) / nk if nk else None,
            "shrunk": (up + SHRINK * base) / (nk + SHRINK),
        }
    return base, stats


def combine(active: set[str], base: float, stats: dict) -> float:
    keys = [k for k in active if stats.get(k, {}).get("n")]
    if not keys:
        return base
    edge = sum(logit(stats[k]["shrunk"]) - logit(base) for k in keys)
    damp = 1 / math.sqrt(len(keys))
    return 1 / (1 + math.exp(-(logit(base) + damp * edge)))


def recent(events: list[set[str]], t: int) -> set[str]:
    out: set[str] = set()
    for d in range(max(0, t - RECENT_DAYS + 1), t + 1):
        out |= {k for k in events[d] if k not in STATE_SIGNALS}
    out |= {k for k in events[t] if k in STATE_SIGNALS}
    return out


def main() -> int:
    universe = json.loads(UNIVERSE.read_text())["stocks"]
    tickers = [u["ticker"] for u in universe]
    if len(sys.argv) > 1:  # zum Testen: nur die ersten N Aktien
        tickers = tickers[: int(sys.argv[1])]
    rows: list[tuple[str, int, set[str], dict[int, float]]] = []
    per_stock: dict[str, dict] = {}
    errors = []
    started = time.time()

    for tk in tickers:
        try:
            res = fetch_chart(tk, "10y", "1d")
            q = res["indicators"]["quote"][0]
            bars = {k: [] for k in "tohlcv"}
            for t, o, h, l, c, v in zip(res["timestamp"], q["open"], q["high"], q["low"], q["close"], q["volume"]):
                if None in (o, h, l, c) or h <= 0:
                    continue
                for k, x in zip("tohlcv", (t, o, h, l, c, v or 0)):
                    bars[k].append(x)
            if len(bars["c"]) < 300:
                raise ValueError("zu wenig Kurshistorie")
            info = analyse(bars)
        except Exception as exc:  # noqa: BLE001
            errors.append({"ticker": tk, "error": str(exc)})
            print(f"  {tk}: FEHLER {exc}", file=sys.stderr)
            continue
        ev, C, T = info["events"], bars["c"], bars["t"]
        n = len(C)
        for t in range(n):
            fwd = {hz: C[t + hz] / C[t] - 1 for hz in HORIZONS if t + hz < n}
            rows.append((tk, T[t], ev[t], fwd))
        last = n - 1
        sigs = []
        for d in range(max(0, last - RECENT_DAYS + 1), last + 1):
            for k in sorted(ev[d]):
                if k in STATE_SIGNALS and d != last:
                    continue
                sigs.append({"key": k, "date": datetime.fromtimestamp(T[d], timezone.utc).strftime("%Y-%m-%d"), "daysAgo": last - d})
        # pro Signal nur der jüngste Eintrag
        seen: dict[str, dict] = {}
        for s in sorted(sigs, key=lambda x: x["daysAgo"]):
            seen.setdefault(s["key"], s)
        per_stock[tk] = {
            "asOf": datetime.fromtimestamp(T[-1], timezone.utc).strftime("%Y-%m-%d"),
            "price": C[-1],
            "active": recent(ev, last),
            "signals": list(seen.values()),
            "levels": info["levels"],
        }
        print(f"  {tk}: {n} Tage, aktuell {len(seen)} Signale", file=sys.stderr)

    # Gesamtstatistik (alle Daten)
    out_signals: dict[str, dict] = {}
    bases: dict[int, float] = {}
    stats_by_hz: dict[int, dict] = {}
    for hz in HORIZONS:
        bases[hz], stats_by_hz[hz] = build_stats(rows, hz)
    for k, (label, group, bias, desc) in SIGNALS.items():
        e = {"label": label, "group": group, "bias": bias, "desc": desc}
        for hz in HORIZONS:
            st = stats_by_hz[hz][k]
            e[f"n{hz}"] = st["n"]
            e[f"up{hz}"] = st["up"]
            e[f"avg{hz}"] = st["avg"]
        out_signals[k] = e

    # Kontrolle: Statistik aus den ersten 70 % der Zeit, geprüft an den letzten 30 %
    times = sorted({r[1] for r in rows})
    cut = times[int(len(times) * TRAIN_SHARE)]
    validation = {"split": datetime.fromtimestamp(cut, timezone.utc).strftime("%Y-%m-%d")}
    by_stock_rows: dict[str, list] = {}
    for r in rows:
        by_stock_rows.setdefault(r[0], []).append(r)
    for hz in HORIZONS:
        base_tr, st_tr = build_stats([r for r in rows if r[1] < cut], hz)
        bins = [(0, 0.45), (0.45, 0.5), (0.5, 0.55), (0.55, 0.6), (0.6, 0.65), (0.65, 1.01)]
        agg = [[0, 0, 0.0] for _ in bins]  # n, up, sum p
        for tk, rs in by_stock_rows.items():
            evs = [r[2] for r in rs]
            for t, (_, ts, _, fwd) in enumerate(rs):
                if ts < cut or hz not in fwd:
                    continue
                p = combine(recent(evs, t), base_tr, st_tr)
                for bi, (lo, hi) in enumerate(bins):
                    if lo <= p < hi:
                        agg[bi][0] += 1
                        agg[bi][1] += fwd[hz] > 0
                        agg[bi][2] += p
                        break
        test_up = sum(a[1] for a in agg) / max(1, sum(a[0] for a in agg))
        validation[f"h{hz}"] = {
            "trainBase": base_tr,
            "testBase": test_up,
            "bins": [
                {"from": lo, "to": min(hi, 1), "n": a[0], "pred": a[2] / a[0] if a[0] else None, "actual": a[1] / a[0] if a[0] else None}
                for (lo, hi), a in zip(bins, agg)
            ],
        }

    stocks_out = {}
    for tk, s in per_stock.items():
        e = {k: v for k, v in s.items() if k != "active"}
        for hz in HORIZONS:
            e[f"p{hz}"] = combine(s["active"], bases[hz], stats_by_hz[hz])
        stocks_out[tk] = e

    days = len(times)
    out = {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "horizons": list(HORIZONS),
        "recentDays": RECENT_DAYS,
        "universe": len(per_stock),
        "observations": sum(1 for r in rows if HORIZONS[-1] in r[3]),
        "from": datetime.fromtimestamp(times[0], timezone.utc).strftime("%Y-%m-%d"),
        "to": datetime.fromtimestamp(times[-1], timezone.utc).strftime("%Y-%m-%d"),
        "tradingDays": days,
        "base": {f"up{hz}": bases[hz] for hz in HORIZONS},
        "signals": out_signals,
        "validation": validation,
        "stocks": stocks_out,
        "errors": errors,
    }

    def rnd(x):
        if isinstance(x, float):
            return round(x, 4)
        if isinstance(x, dict):
            return {k: rnd(v) for k, v in x.items()}
        if isinstance(x, list):
            return [rnd(v) for v in x]
        return x

    OUT.write_text(json.dumps(rnd(out), ensure_ascii=False, separators=(",", ":")))
    print(f"Fertig in {time.time() - started:.0f} s: {len(per_stock)} Aktien, {out['observations']} Beobachtungen → {OUT}", file=sys.stderr)
    return 0 if per_stock else 1


if __name__ == "__main__":
    sys.exit(main())
