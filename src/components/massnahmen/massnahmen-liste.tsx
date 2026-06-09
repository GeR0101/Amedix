'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDatumKurz, istUeberfaellig, istBaldFaellig } from '@/lib/utils'
import { Check, AlertTriangle, Clock } from 'lucide-react'

interface Massnahme {
  id: string
  titel: string
  beschreibung: string | null
  prioritaet: string
  status: string
  faellig: string | null
  firma: { name: string }
  eintrag: { datum: string; typ: string } | null
}

const prioritaetConfig: Record<string, { badge: any; label: string }> = {
  NIEDRIG: { badge: 'grau', label: 'Niedrig' },
  MITTEL: { badge: 'amber', label: 'Mittel' },
  HOCH: { badge: 'rot', label: 'Hoch' },
  KRITISCH: { badge: 'rot', label: 'Kritisch ⚡' },
}

export function MassnahmenListe() {
  const [massnahmen, setMassnahmen] = useState<Massnahme[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('OFFEN')

  useEffect(() => {
    fetch(`/api/massnahmen?status=${filter}`)
      .then(r => r.json())
      .then(setMassnahmen)
      .finally(() => setLoading(false))
  }, [filter])

  async function erledigeM(id: string) {
    const res = await fetch('/api/massnahmen', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: 'ERLEDIGT' }),
    })
    if (res.ok) {
      setMassnahmen(prev => prev.filter(m => m.id !== id))
    }
  }

  const offene = massnahmen.filter(m => m.status === 'OFFEN')
  const ueberfaellig = offene.filter(m => m.faellig && istUeberfaellig(m.faellig))
  const baldFaellig = offene.filter(m => m.faellig && !istUeberfaellig(m.faellig) && istBaldFaellig(m.faellig, 14))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-h1 text-neutral-dark">Maßnahmen</h1>
        {ueberfaellig.length > 0 && (
          <Badge variant="rot" className="text-sm px-3 py-1">
            ⚡ {ueberfaellig.length} überfällig
          </Badge>
        )}
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {['OFFEN', 'IN_BEARBEITUNG', 'ERLEDIGT', 'ALLE'].map(s => (
          <button
            key={s}
            onClick={() => { setFilter(s); setLoading(true) }}
            className={`px-3 py-1.5 text-xs rounded border transition-colors ${
              filter === s ? 'bg-primary text-white border-primary' : 'border-neutral-border text-neutral hover:border-primary'
            }`}
          >
            {s === 'ALLE' ? 'Alle' : s === 'IN_BEARBEITUNG' ? 'In Bearbeitung' : s === 'OFFEN' ? 'Offen' : 'Erledigt'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-neutral text-sm">Lade Maßnahmen...</div>
      ) : massnahmen.length === 0 ? (
        <div className="text-sm text-neutral-placeholder p-8 text-center border border-dashed border-neutral-border rounded-card">
          Keine Maßnahmen gefunden.
        </div>
      ) : (
        <div className="space-y-3">
          {massnahmen.map(m => {
            const ueberfaelligM = m.faellig && istUeberfaellig(m.faellig) && m.status === 'OFFEN'
            const baldFaelligM = m.faellig && istBaldFaellig(m.faellig, 14) && !ueberfaelligM
            const pCfg = prioritaetConfig[m.prioritaet]

            return (
              <Card
                key={m.id}
                className={ueberfaelligM ? 'border-status-error' : baldFaelligM ? 'border-status-warning' : ''}
              >
                <CardHeader>
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {(ueberfaelligM || m.prioritaet === 'HOCH' || m.prioritaet === 'KRITISCH') && (
                        <AlertTriangle size={16} className="text-status-error shrink-0" />
                      )}
                      {m.titel}
                    </CardTitle>
                    <div className="text-xs text-neutral mt-1">{m.firma.name}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={pCfg?.badge ?? 'grau'}>{pCfg?.label ?? m.prioritaet}</Badge>
                    {m.faellig && (
                      <span className={`text-xs flex items-center gap-1 ${ueberfaelligM ? 'text-status-error font-medium' : 'text-neutral-placeholder'}`}>
                        <Clock size={10} />
                        {ueberfaelligM ? 'Überfällig!' : formatDatumKurz(m.faellig)}
                      </span>
                    )}
                  </div>
                </CardHeader>
                {m.beschreibung && (
                  <CardContent>
                    <p className="text-sm text-neutral">{m.beschreibung}</p>
                  </CardContent>
                )}
                {m.status === 'OFFEN' && (
                  <div className="px-4 pb-4 flex gap-2">
                    <Button size="sm" onClick={() => erledigeM(m.id)}>
                      <Check size={14} /> Erledigt
                    </Button>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
