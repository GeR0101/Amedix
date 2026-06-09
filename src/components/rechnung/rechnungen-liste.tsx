'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDatumKurz, formatGeld, istUeberfaellig } from '@/lib/utils'
import { Euro, Check, Send, Clock, Printer } from 'lucide-react'

interface Rechnung {
  id: string
  rechnungsnummer: string | null
  monat: number
  jahr: number
  status: string
  brutto: any
  summeNettoUstPflichtig: any
  ustBetrag: any
  faelligkeit: string | null
  ausstelldatum: string | null
  bezahltAm: string | null
  firma: { name: string }
  posten: Array<{ id: string; datum: string; beschreibung: string; stunden: any; stundensatz: any; betrag: any }>
}

const statusConfig: Record<string, { label: string; badge: any; icon: React.ReactNode }> = {
  ENTWURF: { label: 'Entwurf', badge: 'grau', icon: <Clock size={12} /> },
  VERSENDET: { label: 'Versendet', badge: 'amber', icon: <Send size={12} /> },
  BEZAHLT: { label: 'Bezahlt', badge: 'gruen', icon: <Check size={12} /> },
  UEBERFAELLIG: { label: 'Überfällig', badge: 'rot', icon: <Euro size={12} /> },
  STORNIERT: { label: 'Storniert', badge: 'grau', icon: null },
}

const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

