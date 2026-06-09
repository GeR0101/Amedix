'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDatum, formatStunden, eintragTypLabel } from '@/lib/utils'
import {
  ArrowLeft, ChevronLeft, ChevronRight, Printer,
  Clock, FileText, BookOpen
} from 'lucide-react'

const MONATE = [
  'Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
]

interface Eintrag {
  id: string
  datum: string
  stundenAmed: any
  stundenAfa: any
  typ: string
  ort: string | null
  beschreibung: string | null
  freigegeben: boolean
  autor: { name: string | null; kuerzel: string }
}

interface Firma {
  id: string
  name: string
  kurzname: string | null
  strasse: string | null
  plz: string | null
  ort: string | null
  branche: string | null
  mitarbeiterAnzahl: number | null
  stundensatzAmed: any
  praeventionszeitAmed: any
  stundenkonten: Array<{ istAmed: any; sollAmed: any }>
  personen: Array<{ id: string; vorname: string; nachname: string; funktion: string | null; ersthelfer: boolean }>
}

const TYP_FARBE: Record<string, string> = {
  BEGEHUNG: 'bg-blue-50 text-blue-700 border-blue-200',
  UNTERSUCHUNG: 'bg-purple-50 text-purple-700 border-purple-200',
  UNTERWEISUNG: 'bg-green-50 text-green-700 border-green-200',
  IMPFUNG: 'bg-teal-50 text-teal-700 border-teal-200',
  ASA_SITZUNG: 'bg-orange-50 text-orange-700 border-orange-200',
  EVAL_PSYCHISCH: 'bg-pink-50 text-pink-700 border-pink-200',
  VORBEREITUNG: 'bg-gray-50 text-gray-600 border-gray-200',
  ARBEITSINSPEKTORAT: 'bg-red-50 text-red-700 border-red-200',
  SONSTIGES: 'bg-gray-50 text-gray-600 border-gray-200',
}

