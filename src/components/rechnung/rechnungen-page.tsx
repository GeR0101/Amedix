'use client'

import { useEffect, useState, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDatumKurz, formatDatum, formatGeld, istUeberfaellig, istBaldFaellig } from '@/lib/utils'
import {
  Euro, Check, Send, Clock, Download, Printer, AlertTriangle,
  FileText, Filter, ChevronDown, Mail, Plus
} from 'lucide-react'
import Link from 'next/link'

interface Rechnung {
  id: string
  rechnungsnummer: string | null
  monat: number
  jahr: number
  status: string
  brutto: any
  summeNettoUstPflichtig: any
  summeNettoUstFrei: any
  ustBetrag: any
  faelligkeit: string | null
  ausstelldatum: string | null
  bezahltAm: string | null
  notiz: string | null
  firma: { id: string; name: string }
  posten: Array<{
    id: string
    datum: string
    beschreibung: string
    stunden: any
    stundensatz: any
    betrag: any
    offSite: boolean
  }>
}

const STATUS_CFG: Record<string, { label: string; badge: any; icon: React.ReactNode }> = {
  ENTWURF:    { label: 'Entwurf',    badge: 'grau',  icon: <Clock size={12} /> },
  VERSENDET:  { label: 'Versendet',  badge: 'amber', icon: <Send size={12} /> },
  BEZAHLT:    { label: 'Bezahlt',    badge: 'gruen', icon: <Check size={12} /> },
  UEBERFAELLIG: { label: 'Überfällig', badge: 'rot', icon: <AlertTriangle size={12} /> },
  STORNIERT:  { label: 'Storniert',  badge: 'grau',  icon: null },
}

const MONATE = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez']

