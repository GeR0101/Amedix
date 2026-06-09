'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusDot, firmaStatusToColor } from '@/components/ui/status-dot'
import { Input } from '@/components/ui/input'
import { firmaStatusLabel, formatStunden, stundenProzent } from '@/lib/utils'
import { ProgressBar } from '@/components/ui/progress-bar'
import { Plus, Search, Building2, Euro, FileText } from 'lucide-react'
import Link from 'next/link'
import { FirmaFormModal } from './firma-form-modal'

interface Firma {
  id: string
  name: string
  kurzname: string | null
  status: string
  branche: string | null
  mitarbeiterAnzahl: number | null
  stundenkonten: Array<{ istAmed: any; sollAmed: any }>
  eintraege: Array<{ datum: string; typ: string }>
  massnahmen: Array<{ titel: string; faellig: string | null }>
  _count: { eintraege: number; massnahmen: number }
}

export function FirmenListe() {
  const [firmen, setFirmen] = useState<Firma[]>([])
  const [loading, setLoading] = useState(true)
  const [suche, setSuche] = useState('')
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    fetch('/api/firmen')
      .then(r => r.json())
      .then(setFirmen)
      .finally(() => setLoading(false))
  }, [])

  const gefiltert = firmen.filter(f =>
    f.name.toLowerCase().includes(suche.toLowerCase()) ||
    (f.kurzname?.toLowerCase().includes(suche.toLowerCase()) ?? false)
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-h1 text-neutral-dark">Firmen</h1>
        <Button onClick={() => setShowForm(true)}>
          <Plus size={16} /> Neue Firma
        </Button>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-3 text-neutral-placeholder" />
        <input
          type="text"
          placeholder="Firma suchen..."
          value={suche}
          onChange={e => setSuche(e.target.value)}
          className="w-full pl-9 pr-3 py-2 border border-neutral-border rounded text-sm focus:outline-none focus:border-primary"
        />
      </div>

      {loading ? (
        <div className="text-neutral text-sm">Lade Firmen...</div>
      ) : gefiltert.length === 0 ? (
        <div className="text-neutral-placeholder text-sm p-8 text-center border border-dashed border-neutral-border rounded-card">
          {suche ? 'Keine Firmen gefunden.' : 'Noch keine Firmen angelegt.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {gefiltert.map(firma => {
            const konto = firma.stundenkonten[0]
            const prozent = konto ? stundenProzent(Number(konto.istAmed), Number(konto.sollAmed)) : 0

            return (
              <Card key={firma.id}>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <StatusDot status={firmaStatusToColor(firma.status)} />
                    <div>
                      <CardTitle>{firma.name}</CardTitle>
                      {firma.branche && (
                        <div className="text-xs text-neutral-placeholder mt-0.5">{firma.branche}</div>
                      )}
                    </div>
                  </div>
                  <Badge variant={firma.status === 'AKTIV' ? 'gruen' : 'grau'}>
                    {firmaStatusLabel(firma.status)}
                  </Badge>
                </CardHeader>
                <CardContent>
                  {konto && Number(konto.sollAmed) > 0 && (
                    <div className="mb-3">
                      <ProgressBar
                        value={prozent}
                        label={`${formatStunden(Number(konto.istAmed))} / ${formatStunden(Number(konto.sollAmed))} AMED`}
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs text-neutral">
                    <span>{firma._count.eintraege} Einträge</span>
                    <span>·</span>
                    <span>{firma._count.massnahmen} offene Maßnahmen</span>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Link href={`/firmen/${firma.id}/akte`}>
                      <Button variant="secondary" size="sm"><FileText size={14} /> Akte</Button>
                    </Link>
                    <Link href={`/firmen/${firma.id}/rechnung`}>
                      <Button variant="secondary" size="sm"><Euro size={14} /> Rechnung</Button>
                    </Link>
                    <Link href={`/firmen/${firma.id}`}>
                      <Button variant="secondary" size="sm"><Building2 size={14} /> Details</Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {showForm && (
        <FirmaFormModal
          onClose={() => setShowForm(false)}
          onCreated={(f) => { setFirmen(prev => [...prev, f as any]); setShowForm(false) }}
        />
      )}
    </div>
  )
}
