'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ProgressBar } from '@/components/ui/progress-bar'
import { formatStunden, stundenProzent, eintragTypLabel } from '@/lib/utils'
import Link from 'next/link'
import {
  FileText, BookOpen, ClipboardList, Users, ShieldCheck,
  BarChart2, Calendar, AlertTriangle, ChevronRight, Download
} from 'lucide-react'

interface FirmaKompakt {
  id: string
  name: string
  kurzname: string | null
  branche: string | null
  mitarbeiterAnzahl: number | null
  stundenkonten: Array<{ istAmed: number; sollAmed: number }>
  eintraege: Array<{ typ: string; stundenAmed: number }>
  massnahmen: Array<{ id: string }>
}

const VORLAGEN = [
  {
    id: 'begehungsprotokoll',
    titel: 'Begehungsprotokoll',
    beschreibung: 'Mit Fotodokumentation und Maßnahmenliste',
    icon: <ClipboardList size={20} />,
    kategorie: 'Protokolle',
    badge: 'gruen' as const,
  },
  {
    id: 'unterweisungsnachweis',
    titel: 'Unterweisungsnachweis',
    beschreibung: 'Allgemeine Sicherheitsunterweisung mit Unterschriftenliste',
    icon: <Users size={20} />,
    kategorie: 'Protokolle',
    badge: 'gruen' as const,
  },
  {
    id: 'massnahmenblatt',
    titel: 'Maßnahmenblatt',
    beschreibung: 'Kumulierte offene und erledigte Maßnahmen',
    icon: <AlertTriangle size={20} />,
    kategorie: 'Protokolle',
    badge: 'amber' as const,
  },
  {
    id: 'asa-protokoll',
    titel: 'ASA-Sitzungsprotokoll',
    beschreibung: 'Protokoll für den Arbeitsschutzausschuss',
    icon: <ShieldCheck size={20} />,
    kategorie: 'Protokolle',
    badge: 'gruen' as const,
  },
  {
    id: 'kurzprotokoll',
    titel: 'Kurzprotokoll',
    beschreibung: 'Tagesprotokoll einer einzelnen Leistung',
    icon: <FileText size={20} />,
    kategorie: 'Protokolle',
    badge: 'gruen' as const,
  },
  {
    id: 'monatsbericht',
    titel: 'Tätigkeitsbericht',
    beschreibung: 'Alle Tätigkeiten des Monats — Protokoll der erbrachten Leistungen',
    icon: <Calendar size={20} />,
    kategorie: 'Tätigkeitsberichte',
    badge: 'gruen' as const,
  },
  {
    id: 'jahresbericht',
    titel: 'Jahres-Tätigkeitsbericht',
    beschreibung: '12 Kapitel nach § 84(3) ASchG, kompiliert aus den Monatsberichten',
    icon: <BookOpen size={20} />,
    kategorie: 'Tätigkeitsberichte',
    badge: 'gruen' as const,
  },
  {
    id: 'praezentationsbericht',
    titel: 'Präventionszeitbericht',
    beschreibung: 'Jahresübersicht AMED und AFA Stunden',
    icon: <BarChart2 size={20} />,
    kategorie: 'Tätigkeitsberichte',
    badge: 'gruen' as const,
  },
  {
    id: 'kjbg-evaluierung',
    titel: 'KJBG-Evaluierung',
    beschreibung: 'Evaluierung für Jugendliche Beschäftigte (§12a KJBG)',
    icon: <ClipboardList size={20} />,
    kategorie: 'Spezial',
    badge: 'grau' as const,
  },
  {
    id: 'kfza-evaluierung',
    titel: 'KFZA-Evaluierung',
    beschreibung: 'Kurzfragebogen zur Arbeitsanalyse (psych. Belastung)',
    icon: <ClipboardList size={20} />,
    kategorie: 'Spezial',
    badge: 'grau' as const,
  },
  {
    id: 'hitzeschutz',
    titel: 'Hitzeschutz-Unterweisung',
    beschreibung: 'Saisonale Hitzeschutz-Maßnahmen Nachweis',
    icon: <ShieldCheck size={20} />,
    kategorie: 'Spezial',
    badge: 'amber' as const,
  },
]

const KATEGORIEN = ['Tätigkeitsberichte', 'Protokolle', 'Spezial']