export function RechnungenListe() {
  const [rechnungen, setRechnungen] = useState<Rechnung[]>([])
  const [loading, setLoading] = useState(true)
  const [ausgewaehlt, setAusgewaehlt] = useState<Rechnung | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('ALLE')
  const [aktionLoading, setAktionLoading] = useState(false)

  useEffect(() => {
    fetch('/api/rechnungen')
      .then(r => r.json())
      .then(d => {
        setRechnungen(d)
        if (d.length > 0) setAusgewaehlt(d[0])
      })
      .finally(() => setLoading(false))
  }, [])

  const gefiltert = statusFilter === 'ALLE'
    ? rechnungen
    : rechnungen.filter(r => r.status === statusFilter)

  async function aktion(id: string, aktion: 'finalisieren' | 'bezahlt') {
    setAktionLoading(true)
    const res = await fetch('/api/rechnungen', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, aktion }),
    })
    if (res.ok) {
      const updated = await res.json()
      setRechnungen(prev => prev.map(r => r.id === id ? { ...r, ...updated } : r))
      setAusgewaehlt(prev => prev?.id === id ? { ...prev, ...updated } : prev)
    }
    setAktionLoading(false)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-h1 text-neutral-dark">Rechnungen</h1>

      {/* Filter */}
      <div className="flex gap-2 flex-wrap">
        {['ALLE', 'ENTWURF', 'VERSENDET', 'BEZAHLT', 'UEBERFAELLIG'].map(s => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-xs rounded border transition-colors ${
              statusFilter === s ? 'bg-primary text-white border-primary' : 'border-neutral-border text-neutral hover:border-primary'
            }`}
          >
            {s === 'ALLE' ? 'Alle' : statusConfig[s]?.label ?? s}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-neutral text-sm">Lade Rechnungen...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Liste */}
          <div className="lg:col-span-2 space-y-2">
            {gefiltert.length === 0 ? (
              <div className="text-sm text-neutral-placeholder p-8 text-center border border-dashed border-neutral-border rounded-card">
                Keine Rechnungen gefunden.
              </div>
            ) : (
              gefiltert.map(r => {
                const cfg = statusConfig[r.status]
                const ueberfaellig = r.faelligkeit && istUeberfaellig(r.faelligkeit) && r.status === 'VERSENDET'
                return (
                  <button
                    key={r.id}
                    onClick={() => setAusgewaehlt(r)}
                    className={`w-full text-left p-3 rounded-card border transition-all ${
                      ausgewaehlt?.id === r.id
                        ? 'border-primary bg-primary/5'
                        : ueberfaellig
                        ? 'border-status-error bg-[#fdeaea] hover:border-status-error'
                        : 'border-neutral-border bg-white hover:border-neutral'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-sm text-neutral-dark">
                        {r.rechnungsnummer ?? `${MONATE[r.monat - 1]} ${r.jahr}`}
                      </span>
                      <Badge variant={cfg?.badge ?? 'grau'} className="gap-1">
                        {cfg?.icon}{cfg?.label ?? r.status}
                      </Badge>
                    </div>
                    <div className="text-xs text-neutral">{r.firma.name}</div>
                    <div className="text-sm font-semibold text-neutral-dark mt-1">{formatGeld(Number(r.brutto))}</div>
                    {r.faelligkeit && (
                      <div className={`text-xs mt-0.5 ${ueberfaellig ? 'text-status-error' : 'text-neutral-placeholder'}`}>
                        {ueberfaellig ? '⚡ Überfällig' : `Fällig: ${formatDatumKurz(r.faelligkeit)}`}
                      </div>
                    )}
                  </button>
                )
              })
            )}
          </div>

          {/* Detail */}
          {ausgewaehlt && (
            <div className="lg:col-span-3">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>
                      {ausgewaehlt.rechnungsnummer ?? `${MONATE[ausgewaehlt.monat - 1]} ${ausgewaehlt.jahr} (Entwurf)`}
                    </CardTitle>
                    <div className="text-sm text-neutral mt-1">{ausgewaehlt.firma.name}</div>
                    {ausgewaehlt.ausstelldatum && (
                      <div className="text-xs text-neutral-placeholder mt-0.5">
                        Ausgestellt: {formatDatumKurz(ausgewaehlt.ausstelldatum)} · Fälligkeit:{' '}
                        {ausgewaehlt.faelligkeit ? formatDatumKurz(ausgewaehlt.faelligkeit) : '–'}
                      </div>
                    )}
                  </div>
                  <Badge variant={statusConfig[ausgewaehlt.status]?.badge ?? 'grau'}>
                    {statusConfig[ausgewaehlt.status]?.label}
                  </Badge>
                </CardHeader>
                <CardContent>
                  {/* Posten-Tabelle */}
                  <table className="w-full text-sm mb-4">
                    <thead>
                      <tr className="text-xs text-neutral-placeholder border-b border-neutral-border">
                        <th className="text-left py-2">Datum</th>
                        <th className="text-left py-2">Beschreibung</th>
                        <th className="text-right py-2">Std</th>
                        <th className="text-right py-2">Satz</th>
                        <th className="text-right py-2">Betrag</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ausgewaehlt.posten.map(p => (
                        <tr key={p.id} className="border-b border-neutral-border last:border-0">
                          <td className="py-2 text-mono text-neutral-placeholder">{formatDatumKurz(p.datum)}</td>
                          <td className="py-2 text-neutral-dark">{p.beschreibung}</td>
                          <td className="py-2 text-right text-neutral">{Number(p.stunden).toFixed(1)}</td>
                          <td className="py-2 text-right text-neutral">€{Number(p.stundensatz)}</td>
                          <td className="py-2 text-right font-medium text-neutral-dark">{formatGeld(Number(p.betrag))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Summen */}
                  <div className="border-t border-neutral-border pt-3 space-y-1 text-sm">
                    <div className="flex justify-between text-neutral">
                      <span>Netto 90% USt-pflichtig:</span>
                      <span>{formatGeld(Number(ausgewaehlt.summeNettoUstPflichtig))}</span>
                    </div>
                    <div className="flex justify-between text-neutral">
                      <span>+ USt 20%:</span>
                      <span>{formatGeld(Number(ausgewaehlt.ustBetrag))}</span>
                    </div>
                    <div className="flex justify-between font-bold text-neutral-dark border-t border-neutral-border pt-2 mt-2">
                      <span>BRUTTO:</span>
                      <span className="text-lg">{formatGeld(Number(ausgewaehlt.brutto))}</span>
                    </div>
                  </div>

                  {/* Aktionen */}
                  <div className="flex gap-2 mt-4 pt-4 border-t border-neutral-border flex-wrap">
                    {ausgewaehlt.status === 'ENTWURF' && (
                      <Button
                        onClick={() => aktion(ausgewaehlt.id, 'finalisieren')}
                        disabled={aktionLoading}
                      >
                        <Send size={14} /> Monat abschließen & versenden
                      </Button>
                    )}
                    {ausgewaehlt.status === 'VERSENDET' && (
                      <Button
                        variant="secondary"
                        onClick={() => aktion(ausgewaehlt.id, 'bezahlt')}
                        disabled={aktionLoading}
                      >
                        <Check size={14} /> Als bezahlt markieren
                      </Button>
                    )}
                    <a
                      href={`/rechnungen/${ausgewaehlt.id}/drucken`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="secondary" size="sm">
                        <Printer size={14} /> Drucken / PDF
                      </Button>
                    </a>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