export function MonatsberichtView({
  firma, eintraege, monat, jahr
}: {
  firma: Firma
  eintraege: Eintrag[]
  monat: number
  jahr: number
}) {
  const router = useRouter()

  const gesamtStunden = eintraege.reduce((s, e) => s + Number(e.stundenAmed), 0)
  const konto = firma.stundenkonten[0]
  const jahresIst = konto ? Number(konto.istAmed) : 0
  const jahresSoll = konto ? Number(konto.sollAmed) : 0

  // Monat navigieren
  function gehe(richtung: -1 | 1) {
    let nm = monat + richtung
    let nj = jahr
    if (nm < 1) { nm = 12; nj-- }
    if (nm > 12) { nm = 1; nj++ }
    router.push(`/berichte/${firma.id}/monatsbericht?monat=${nm}&jahr=${nj}`)
  }

  const prevMonat = monat === 1 ? 12 : monat - 1
  const prevJahr = monat === 1 ? jahr - 1 : jahr

  return (
    <div className="space-y-6">
      {/* Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft size={16} /> Zurück
          </Button>
          <div>
            <h1 className="text-h1 text-neutral-dark">
              Tätigkeitsbericht — {MONATE[monat - 1]} {jahr}
            </h1>
            <p className="text-sm text-neutral mt-0.5">{firma.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Monatsnavigation */}
          <div className="flex items-center border border-neutral-border rounded overflow-hidden">
            <button
              onClick={() => gehe(-1)}
              className="px-2 py-1.5 hover:bg-neutral-bg transition-colors border-r border-neutral-border"
              title="Vormonat"
            >
              <ChevronLeft size={16} className="text-neutral" />
            </button>
            <span className="px-3 py-1.5 text-sm text-neutral-dark font-medium min-w-[140px] text-center">
              {MONATE[monat - 1]} {jahr}
            </span>
            <button
              onClick={() => gehe(1)}
              className="px-2 py-1.5 hover:bg-neutral-bg transition-colors border-l border-neutral-border"
              title="Nächster Monat"
            >
              <ChevronRight size={16} className="text-neutral" />
            </button>
          </div>

          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer size={14} /> Drucken
          </Button>

          <Link href={`/berichte/${firma.id}/jahresbericht`}>
            <Button size="sm" variant="secondary">
              <BookOpen size={14} /> Jahres-Tätigkeitsbericht {jahr}
            </Button>
          </Link>
        </div>
      </div>

      {/* Kennzahlen */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Einträge diesen Monat', value: eintraege.length, icon: <FileText size={16} /> },
          { label: 'Stunden diesen Monat', value: formatStunden(gesamtStunden), icon: <Clock size={16} /> },
          { label: 'Jahresstunden IST', value: formatStunden(jahresIst), icon: <Clock size={16} /> },
        ].map(k => (
          <Card key={k.label}>
            <CardContent className="py-3">
              <div className="flex items-center gap-2">
                <div className={k.alert ? 'text-status-warning' : 'text-primary'}>{k.icon}</div>
                <div>
                  <div className="text-xs text-neutral-placeholder">{k.label}</div>
                  <div className={`text-lg font-bold ${k.alert ? 'text-status-warning' : 'text-neutral-dark'}`}>
                    {k.value}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Jahres-Präventionszeit */}
      {konto && jahresSoll > 0 && (
        <Card>
          <CardContent className="py-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-placeholder">Präventionszeit {jahr} gesamt:</span>
              <div className="flex items-center gap-3">
                <div className="w-48 bg-neutral-border rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.round((jahresIst / jahresSoll) * 100))}%` }}
                  />
                </div>
                <span className="font-medium text-neutral-dark">
                  {formatStunden(jahresIst)} / {formatStunden(jahresSoll)}
                  <span className="text-neutral-placeholder ml-1">
                    ({Math.round((jahresIst / jahresSoll) * 100)}%)
                  </span>
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Einträge dieses Monats */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Leistungen {MONATE[monat - 1]} {jahr}</span>
            <span className="text-sm font-normal text-neutral-placeholder">
              {eintraege.length} {eintraege.length === 1 ? 'Eintrag' : 'Einträge'} · {formatStunden(gesamtStunden)} gesamt
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {eintraege.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-neutral-placeholder">
              Keine Einträge in {MONATE[monat - 1]} {jahr}.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-border bg-neutral-bg">
                  <th className="text-left py-2 px-4 font-medium text-neutral-placeholder text-xs">Datum</th>
                  <th className="text-left py-2 px-4 font-medium text-neutral-placeholder text-xs">Typ</th>
                  <th className="text-left py-2 px-4 font-medium text-neutral-placeholder text-xs">Beschreibung / Ort</th>
                  <th className="text-right py-2 px-4 font-medium text-neutral-placeholder text-xs">Stunden</th>
                  <th className="text-left py-2 px-4 font-medium text-neutral-placeholder text-xs">Erfasst von</th>
                </tr>
              </thead>
              <tbody>
                {eintraege.map((e, i) => (
                  <tr key={e.id} className={`border-b border-neutral-border last:border-0 ${i % 2 === 0 ? '' : 'bg-neutral-bg/30'}`}>
                    <td className="py-3 px-4 font-mono text-xs text-neutral-placeholder whitespace-nowrap">
                      {formatDatum(e.datum)}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs px-2 py-0.5 rounded border ${TYP_FARBE[e.typ] ?? 'bg-gray-50 text-gray-600 border-gray-200'}`}>
                        {eintragTypLabel(e.typ)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-neutral-dark">
                      {e.beschreibung && <span className="block text-xs">{e.beschreibung}</span>}
                      {e.ort && <span className="text-xs text-neutral-placeholder">{e.ort}</span>}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-neutral-dark whitespace-nowrap">
                      {formatStunden(Number(e.stundenAmed))}
                    </td>
                    <td className="py-3 px-4 text-xs text-neutral-placeholder">
                      {e.autor.kuerzel}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-neutral-border bg-neutral-bg">
                  <td colSpan={3} className="py-2 px-4 text-xs font-medium text-neutral-dark">Gesamt</td>
                  <td className="py-2 px-4 text-right font-bold text-neutral-dark">{formatStunden(gesamtStunden)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Hinweis auf Jahresbericht */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-neutral-dark">Jahres-Tätigkeitsbericht erstellen</div>
              <div className="text-sm text-neutral-placeholder mt-0.5">
                Kompiliert alle monatlichen Tätigkeitsberichte zu einem vollständigen §84 ASchG Jahresbericht
              </div>
            </div>
            <Link href={`/berichte/${firma.id}/jahresbericht`}>
              <Button>
                <BookOpen size={14} /> Jahres-Tätigkeitsbericht {jahr}
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
