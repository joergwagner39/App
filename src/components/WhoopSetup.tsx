'use client'

import { useEffect, useState } from 'react'
import { Activity, ExternalLink, CheckCircle, LogOut, Loader2 } from 'lucide-react'

interface WhoopSetupProps {
  onConnected: (connected: boolean) => void
}

export default function WhoopSetup({ onConnected }: WhoopSetupProps) {
  const [status, setStatus] = useState<'loading' | 'connected' | 'disconnected'>('loading')
  const [name, setName] = useState<string>('')

  useEffect(() => {
    fetch('/api/whoop/me', { cache: 'no-store' })
      .then(r => r.json())
      .then(d => {
        if (d.connected) {
          setStatus('connected')
          setName(d.firstName ?? d.email ?? '')
          onConnected(true)
          if (window.location.search.includes('whoop_connected')) {
            window.history.replaceState({}, '', window.location.pathname)
          }
        } else {
          setStatus('disconnected')
          onConnected(false)
        }
      })
      .catch(() => { setStatus('disconnected'); onConnected(false) })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function disconnect() {
    await fetch('/api/whoop/me', { method: 'DELETE' })
    setStatus('disconnected')
    setName('')
    onConnected(false)
  }

  if (status === 'loading') {
    return (
      <div className="bg-gray-900/50 border border-red-500/30 rounded-xl p-5 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-red-400" />
        <span className="text-sm text-gray-400">Verbindung prüfen…</span>
      </div>
    )
  }

  if (status === 'connected') {
    return (
      <div className="bg-gray-900/50 border border-emerald-500/30 rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-medium text-white">WHOOP verbunden</span>
          </div>
          <button
            onClick={disconnect}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-400 transition-colors"
          >
            <LogOut className="w-3 h-3" /> Trennen
          </button>
        </div>
        {name && <p className="text-xs text-gray-500 mt-1 ml-6">{name}</p>}
      </div>
    )
  }

  return (
    <div className="bg-gray-900/50 border border-red-500/30 rounded-xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <Activity className="w-4 h-4 text-red-400" />
        <h3 className="text-sm font-medium text-white">WHOOP verbinden</h3>
      </div>

      <p className="text-xs text-gray-400 mb-4">
        Verbinde dein WHOOP Band über OAuth2 — Recovery, HRV, Strain und Schlaf.
      </p>

      <a
        href="/api/whoop/auth"
        className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium transition-colors"
      >
        <ExternalLink className="w-4 h-4" />
        Mit WHOOP verbinden
      </a>

      <p className="text-xs text-gray-600 mt-3">
        Du wirst zu WHOOP weitergeleitet und kommst danach automatisch zurück.
      </p>
    </div>
  )
}