export function RechnungenPage() {
  const [rechnungen, setRechnungen] = useState<Rechnung[]>([])
  const [loading, setLoading] = useState(true)
  const [ausgewaehlt, setAusgewaehlt] = useState<Rechnung | null>(null)
  const [statusFilter, setStatusFilter] = useState('ALLE')
  const [aktionLoading, setAktionLoading] = useState(false)
  const [mahnungModal, setMahnungModal] = useState<Rechnung | null>(null)

  const lade = useCallback(() => {
    setLoading(true)
    fetch('/api/rechnungen')
      .then(r => r.json())
      .then(d => {
        setRechnungen(d)
        if (d.length > 0 && !ausgewaehlt) setAusgewaehlt(d[0])
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { lade() }, [lade])

  const gefiltert = statusFilter === 'ALLE' ? rechnungen : rechnungen.filter(r => r.status === statusFilter)

  // KPI-Summen
  const offeneSumme = rechnungen.filter(r => r.status === 'VERSENDET').reduce((s, r) => s + Number(r.brutto), 0)
  const bezahltDiesJahr = rechnungen.filter(r => r.status === 'BEZAHLT' && r.jahr === new Date().getFullYear()).reduce((s, r) => s + Number(r.brutto), 0)
  const entwuerfe = rechnungen.filter(r => r.status === 'ENTWURF').length
  const ueberfaellig = rechnungen.filter(r => r.status === 'VERSENDET' && r.faelligkeit && istUeberfaellig(r.faelligkeit)).length

  async function aktion(id: string, typ: 'finalisieren' | 'bezahlt') {
    setAktionLoading(true)
    const res = await fetch('/api/rechnungen', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, aktion: typ }),
    })
    if (res.ok) {
      const updated = await res.json()
      setRechnungen(prev => prev.map(r => r.id === id ? { ...r, ...updated } : r))
      setAusgewaehlt(prev => prev?.id === id ? { ...prev, ...updated } : prev)
    }
    setAktionLoading(false)
  }

  function exportCSV() {
    const zeilen = [
      ['Rechnungsnummer', 'Firma', 'Monat', 'Jahr', 'Status', 'Netto USt-pflichtig', 'Netto USt-frei', 'USt', 'Brutto', 'Ausgestellt', 'Fälligkeit', 'Bezahlt am'],
      ...rechnungen.map(r => [
        r.rechnungsnummer ?? `Entwurf ${MONATE[r.monat-1]} ${r.jahr}`,
        r.firma.name,
        MONATE[r.monat-1],
        r.jahr,
        STATUS_CFG[r.status]?.label ?? r.status,
        Number(r.summeNettoUstPflichtig).toFixed(2),
        Number(r.summeNettoUstFrei).toFixed(2),
        Number(r.ustBetrag).toFixed(2),
        Number(r.brutto).toFixed(2),
        r.ausstelldatum ? formatDatum(r.ausstelldatum) : '',
        r.faelligkeit ? formatDatum(r.faelligkeit) : '',
        r.bezahltAm ? formatDatum(r.bezahltAm) : '',
      ])
    ]
    const csv = zeilen.map(z => z.map(v => `"${v}"`).join(';')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `amedix-rechnungen-${new Date().getFullYear()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-h1 text-neutral-dark">Rechnungen</h1>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={exportCSV}>
            <Download size={14} /> CSV Export
          </Button>
        </div>
      </div>

      {/* KPI-Streifen */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Offen (versendet)', value: formatGeld(offeneSumme), farbe: offeneSumme > 0 ? 'text-status-warning' : 'text-primary' },
          { label: 'Überfällig', value: `${ueberfaellig} Rechnung${ueberfaellig !== 1 ? 'en' : ''}`, farbe: ueberfaellig > 0 ? 'text-status-error' : 'text-primary' },
          { label: 'Entwürfe', value: `${entwuerfe} offen`, farbe: 'text-neutral' },
          { label: `Einnahmen ${new Date().getFullYear()}`, value: formatGeld(bezahltDiesJahr), farbe: 'text-primary' },
        ].map(k => (
          <Card key={k.label}>
            <CardContent className="py-3">
              <div className="text-xs text-neutral-placeholder uppercase tracking-wide mb-1">{k.label}</div>
              <div className={`text-lg font-bold ${k.farbe}`}>{k.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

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
            {s === 'ALLE' ? 'Alle' : STATUS_CFG[s]?.label ?? s}
            {s !== 'ALLE' && (
              <span className="ml-1 opacity-60">
                ({rechnungen.filter(r => s === 'UEBERFAELLIG'
                  ? r.status === 'VERSENDET' && r.faelligkeit && istUeberfaellig(r.faelligkeit)
                  : r.status === s).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center gap-3 text-neutral text-sm p-4">
          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          Lade Rechnungen...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Liste */}
          <div className="lg:col-span-2 space-y-2 max-h-[calc(100vh-320px)] overflow-y-auto pr-1">
            {gefiltert.length === 0 ? (
              <div className="text-sm text-neutral-placeholder p-8 text-center border border-dashed border-neutral-border rounded-card">
                Keine Rechnungen gefunden.
              </div>
            ) : gefiltert.map(r => {
              const cfg = STATUS_CFG[r.status]
              const ueberfaelligR = r.faelligkeit && istUeberfaellig(r.faelligkeit) && r.status === 'VERSENDET'
              const baldFaelligR = r.faelligkeit && istBaldFaellig(r.faelligkeit, 7) && !ueberfaelligR && r.status === 'VERSENDET'
              return (
                <button
                  key={r.id}
                  onClick={() => setAusgewaehlt(r)}
                  className={`w-full text-left p-3 rounded-card border transition-all ${
                    ausgewaehlt?.id === r.id
                      ? 'border-primary bg-primary/5'
                      : ueberfaelligR ? 'border-status-error bg-[#fdeaea] hover:border-status-error'
                      : baldFaelligR ? 'border-status-warning/50 hover:border-status-warning'
                      : 'border-neutral-border bg-white hover:border-neutral'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-sm text-neutral-dark">
                      {r.rechnungsnummer ?? `${MONATE[r.monat-1]} ${r.jahr}`}
                    </span>
                    <Badge variant={cfg?.badge ?? 'grau'} className="gap-1 text-xs">
                      {cfg?.icon}{cfg?.label}
                    </Badge>
                  </div>
                  <div className="text-xs text-neutral">{r.firma.name}</div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-sm font-semibold text-neutral-dark">{formatGeld(Number(r.brutto))}</span>
                    {r.faelligkeit && (
                      <span className={`text-xs ${ueberfaelligR ? 'text-status-error font-medium' : 'text-neutral-placeholder'}`}>
                        {ueberfaelligR ? '⚡ Überfällig' : baldFaelligR ? `⏰ ${formatDatumKurz(r.faelligkeit)}` : formatDatumKurz(r.faelligkeit)}
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>

          {/* Detail */}
          {ausgewaehlt ? (
            <div className="lg:col-span-3">
              <RechnungDetail
                rechnung={ausgewaehlt}
                onAktion={aktion}
                aktionLoading={aktionLoading}
                onMahnung={() => setMahnungModal(ausgewaehlt)}
              />
            </div>
          ) : (
            <div className="lg:col-span-3 flex items-center justify-center h-48 text-neutral-placeholder text-sm border border-dashed border-neutral-border rounded-card">
              Rechnung aus der Liste auswählen
            </div>
          )}
        </div>
      )}

      {/* Mahnung Modal */}
      {mahnungModal && (
        <MahnungModal rechnung={mahnungModal} onClose={() => setMahnungModal(null)} />
      )}
    </div>
  )
}

// ─── Rechnung Detail ──────────────────────────────────────────────────────────

function RechnungDetail({
  rechnung, onAktion, aktionLoading, onMahnung
}: {
  rechnung: Rechnung
  onAktion: (id: string, typ: 'finalisieren' | 'bezahlt') => void
  aktionLoading: boolean
  onMahnung: () => void
}) {
  const ueberfaellig = rechnung.faelligkeit && istUeberfaellig(rechnung.faelligkeit) && rechnung.status === 'VERSENDET'

  function drucken() {
    window.open(`/rechnungen/${rechnung.id}/drucken`, '_blank')
  }

  return (
    <Card className={ueberfaellig ? 'border-status-error' : ''}>
      <CardHeader>
        <div>
          <div className="flex items-center gap-3 mb-1">
            <Badge variant={STATUS_CFG[rechnung.status]?.badge ?? 'grau'} className="gap-1">
              {STATUS_CFG[rechnung.status]?.icon}
              {STATUS_CFG[rechnung.status]?.label}
            </Badge>
            {ueberfaellig && (
              <Badge variant="rot" className="gap-1">
                <AlertTriangle size={10} /> Überfällig
              </Badge>
            )}
          </div>
          <CardTitle>
            {rechnung.rechnungsnummer ?? `${MONATE[rechnung.monat-1]} ${rechnung.jahr} (Entwurf)`}
          </CardTitle>
          <div className="text-sm text-neutral mt-0.5">{rechnung.firma.name}</div>
          {rechnung.ausstelldatum && (
            <div className="text-xs text-neutral-placeholder mt-1">
              Ausgestellt: {formatDatum(rechnung.ausstelldatum)}
              {rechnung.faelligkeit && ` · Fälligkeit: ${formatDatum(rechnung.faelligkeit)}`}
              {rechnung.bezahltAm && ` · Bezahlt: ${formatDatum(rechnung.bezahltAm)}`}
            </div>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="secondary" size="sm" onClick={drucken}>
            <Printer size={14} /> Drucken / PDF
          </Button>
          {rechnung.status === 'VERSENDET' && (
            <Button variant="secondary" size="sm" onClick={onMahnung}>
              <Mail size={14} /> Mahnung
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent>
        {/* Posten-Tabelle */}
        <table className="w-full text-sm mb-4">
          <thead>
            <tr className="text-xs text-neutral-placeholder border-b border-neutral-border">
              <th className="text-left py-2 font-normal">Datum</th>
              <th className="text-left py-2 font-normal">Leistung</th>
              <th className="text-right py-2 font-normal">Std</th>
              <th className="text-right py-2 font-normal">Satz</th>
              <th className="text-right py-2 font-normal">Betrag</th>
            </tr>
          </thead>
          <tbody>
            {rechnung.posten.map(p => (
              <tr key={p.id} className="border-b border-neutral-border last:border-0">
                <td className="py-2 text-xs font-mono text-neutral-placeholder">{formatDatumKurz(p.datum)}</td>
                <td className="py-2 text-neutral-dark">
                  {p.beschreibung}
                  {p.offSite && <span className="ml-1 text-xs text-neutral-placeholder">(off-site)</span>}
                </td>
                <td className="py-2 text-right text-neutral">{Number(p.stunden).toFixed(2)}</td>
                <td className="py-2 text-right text-neutral">€{Number(p.stundensatz)}</td>
                <td className="py-2 text-right font-medium text-neutral-dark">{formatGeld(Number(p.betrag))}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Summen (exakt nach Design Brief + 90/10 Regel) */}
        <div className="border-t border-neutral-border pt-3 space-y-1.5 text-sm">
          <div className="flex justify-between text-neutral">
            <span>Netto 90% USt-pflichtig:</span>
            <span>{formatGeld(Number(rechnung.summeNettoUstPflichtig))}</span>
          </div>
          <div className="flex justify-between text-neutral">
            <span>+ USt (20%):</span>
            <span>{formatGeld(Number(rechnung.ustBetrag))}</span>
          </div>
          <div className="flex justify-between text-neutral text-xs">
            <span>Netto 10% USt-frei:</span>
            <span>{formatGeld(Number(rechnung.summeNettoUstFrei))}</span>
          </div>
          <div className="flex justify-between font-bold text-neutral-dark border-t border-neutral-border pt-2 mt-1">
            <span className="uppercase tracking-wide text-sm">Brutto</span>
            <span className="text-xl">{formatGeld(Number(rechnung.brutto))}</span>
          </div>
        </div>

        {/* Aktionen */}
        <div className="flex gap-3 mt-4 pt-4 border-t border-neutral-border flex-wrap">
          {rechnung.status === 'ENTWURF' && (
            <Button onClick={() => onAktion(rechnung.id, 'finalisieren')} disabled={aktionLoading}>
              <Send size={14} /> Monat abschließen & versenden
            </Button>
          )}
          {rechnung.status === 'VERSENDET' && (
            <Button variant="secondary" onClick={() => onAktion(rechnung.id, 'bezahlt')} disabled={aktionLoading}>
              <Check size={14} /> Als bezahlt markieren
            </Button>
          )}
          {rechnung.status === 'BEZAHLT' && (
            <div className="flex items-center gap-2 text-sm text-status-success">
              <Check size={16} /> Bezahlt {rechnung.bezahltAm ? `am ${formatDatum(rechnung.bezahltAm)}` : ''}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Mahnung Modal ────────────────────────────────────────────────────────────

function MahnungModal({ rechnung, onClose }: { rechnung: Rechnung; onClose: () => void }) {
  const [stufe, setStufe] = useState<'1' | '2'>('1')
  const [copied, setCopied] = useState(false)

  const heute = formatDatum(new Date())
  const frist = formatDatum(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))

  const text1 = `Graz, ${heute}

ZAHLUNGSERINNERUNG

Sehr geehrte Damen und Herren,

zu unserer Rechnung ${rechnung.rechnungsnummer ?? 'ohne Nummer'} vom ${rechnung.ausstelldatum ? formatDatum(rechnung.ausstelldatum) : '—'} über ${formatGeld(Number(rechnung.brutto))} ist leider noch kein Zahlungseingang verbucht.

Bitte überweisen Sie den offenen Betrag bis ${frist} auf unser Konto.

IBAN: [IBAN eintragen]

Mit freundlichen Grüßen
Dr. Tanja Theuermann
ARBEITSMEDIZIN-GRAZ`

  const text2 = `Graz, ${heute}

MAHNUNG

Sehr geehrte Damen und Herren,

trotz unserer Zahlungserinnerung ist unser Rechnungsbetrag von ${formatGeld(Number(rechnung.brutto))} (Rechnung ${rechnung.rechnungsnummer ?? '—'}) noch immer offen.

Wir fordern Sie dringend auf, den Betrag bis ${frist} zu überweisen. Bei weiterer Nichtzahlung behalten wir uns rechtliche Schritte vor.

IBAN: [IBAN eintragen]

Mit freundlichen Grüßen
Dr. Tanja Theuermann
ARBEITSMEDIZIN-GRAZ`

  const text = stufe === '1' ? text1 : text2

  function copy() {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-card border border-neutral-border shadow-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-neutral-border">
          <div>
            <h2 className="text-h2 text-neutral-dark">Mahnung generieren</h2>
            <div className="text-sm text-neutral mt-0.5">{rechnung.firma.name} · {rechnung.rechnungsnummer ?? 'Entwurf'} · {formatGeld(Number(rechnung.brutto))}</div>
          </div>
          <button onClick={onClose} className="text-neutral hover:text-neutral-dark text-xl font-light">✕</button>
        </div>

        <div className="p-6 space-y-4">
          {/* Stufe auswählen */}
          <div className="flex gap-3">
            {([['1', 'Zahlungserinnerung'], ['2', 'Mahnung (2. Stufe)']] as const).map(([s, l]) => (
              <button
                key={s}
                onClick={() => setStufe(s)}
                className={`flex-1 py-2 px-4 rounded border text-sm font-medium transition-colors ${
                  stufe === s ? 'bg-primary text-white border-primary' : 'border-neutral-border text-neutral hover:border-primary'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          {/* Vorschau */}
          <div className="bg-neutral-bg rounded border border-neutral-border p-4">
            <pre className="text-xs text-neutral-dark font-mono whitespace-pre-wrap leading-relaxed">{text}</pre>
          </div>

          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={onClose}>Schließen</Button>
            <Button onClick={copy}>
              <Mail size={14} /> {copied ? '✓ Kopiert!' : 'Text kopieren'}
            </Button>
          </div>

          <p className="text-xs text-neutral-placeholder text-center">
            Mail-Assistent kommt in Sprint 9 — Mahnung direkt versenden.
          </p>
        </div>
      </div>
    </div>
  )
}