export function BerichteHub({ firmen }: { firmen: FirmaKompakt[] }) {
  const [aktiveFirma, setAktiveFirma] = useState<FirmaKompakt | null>(firmen[0] ?? null)
  const [aktiveKategorie, setAktiveKategorie] = useState('Tätigkeitsberichte')
  const [generierenModal, setGenerierenModal] = useState<string | null>(null)

  const vorlagenGefiltert = VORLAGEN.filter(v => v.kategorie === aktiveKategorie)
  const jahr = new Date().getFullYear()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-h1 text-neutral-dark">Berichte & Dokumente</h1>
          <p className="text-sm text-neutral mt-1">Tätigkeitsberichte, Protokolle und Nachweise</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Linke Spalte: Vorlagen */}
        <div className="lg:col-span-2 space-y-4">
          {/* Kategorie-Tabs */}
          <div className="flex gap-1 border-b border-neutral-border">
            {KATEGORIEN.map(kat => (
              <button
                key={kat}
                onClick={() => setAktiveKategorie(kat)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                  aktiveKategorie === kat
                    ? 'border-primary text-primary'
                    : 'border-transparent text-neutral hover:text-neutral-dark'
                }`}
              >
                {kat}
              </button>
            ))}
          </div>

          {/* Vorlagen-Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {vorlagenGefiltert.map(v => (
              <Card key={v.id} className="hover:shadow-card-hover transition-shadow cursor-pointer">
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      {v.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-sm text-neutral-dark">{v.titel}</span>
                        <Badge variant={v.badge} className="text-xs shrink-0">
                          {v.badge === 'gruen' ? 'Verfügbar' : v.badge === 'amber' ? 'Beta' : 'Bald'}
                        </Badge>
                      </div>
                      <p className="text-xs text-neutral-placeholder leading-relaxed">{v.beschreibung}</p>
                      <div className="flex gap-2 mt-3">
                        {v.id === 'jahresbericht' && aktiveFirma ? (
                          <Link href={`/berichte/${aktiveFirma.id}/jahresbericht`}>
                            <Button size="sm" variant="secondary">
                              <BookOpen size={12} /> Ansehen
                            </Button>
                          </Link>
                        ) : v.id === 'monatsbericht' && aktiveFirma ? (
                          <Link href={`/berichte/${aktiveFirma.id}/monatsbericht`}>
                            <Button size="sm" variant="secondary">
                              <BookOpen size={12} /> Ansehen
                            </Button>
                          </Link>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setGenerierenModal(v.id)}
                            disabled={v.badge === 'grau'}
                          >
                            <Download size={12} /> Generieren
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Rechte Spalte: Firma auswählen */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Firma auswählen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 p-3">
              {firmen.map(f => {
                const konto = f.stundenkonten[0]
                const prozent = konto ? stundenProzent(Number(konto.istAmed), Number(konto.sollAmed)) : 0
                const eintraege = f.eintraege.length

                return (
                  <button
                    key={f.id}
                    onClick={() => setAktiveFirma(f)}
                    className={`w-full text-left p-3 rounded border transition-all ${
                      aktiveFirma?.id === f.id
                        ? 'border-primary bg-primary/5'
                        : 'border-neutral-border hover:border-neutral'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-sm text-neutral-dark truncate">{f.name}</span>
                      {f.massnahmen.length > 0 && (
                        <Badge variant="amber" className="text-xs shrink-0">
                          {f.massnahmen.length} offen
                        </Badge>
                      )}
                    </div>
                    {konto && Number(konto.sollAmed) > 0 && (
                      <div className="mt-2">
                        <ProgressBar
                          value={prozent}
                          label={`${formatStunden(Number(konto.istAmed))}/${formatStunden(Number(konto.sollAmed))}`}
                        />
                      </div>
                    )}
                    <div className="text-xs text-neutral-placeholder mt-1">
                      {eintraege} Einträge {jahr}
                    </div>
                  </button>
                )
              })}

              {firmen.length === 0 && (
                <div className="text-sm text-neutral-placeholder text-center py-4">
                  Keine aktiven Firmen.
                </div>
              )}
            </CardContent>
          </Card>

          {aktiveFirma && (
            <Card>
              <CardHeader><CardTitle>Schnellzugriff</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <Link href={`/berichte/${aktiveFirma.id}/monatsbericht`}>
                  <Button variant="secondary" size="sm" className="w-full justify-start">
                    <Calendar size={14} />
                    <span suppressHydrationWarning>
                      Tätigkeitsbericht {new Date().toLocaleDateString('de-AT', { month: 'long' })}
                    </span>
                  </Button>
                </Link>
                <Link href={`/berichte/${aktiveFirma.id}/jahresbericht`}>
                  <Button variant="secondary" size="sm" className="w-full justify-start">
                    <BookOpen size={14} /> Jahres-Tätigkeitsbericht {jahr}
                  </Button>
                </Link>
                <Link href={`/firmen/${aktiveFirma.id}/akte`}>
                  <Button variant="secondary" size="sm" className="w-full justify-start">
                    <FileText size={14} /> Akte öffnen
                  </Button>
                </Link>
                <Link href={`/rechnungen?firmaId=${aktiveFirma.id}`}>
                  <Button variant="secondary" size="sm" className="w-full justify-start">
                    <ChevronRight size={14} /> Rechnungen
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Generieren-Modal (Platzhalter) */}
      {generierenModal && (
        <GenerierenModal
          vorlage={VORLAGEN.find(v => v.id === generierenModal)!}
          firma={aktiveFirma}
          onClose={() => setGenerierenModal(null)}
        />
      )}
    </div>
  )
}

