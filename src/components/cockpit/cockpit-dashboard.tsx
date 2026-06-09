'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ProgressBar } from '@/components/ui/progress-bar'
import { firmaStatusToColor } from '@/components/ui/status-dot'
import { Button } from '@/components/ui/button'
import {
  formatGeld, formatDatumKurz, formatStunden,
  stundenProzent, istUeberfaellig, istBaldFaellig, relativZeit, eintragTypLabel
} from '@/lib/utils'
import { TrendingUp, Clock, AlertTriangle, Euro, Building2, ChevronRight, FileText, Target, ShieldAlert } from 'lucide-react'
import Link from 'next/link'

interface KPIs {
  monatsumsatz: number
  offenePostenAnzahl: number
  offenePostenSumme: number
  stundenDiesesMonat: number
  jahresPrognose: number | null
}

interface Prognose {
  jahresstundenSoll: number
  jahresstundenIst: number
  jahresvolumenSoll: number
  jahresUmsatzIst: number
  fortschrittProzent: number
  firmen: Array<{
    id: string
    name: string
    sollAmed: number
    sollAfa: number
    istAmed: number
    istAfa: number
    volumen: number
  }>
}

interface FirmaKompakt {
  id: string
  name: string
  status: string
  stundenkonten: Array<{ istAmed: any; sollAmed: any }>
  eintraege: Array<{ datum: string; typ: string }>
  rechnungen: Array<{ status: string; brutto: any }>
}

interface Faelligkeit {
  id: string
  titel: string
  faellig: string
  typ: string
  firma: { name: string } | null
}

interface CockpitData {
  kpis: KPIs
  prognose: Prognose
  unfaelleOffen: number
  firmen: FirmaKompakt[]
  naechsteFaelligkeiten: Faelligkeit[]
  offenePosten: Array<{ id: string; rechnungsnummer: string | null; brutto: any; faelligkeit: string | null; firma: { name: string } }>
}

