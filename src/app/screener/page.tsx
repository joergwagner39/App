import { loadPatterns, loadScreener } from '@/lib/screenerStore'
import { aiStockOfDay } from '@/lib/aiStocks'
import Terminal from '@/components/terminal/Terminal'

// Bei jedem Aufruf frisch lesen, damit ein neuer Screener-Lauf sofort sichtbar ist
export const dynamic = 'force-dynamic'

export const metadata = { title: 'SCRN Terminal' }

export default async function ScreenerPage() {
  const [data, patterns] = await Promise.all([loadScreener(), loadPatterns()])

  if (!data) {
    return (
      <main className="terminal min-h-screen bg-[#0b0f17] p-4 text-sm text-[#ffa028]">
        KEINE DATEN. Einmal <code className="text-white">python scripts/screener/run_screener.py</code> ausführen –
        danach aktualisiert die GitHub Action die Daten jeden Handelstag.
      </main>
    )
  }

  return <Terminal data={{ ...data, patterns }} ai={aiStockOfDay()} />
}