function GenerierenModal({
  vorlage, firma, onClose
}: {
  vorlage: typeof VORLAGEN[0]
  firma: FirmaKompakt | null
  onClose: () => void
}) {
  const [loading, setLoading] = useState(false)
  const [fertig, setFertig] = useState(false)
  const jahr = new Date().getFullYear()

  async function generiere() {
    if (!firma) return
    setLoading(true)
    await new Promise(r => setTimeout(r, 800))
    setLoading(false)
    setFertig(true)
  }

  const berichtUrl = firma
    ? vorlage.id === 'monatsbericht'
      ? `/berichte/${firma.id}/monatsbericht`
      : vorlage.id === 'jahresbericht'
      ? `/berichte/${firma.id}/jahresbericht`
      : `/berichte/${firma.id}/monatsbericht`  // alle anderen → aktueller Monatsbericht
    : null

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-card border border-neutral-border shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-neutral-border">
          <h2 className="text-h2 text-neutral-dark">{vorlage.titel}</h2>
          <button onClick={onClose} className="text-neutral hover:text-neutral-dark">✕</button>
        </div>

        <div className="p-6 space-y-4">
          {!fertig ? (
            <>
              <div className="flex items-center gap-3 p-3 bg-neutral-bg rounded border border-neutral-border text-sm">
                {vorlage.icon}
                <div>
                  <div className="font-medium text-neutral-dark">{vorlage.titel}</div>
                  <div className="text-xs text-neutral-placeholder mt-0.5">{vorlage.beschreibung}</div>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-neutral-dark block mb-1">Firma</label>
                <div className="border border-neutral-border rounded px-3 py-2 text-sm text-neutral-dark bg-neutral-bg">
                  {firma?.name ?? '— Bitte Firma auswählen —'}
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-neutral-dark block mb-1">Zeitraum</label>
                <div className="border border-neutral-border rounded px-3 py-2 text-sm text-neutral-dark bg-neutral-bg">
                  Jahresbericht {jahr}
                </div>
              </div>

              <div className="flex gap-3 justify-end">
                <Button variant="secondary" onClick={onClose}>Abbrechen</Button>
                <Button onClick={generiere} disabled={loading || !firma}>
                  {loading ? (
                    <span className="flex items-center gap-2">
                      <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Generiere...
                    </span>
                  ) : (
                    <><Download size={14} /> Generieren</>
                  )}
                </Button>
              </div>
            </>
          ) : (
            <div className="text-center py-6 space-y-4">
              <div className="w-12 h-12 rounded-full bg-status-success/10 text-status-success flex items-center justify-center mx-auto text-2xl">✓</div>
              <div>
                <div className="font-medium text-neutral-dark text-lg mb-1">Bericht erstellt</div>
                <div className="text-sm text-neutral-placeholder">{vorlage.titel} · {firma?.name}</div>
              </div>
              <div className="flex flex-col gap-2 pt-2">
                {berichtUrl && (
                  <Link href={berichtUrl} onClick={onClose}>
                    <Button className="w-full">
                      <BookOpen size={14} /> Bericht ansehen
                    </Button>
                  </Link>
                )}
                <Button variant="secondary" onClick={onClose} className="w-full">Schließen</Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