export function CockpitDashboard() {
  const [data, setData] = useState<CockpitData | null>(null)
  const [loading, setLoading] = useState(true)
  const [fehler, setFehler] = useState('')

  useEffect(() => {
    fetch('/api/cockpit')
      .then(r => r.json())
      .then(setData)
      .catch(() => setFehler('Cockpit konnte nicht geladen werden.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-neutral">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-sm">Lade Cockpit...</p>
        </div>
      </div>
    )
  }

  if (fehler || !data) {
    return <div className="text-status-error p-4">{fehler || 'Fehler'}</div>
  }

  const { kpis, prognose, firmen, naechsteFaelligkeiten, offenePosten, unfaelleOffen } = data
  const monat = new Date().toLocaleString('de-AT', { month: 'long', year: 'numeric' })

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-h1 text-neutral-dark">Cockpit</h1>
        <p className="text-sm text-neutral mt-1">{monat}</p>
      </div>

      {/* Unfall-Banner */}
      {unfaelleOffen > 0 && (
        <div className="flex items-start gap-3 p-4 bg-[#fdeaea] border border-status-error rounded-card">
          <ShieldAlert size={20} className="text-status-error shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-status-error text-sm">
              {unfaelleOffen} offene{unfaelleOffen === 1 ? 'r' : ''} Arbeitsunfall gemeldet
            </div>
            <div className="text-xs text-neutral mt-0.5">
              Per E-Mail eingehende Unfallmeldungen wurden automatisch erfasst und müssen bearbeitet werden.{' '}
              <Link href="/berichte" className="underline font-medium">Zum Jahresbericht</Link>
            </div>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Monatsumsatz"
          value={formatGeld(kpis.monatsumsatz)}
          icon={<Euro size={18} />}
          farbe="gruen"
        />
        <KPICard
          label="Offene Posten"
          value={`${kpis.offenePostenAnzahl}× ${formatGeld(kpis.offenePostenSumme)}`}
          icon={<AlertTriangle size={18} />}
          farbe={kpis.offenePostenAnzahl > 0 ? 'amber' : 'gruen'}
        />
        <KPICard
          label="Stunden diesen Monat"
          value={formatStunden(kpis.stundenDiesesMonat)}
          icon={<Clock size={18} />}
          farbe="blau"
        />
        <KPICard
          label="Jahresvolumen vertragl."
          value={prognose.jahresvolumenSoll > 0 ? formatGeld(prognose.jahresvolumenSoll) : (kpis.jahresPrognose ? formatGeld(kpis.jahresPrognose) : '–')}
          icon={<TrendingUp size={18} />}
          farbe="lila"
        />
      </div>

      {/* Jahresprognose */}
      {(prognose.jahresstundenSoll > 0 || prognose.jahresUmsatzIst > 0) && (
        <PrognoseKarte prognose={prognose} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Firmen-Liste */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-h2 text-neutral-dark">Firmen</h2>
            <Link href="/firmen">
              <Button variant="ghost" size="sm">Alle anzeigen <ChevronRight size={14} /></Button>
            </Link>
          </div>

          {firmen.length === 0 ? (
            <div className="text-sm text-neutral-placeholder p-4 bg-white rounded-card border border-neutral-border">
              Noch keine aktiven Firmen. <Link href="/firmen" className="text-primary underline">Firma anlegen</Link>
            </div>
          ) : (
            firmen.map(firma => <FirmaCard key={firma.id} firma={firma} />)
          )}
        </div>

        {/* Rechte Spalte */}
        <div className="space-y-6">
          {/* Offene Posten */}
          {offenePosten.length > 0 && (
            <div>
              <h2 className="text-h2 text-neutral-dark mb-3">Offene Rechnungen</h2>
              <div className="space-y-2">
                {offenePosten.slice(0, 5).map(r => (
                  <div key={r.id} className="bg-white rounded-card border border-neutral-border p-3 text-sm">
                    <div className="font-medium text-neutral-dark">{r.firma.name}</div>
                    <div className="flex justify-between mt-1">
                      <span className="text-neutral">{r.rechnungsnummer ?? 'Entwurf'}</span>
                      <span
                        className={r.faelligkeit && istUeberfaellig(r.faelligkeit) ? 'text-status-error font-medium' : 'text-neutral'}
                      >
                        {formatGeld(Number(r.brutto))}
                      </span>
                    </div>
                    {r.faelligkeit && (
                      <div className={`text-xs mt-1 ${istUeberfaellig(r.faelligkeit) ? 'text-status-error' : 'text-neutral-placeholder'}`}>
                        Fällig: {formatDatumKurz(r.faelligkeit)}
                        {istUeberfaellig(r.faelligkeit) && ' ⚡ ÜBERFÄLLIG'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Wiedervorlagen */}
          {naechsteFaelligkeiten.length > 0 && (
            <div>
              <h2 className="text-h2 text-neutral-dark mb-3">Fälligkeiten</h2>
              <div className="space-y-2">
                {naechsteFaelligkeiten.slice(0, 6).map(wv => {
                  const ueberfaellig = istUeberfaellig(wv.faellig)
                  const baldFaellig = istBaldFaellig(wv.faellig, 7)
                  return (
                    <div
                      key={wv.id}
                      className={`bg-white rounded-card border p-3 text-sm ${
                        ueberfaellig ? 'border-status-error' : baldFaellig ? 'border-status-warning' : 'border-neutral-border'
                      }`}
                    >
                      <div className="font-medium text-neutral-dark truncate">{wv.titel}</div>
                      {wv.firma && <div className="text-xs text-neutral mt-0.5">{wv.firma.name}</div>}
                      <div className={`text-xs mt-1 ${ueberfaellig ? 'text-status-error' : 'text-neutral-placeholder'}`}>
                        {ueberfaellig ? '⚡ ' : baldFaellig ? '⏰ ' : ''}{formatDatumKurz(wv.faellig)}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Jahresprognose-Karte ─────────────────────────────────────────────────────

function PrognoseKarte({ prognose }: { prognose: Prognose }) {
  const istProzent = prognose.jahresstundenSoll > 0
    ? Math.min(100, Math.round((prognose.jahresstundenIst / prognose.jahresstundenSoll) * 100))
    : 0
  const umsatzProzent = prognose.jahresvolumenSoll > 0
    ? Math.min(100, Math.round((prognose.jahresUmsatzIst / prognose.jahresvolumenSoll) * 100))
    : 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target size={16} className="text-violet-500" />
          Jahresprognose {new Date().getFullYear()}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Umsatzprognose */}
          <div className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-xl font-bold text-neutral-dark">
                  {prognose.jahresvolumenSoll > 0 ? formatGeld(prognose.jahresvolumenSoll) : '–'}
                </div>
                <div className="text-xs text-neutral-placeholder mt-0.5">Vertragliches Jahresvolumen</div>
              </div>
              <div>
                <div className="text-xl font-bold text-primary">
                  {formatGeld(prognose.jahresUmsatzIst)}
                </div>
                <div className="text-xs text-neutral-placeholder mt-0.5">Bisher verrechnet</div>
              </div>
              <div>
                <div className="text-xl font-bold text-neutral-dark">
                  {formatGeld(Math.max(0, prognose.jahresvolumenSoll - prognose.jahresUmsatzIst))}
                </div>
                <div className="text-xs text-neutral-placeholder mt-0.5">Noch offen</div>
              </div>
            </div>

            {prognose.jahresvolumenSoll > 0 && (
              <div>
                <div className="flex justify-between text-xs text-neutral mb-1.5">
                  <span>Umsatz-Fortschritt</span>
                  <span className="font-medium">{umsatzProzent}%</span>
                </div>
                <div className="w-full bg-neutral-border rounded-full h-2">
                  <div
                    className="bg-violet-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${umsatzProzent}%` }}
                  />
                </div>
              </div>
            )}

            {prognose.jahresstundenSoll > 0 && (
              <div>
                <div className="flex justify-between text-xs text-neutral mb-1.5">
                  <span>
                    Stunden: {formatStunden(prognose.jahresstundenIst)} von {formatStunden(prognose.jahresstundenSoll)} vertragl. Std.
                  </span>
                  <span className="font-medium">{istProzent}%</span>
                </div>
                <div className="w-full bg-neutral-border rounded-full h-2">
                  <div
                    className="bg-blue-400 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${istProzent}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Top-Firmen nach Volumen */}
          {prognose.firmen.length > 0 && (
            <div>
              <div className="text-xs font-medium text-neutral-placeholder uppercase tracking-wide mb-2">
                Top Firmen nach Volumen
              </div>
              <div className="space-y-2">
                {prognose.firmen
                  .sort((a, b) => b.volumen - a.volumen)
                  .slice(0, 4)
                  .map(f => {
                    const sollGesamt = f.sollAmed + f.sollAfa
                    const istGesamt = f.istAmed + f.istAfa
                    const pct = sollGesamt > 0 ? Math.min(100, Math.round((istGesamt / sollGesamt) * 100)) : 0
                    return (
                      <div key={f.id}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-neutral-dark truncate max-w-[120px]" title={f.name}>{f.name}</span>
                          <span className="text-neutral shrink-0">{formatGeld(f.volumen)}</span>
                        </div>
                        <div className="w-full bg-neutral-border rounded-full h-1.5">
                          <div
                            className="bg-emerald-400 h-1.5 rounded-full transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KPICard({ label, value, icon, farbe }: {
  label: string; value: string; icon: React.ReactNode; farbe: 'gruen' | 'amber' | 'rot' | 'grau' | 'blau' | 'lila'
}) {
  const schemes: Record<string, { card: string; glow: string; badge: string }> = {
    gruen: {
      card: 'bg-[#EDFDF5]',
      glow: '0 8px 32px rgba(16, 185, 129, 0.22)',
      badge: 'bg-emerald-100 text-emerald-600',
    },
    amber: {
      card: 'bg-[#FFFBF0]',
      glow: '0 8px 32px rgba(245, 158, 11, 0.22)',
      badge: 'bg-amber-100 text-amber-600',
    },
    rot: {
      card: 'bg-[#FFF5F5]',
      glow: '0 8px 32px rgba(239, 68, 68, 0.18)',
      badge: 'bg-red-100 text-red-500',
    },
    grau: {
      card: 'bg-[#F8F9FB]',
      glow: '0 4px 20px rgba(0, 0, 0, 0.07)',
      badge: 'bg-slate-100 text-slate-500',
    },
    blau: {
      card: 'bg-[#EFF6FF]',
      glow: '0 8px 32px rgba(59, 130, 246, 0.20)',
      badge: 'bg-blue-100 text-blue-600',
    },
    lila: {
      card: 'bg-[#F5F3FF]',
      glow: '0 8px 32px rgba(139, 92, 246, 0.20)',
      badge: 'bg-violet-100 text-violet-600',
    },
  }
  const s = schemes[farbe] ?? schemes.grau
  return (
    <div
      className={`rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 ${s.card}`}
      style={{ boxShadow: s.glow }}
    >
      <div className="flex items-start justify-between mb-4">
        <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${s.badge}`}>
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold text-neutral-dark mb-1 truncate">{value}</div>
      <div className="text-xs text-neutral-placeholder font-medium uppercase tracking-wide">{label}</div>
    </div>
  )
}

// ─── Firma Card ───────────────────────────────────────────────────────────────

function FirmaCard({ firma }: { firma: FirmaKompakt }) {
  const konto = firma.stundenkonten[0]
  const prozent = konto
    ? stundenProzent(Number(konto.istAmed), Number(konto.sollAmed))
    : 0
  const letzterEintrag = firma.eintraege[0]
  const statusColor = firmaStatusToColor(firma.status)
  const accentColors = {
    gruen: 'border-l-emerald-400',
    amber: 'border-l-amber-400',
    rot: 'border-l-red-400',
    grau: 'border-l-slate-300',
  }
  const badgeColors = {
    gruen: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
    rot: 'bg-red-100 text-red-600',
    grau: 'bg-slate-100 text-slate-500',
  }
  const initials = firma.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <Card className={`border-l-4 ${accentColors[statusColor]}`}>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${badgeColors[statusColor]}`}>
            {initials}
          </div>
          <CardTitle className="truncate">{firma.name}</CardTitle>
        </div>
        <div className="flex gap-1 shrink-0">
          <Link href={`/firmen/${firma.id}/akte`}>
            <Button variant="ghost" size="sm" title="Akte öffnen"><FileText size={14} /></Button>
          </Link>
          <Link href={`/firmen/${firma.id}/rechnung`}>
            <Button variant="ghost" size="sm" title="Rechnung"><Euro size={14} /></Button>
          </Link>
          <Link href={`/firmen/${firma.id}`}>
            <Button variant="ghost" size="sm" title="Details"><Building2 size={14} /></Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {konto && Number(konto.sollAmed) > 0 && (
          <div className="mb-3">
            <ProgressBar
              value={prozent}
              label={`AMED: ${formatStunden(Number(konto.istAmed))}/${formatStunden(Number(konto.sollAmed))}`}
            />
          </div>
        )}
        <div className="text-xs text-neutral">
          {letzterEintrag
            ? `Letzter Eintrag: ${formatDatumKurz(letzterEintrag.datum)} ${eintragTypLabel(letzterEintrag.typ)}`
            : 'Noch kein Eintrag'}
        </div>
      </CardContent>
    </Card>
  )
}
