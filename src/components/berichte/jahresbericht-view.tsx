'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ProgressBar } from '@/components/ui/progress-bar'
import {
  formatDatum, formatStunden, stundenProzent, eintragTypLabel
} from '@/lib/utils'
import {
  ArrowLeft, BookOpen, Download, ChevronRight, ChevronDown,
  Check, AlertTriangle, Clock, FileText, Users, ShieldCheck, ShieldAlert
} from 'lucide-react'

interface Eintrag {
  id: string
  datum: string
  stundenAmed: number
  typ: string
  ort: string | null
  beschreibung: string | null
  autor: { name: string | null; kuerzel: string }
  massnahmen: Array<{ id: string; titel: string; status: string; prioritaet: string; faellig: string | null; abgeschlossen: string | null }>
}

interface Massnahme {
  id: string
  titel: string
  beschreibung: string | null
  status: string
  prioritaet: string
  faellig: string | null
  abgeschlossen: string | null
}

interface Arbeitsunfall {
  id: string
  datum: string
  beschreibung: string
  person: string | null
  mailVon: string | null
  mailBetreff: string | null
  status: string
  notiz: string | null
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
  stundensatzAmed: number
  praeventionszeitAmed: number
  stundenkonten: Array<{ istAmed: number; sollAmed: number }>
  personen: Array<{ id: string; vorname: string; nachname: string; funktion: string | null; ersthelfer: boolean; ehAblauf: string | null }>
}

const KAPITEL = [
  { nr: 1, titel: 'Vorbemerkung und gesetzliche Grundlagen' },
  { nr: 2, titel: 'Präventionszeitenübersicht' },
  { nr: 3, titel: 'Betrieb und Ansprechpersonen' },
  { nr: 4, titel: 'Schwerpunktthemen & Jahresziele' },
  { nr: 5, titel: 'Betriebsbegehungen' },
  { nr: 6, titel: 'Psychische Belastungsevaluierung' },
  { nr: 7, titel: 'Arbeitsinspektorat & Behörden' },
  { nr: 8, titel: 'Sicherheits- und Gesundheitsschutz-Dokumente' },
  { nr: 9, titel: 'Unfälle und Beinaheunfälle' },
  { nr: 10, titel: 'Unterweisungen & Schulungen' },
  { nr: 11, titel: 'Maßnahmen (offen und abgeschlossen)' },
  { nr: 12, titel: 'Ziele für das kommende Jahr' },
]

export function JahresberichtView({ firma, eintraege, massnahmen, unfaelle = [], jahr }: {
  firma: Firma
  eintraege: Eintrag[]
  massnahmen: Massnahme[]
  unfaelle?: Arbeitsunfall[]
  jahr: number
}) {
  const [aktivesKapitel, setAktivesKapitel] = useState<number | null>(null)
  const [layout, setLayout] = useState<'standard' | 'premium'>('standard')

  const konto = firma.stundenkonten[0]
  const prozent = konto ? stundenProzent(Number(konto.istAmed), Number(konto.sollAmed)) : 0

  const begehungen = eintraege.filter(e => e.typ === 'BEGEHUNG')
  const unterweisungen = eintraege.filter(e => e.typ === 'UNTERWEISUNG')
  const untersuchungen = eintraege.filter(e => e.typ === 'UNTERSUCHUNG')
  const asaSitzungen = eintraege.filter(e => e.typ === 'ASA_SITZUNG')
  const evalPsychisch = eintraege.filter(e => e.typ === 'EVAL_PSYCHISCH')
  const arbeitsinsp = eintraege.filter(e => e.typ === 'ARBEITSINSPEKTORAT')
  const massnahmenOffen = massnahmen.filter(m => m.status === 'OFFEN')
  const massnahmenErledigt = massnahmen.filter(m => m.status === 'ERLEDIGT')

  const gesamtStunden = eintraege.reduce((s, e) => s + Number(e.stundenAmed), 0)
  const unfaelleOffen = unfaelle.filter(u => u.status !== 'ABGESCHLOSSEN')

  function toggle(nr: number) {
    setAktivesKapitel(prev => prev === nr ? null : nr)
  }

  return (
    <div className="space-y-6">
      {/* Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/berichte">
            <Button variant="ghost" size="sm"><ArrowLeft size={16} /> Berichte</Button>
          </Link>
          <div>
            <h1 className="text-h1 text-neutral-dark">Jahresbericht {jahr}</h1>
            <p className="text-sm text-neutral mt-0.5">{firma.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Layout-Schalter */}
          <div className="flex border border-neutral-border rounded overflow-hidden text-xs">
            <button
              onClick={() => setLayout('standard')}
              className={`px-3 py-1.5 ${layout === 'standard' ? 'bg-primary text-white' : 'text-neutral hover:bg-neutral-bg'}`}
            >Standard</button>
            <button
              onClick={() => setLayout('premium')}
              className={`px-3 py-1.5 ${layout === 'premium' ? 'bg-primary text-white' : 'text-neutral hover:bg-neutral-bg'}`}
            >Premium</button>
          </div>
          <Button size="sm">
            <Download size={14} /> Als PDF/DOCX
          </Button>
        </div>
      </div>

      {/* Kennzahlen-Streifen */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Begehungen', value: begehungen.length, icon: <ShieldCheck size={16} /> },
          { label: 'Unterweisungen', value: unterweisungen.length, icon: <Users size={16} /> },
          { label: 'Geleistete Stunden', value: `${formatStunden(gesamtStunden)}`, icon: <Clock size={16} /> },
          { label: 'Offene Maßnahmen', value: massnahmenOffen.length, icon: <AlertTriangle size={16} />, alert: massnahmenOffen.length > 0 },
          ...(unfaelle.length > 0 ? [{ label: 'Arbeitsunfälle', value: unfaelle.length, icon: <ShieldAlert size={16} />, alert: true }] : []),
        ].map(k => (
          <Card key={k.label}>
            <CardContent className="py-3">
              <div className="flex items-center gap-2">
                <div className={`${k.alert ? 'text-status-warning' : 'text-primary'}`}>{k.icon}</div>
                <div>
                  <div className="text-xs text-neutral-placeholder">{k.label}</div>
                  <div className={`text-lg font-bold ${k.alert ? 'text-status-warning' : 'text-neutral-dark'}`}>{k.value}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Präventionszeit */}
      {konto && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <ProgressBar
                  value={prozent}
                  label={`Präventionszeit AMED ${jahr}: ${formatStunden(Number(konto.istAmed))} / ${formatStunden(Number(konto.sollAmed))} Soll`}
                />
              </div>
              <Badge variant={prozent >= 105 ? 'rot' : prozent >= 70 ? 'gruen' : 'amber'}>
                {prozent}% geleistet
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 12 Kapitel */}
      <div className="space-y-2">
        <h2 className="text-h2 text-neutral-dark">Kapitel</h2>
        {KAPITEL.map(kap => (
          <KapitelBlock
            key={kap.nr}
            nr={kap.nr}
            titel={kap.titel}
            offen={aktivesKapitel === kap.nr}
            onToggle={() => toggle(kap.nr)}
          >
            <KapitelInhalt
              nr={kap.nr}
              firma={firma}
              eintraege={eintraege}
              begehungen={begehungen}
              unterweisungen={unterweisungen}
              evalPsychisch={evalPsychisch}
              arbeitsinsp={arbeitsinsp}
              massnahmenOffen={massnahmenOffen}
              massnahmenErledigt={massnahmenErledigt}
              unfaelle={unfaelle}
              konto={konto}
              prozent={prozent}
              gesamtStunden={gesamtStunden}
              jahr={jahr}
            />
          </KapitelBlock>
        ))}
      </div>

      {/* Drucken / Export */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium text-neutral-dark">Bericht fertigstellen</div>
              <div className="text-sm text-neutral-placeholder mt-0.5">
                Druckansicht öffnen → als PDF speichern (Cmd+P / Strg+P)
              </div>
            </div>
            <Button onClick={() => window.print()}>
              <Download size={14} /> Drucken / PDF
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function KapitelBlock({
  nr, titel, offen, onToggle, children
}: {
  nr: number; titel: string; offen: boolean; onToggle: () => void; children: React.ReactNode
}) {
  return (
    <div className="border border-neutral-border rounded-card overflow-hidden">
      <button
        onClick={onToggle}
        className={`w-full flex items-center gap-4 p-4 text-left transition-colors ${
          offen ? 'bg-primary/5 border-b border-neutral-border' : 'bg-white hover:bg-neutral-bg'
        }`}
      >
        <div className={`w-8 h-8 rounded flex items-center justify-center text-sm font-bold shrink-0 ${
          offen ? 'bg-primary text-white' : 'bg-neutral-bg text-neutral'
        }`}>
          {nr}
        </div>
        <span className={`flex-1 font-medium ${offen ? 'text-primary' : 'text-neutral-dark'}`}>
          {titel}
        </span>
        {offen ? <ChevronDown size={16} className="text-primary shrink-0" /> : <ChevronRight size={16} className="text-neutral-placeholder shrink-0" />}
      </button>
      {offen && (
        <div className="p-4 bg-white">
          {children}
        </div>
      )}
    </div>
  )
}

function KapitelInhalt({ nr, firma, eintraege, begehungen, unterweisungen, evalPsychisch, arbeitsinsp, massnahmenOffen, massnahmenErledigt, unfaelle, konto, prozent, gesamtStunden, jahr }: any) {
  switch (nr) {
    case 1: return (
      <div className="prose prose-sm max-w-none text-neutral space-y-3 text-sm">
        <p>
          Dieser Jahresbericht dokumentiert die arbeitsmedizinische Betreuung der <strong>{firma.name}</strong> im
          Berichtsjahr <strong>{jahr}</strong> gemäß § 84 Abs. 3 ArbeitnehmerInnenschutzgesetz (ASchG).
        </p>
        <p>
          Die arbeitsmedizinische Betreuung erfolgte durch Dr. Tanja Theuermann, Fachärztin für Arbeitsmedizin,
          ARBEITSMEDIZIN-GRAZ, Hans Sachs Gasse 12, 8010 Graz.
        </p>
        <p className="text-xs text-neutral-placeholder italic">
          Gesetzliche Grundlage: § 79 ff. ASchG, BGBl. I Nr. 450/1994 i.d.g.F.
          Präventionszeit: § 82a ASchG, AschG-VO BGBl. II Nr. 13/1997.
        </p>
      </div>
    )

    case 2: return (
      <div className="space-y-4 text-sm">
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center p-3 bg-neutral-bg rounded border border-neutral-border">
            <div className="text-2xl font-bold text-primary">{formatStunden(gesamtStunden)}</div>
            <div className="text-xs text-neutral-placeholder mt-1">Geleistet AMED</div>
          </div>
          <div className="text-center p-3 bg-neutral-bg rounded border border-neutral-border">
            <div className="text-2xl font-bold text-neutral-dark">{konto ? formatStunden(Number(konto.sollAmed)) : '—'}</div>
            <div className="text-xs text-neutral-placeholder mt-1">Soll-Stunden</div>
          </div>
          <div className="text-center p-3 bg-neutral-bg rounded border border-neutral-border">
            <div className={`text-2xl font-bold ${prozent >= 105 ? 'text-status-error' : prozent >= 70 ? 'text-status-success' : 'text-status-warning'}`}>
              {prozent}%
            </div>
            <div className="text-xs text-neutral-placeholder mt-1">Erfüllungsgrad</div>
          </div>
        </div>
        {konto && <ProgressBar value={prozent} label={`AMED: ${formatStunden(Number(konto.istAmed))} von ${formatStunden(Number(konto.sollAmed))}`} />}
      </div>
    )

    case 3: return (
      <div className="space-y-3 text-sm">
        <div className="grid grid-cols-2 gap-3">
          <div><span className="text-neutral-placeholder">Betrieb:</span> <strong>{firma.name}</strong></div>
          {firma.branche && <div><span className="text-neutral-placeholder">Branche:</span> {firma.branche}</div>}
          {firma.mitarbeiterAnzahl && <div><span className="text-neutral-placeholder">Mitarbeiter:</span> {firma.mitarbeiterAnzahl}</div>}
          {(firma.plz || firma.ort) && <div><span className="text-neutral-placeholder">Standort:</span> {firma.plz} {firma.ort}</div>}
        </div>
        {firma.personen.length > 0 && (
          <div>
            <div className="font-medium text-neutral-dark mb-2">Ansprechpersonen:</div>
            <div className="space-y-1">
              {firma.personen.map((p: any) => (
                <div key={p.id} className="flex items-center gap-2">
                  <span>{p.vorname} {p.nachname}</span>
                  {p.funktion && <span className="text-neutral-placeholder">({p.funktion})</span>}
                  {p.ersthelfer && <Badge variant="gruen" className="text-xs">EH</Badge>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )

    case 4: return (
      <div className="text-sm text-neutral space-y-2">
        <p>Schwerpunktthemen {jahr} (wird aus Maßnahmen und Einträgen abgeleitet):</p>
        <ul className="list-disc list-inside space-y-1 text-neutral">
          {begehungen.length > 0 && <li>Betriebsbegehungen und Kontrolle der Arbeitsstätten</li>}
          {unterweisungen.length > 0 && <li>Sicherheitsunterweisungen der MitarbeiterInnen</li>}
          {evalPsychisch.length > 0 && <li>Evaluierung psychischer Belastungsfaktoren</li>}
          {massnahmenOffen.length > 0 && <li>Nachverfolgung offener Maßnahmen ({massnahmenOffen.length} offen)</li>}
          <li className="text-neutral-placeholder italic">Weitere Punkte manuell ergänzen...</li>
        </ul>
      </div>
    )

    case 5: return (
      <div className="space-y-3 text-sm">
        {begehungen.length === 0 ? (
          <p className="text-neutral-placeholder italic">Keine Begehungen im Berichtsjahr dokumentiert.</p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-neutral-border">
                <th className="text-left py-2 font-medium text-neutral-placeholder">Datum</th>
                <th className="text-left py-2 font-medium text-neutral-placeholder">Ort</th>
                <th className="text-left py-2 font-medium text-neutral-placeholder">Stunden</th>
                <th className="text-left py-2 font-medium text-neutral-placeholder">Maßnahmen</th>
              </tr>
            </thead>
            <tbody>
              {begehungen.map((e: any) => (
                <tr key={e.id} className="border-b border-neutral-border last:border-0">
                  <td className="py-2 font-mono">{formatDatum(e.datum)}</td>
                  <td className="py-2">{e.ort ?? '—'}</td>
                  <td className="py-2">{formatStunden(Number(e.stundenAmed))}</td>
                  <td className="py-2">{e.massnahmen.length} {e.massnahmen.length === 1 ? 'Maßnahme' : 'Maßnahmen'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    )

    case 6: return (
      <div className="text-sm text-neutral space-y-2">
        {evalPsychisch.length === 0 ? (
          <p className="text-neutral-placeholder italic">
            Im Berichtsjahr {jahr} wurde keine gesonderte Evaluierung psychischer Belastungsfaktoren durchgeführt.
            <br /><br />
            Empfehlung für {jahr + 1}: KFZA-Evaluierung planen (ab 10 Beschäftigten verpflichtend).
          </p>
        ) : (
          <div className="space-y-2">
            {evalPsychisch.map((e: any) => (
              <div key={e.id} className="p-2 bg-neutral-bg rounded text-xs">
                <div className="font-medium">{formatDatum(e.datum)}</div>
                {e.beschreibung && <div className="text-neutral-placeholder mt-0.5">{e.beschreibung}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    )

    case 7: return (
      <div className="text-sm text-neutral">
        {arbeitsinsp.length === 0 ? (
          <p className="text-neutral-placeholder italic">
            Im Berichtsjahr {jahr} erfolgten keine Begehungen oder Kontakte mit dem Arbeitsinspektorat.
          </p>
        ) : (
          <div className="space-y-2">
            {arbeitsinsp.map((e: any) => (
              <div key={e.id} className="p-2 bg-neutral-bg rounded text-xs">
                <div className="font-medium">{formatDatum(e.datum)}</div>
                {e.beschreibung && <div className="text-neutral-placeholder mt-0.5">{e.beschreibung}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    )

    case 8: return (
      <div className="text-sm text-neutral space-y-2">
        <p>Folgende Sicherheits- und Gesundheitsschutz-Dokumente liegen vor:</p>
        <ul className="list-disc list-inside space-y-1 text-neutral">
          <li>Evaluierungsdokumentation (§ 4 ASchG)</li>
          <li>Sicherheits- und Gesundheitsschutzdokument</li>
          <li>Unterweisungsnachweise</li>
          {begehungen.length > 0 && <li>Begehungsprotokolle ({begehungen.length} Stk.)</li>}
          <li className="text-neutral-placeholder italic">Weitere Dokumente ergänzen...</li>
        </ul>
      </div>
    )

    case 9: return (
      <div className="space-y-3 text-sm">
        {!unfaelle || unfaelle.length === 0 ? (
          <p className="text-neutral-placeholder italic">
            Im Berichtsjahr {jahr} wurden keine meldepflichtigen Unfälle oder Beinaheunfälle gemeldet.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-2 text-status-error font-medium">
              <ShieldAlert size={16} />
              {unfaelle.length} Arbeitsunfall{unfaelle.length > 1 ? 'fälle' : ''} im Berichtsjahr {jahr}
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-border">
                  <th className="text-left py-2 font-medium text-neutral-placeholder">Datum</th>
                  <th className="text-left py-2 font-medium text-neutral-placeholder">Person / Firma</th>
                  <th className="text-left py-2 font-medium text-neutral-placeholder">Beschreibung</th>
                  <th className="text-left py-2 font-medium text-neutral-placeholder">Status</th>
                </tr>
              </thead>
              <tbody>
                {unfaelle.map((u: any) => (
                  <tr key={u.id} className="border-b border-neutral-border last:border-0">
                    <td className="py-2 font-mono whitespace-nowrap">{formatDatum(u.datum)}</td>
                    <td className="py-2">
                      {u.person && <div className="font-medium">{u.person}</div>}
                      {u.mailVon && <div className="text-neutral-placeholder">{u.mailVon}</div>}
                    </td>
                    <td className="py-2 max-w-[280px]">
                      <div className="truncate" title={u.beschreibung}>{u.beschreibung}</div>
                      {u.mailBetreff && (
                        <div className="text-neutral-placeholder mt-0.5">Betreff: {u.mailBetreff}</div>
                      )}
                    </td>
                    <td className="py-2">
                      <Badge
                        variant={u.status === 'ABGESCHLOSSEN' ? 'gruen' : u.status === 'UNTERSUCHT' ? 'amber' : 'rot'}
                        className="text-xs whitespace-nowrap"
                      >
                        {u.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    )

    case 10: return (
      <div className="space-y-3 text-sm">
        {unterweisungen.length === 0 ? (
          <p className="text-neutral-placeholder italic">Keine Unterweisungen im Berichtsjahr dokumentiert.</p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-neutral-border">
                <th className="text-left py-2 font-medium text-neutral-placeholder">Datum</th>
                <th className="text-left py-2 font-medium text-neutral-placeholder">Inhalt</th>
                <th className="text-left py-2 font-medium text-neutral-placeholder">Stunden</th>
              </tr>
            </thead>
            <tbody>
              {unterweisungen.map((e: any) => (
                <tr key={e.id} className="border-b border-neutral-border last:border-0">
                  <td className="py-2 font-mono">{formatDatum(e.datum)}</td>
                  <td className="py-2">{e.beschreibung ?? e.ort ?? '—'}</td>
                  <td className="py-2">{formatStunden(Number(e.stundenAmed))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    )

    case 11: return (
      <div className="space-y-4 text-sm">
        {massnahmenOffen.length > 0 && (
          <div>
            <div className="font-medium text-status-warning mb-2 flex items-center gap-2">
              <AlertTriangle size={14} /> Offene Maßnahmen ({massnahmenOffen.length})
            </div>
            <div className="space-y-1">
              {massnahmenOffen.map((m: any) => (
                <div key={m.id} className="flex items-center gap-2 text-xs p-2 bg-[#fff8e8] rounded border border-status-warning/20">
                  <Badge variant={m.prioritaet === 'HOCH' || m.prioritaet === 'KRITISCH' ? 'rot' : 'amber'} className="shrink-0 text-xs">
                    {m.prioritaet}
                  </Badge>
                  <span className="flex-1">{m.titel}</span>
                  {m.faellig && <span className="text-neutral-placeholder font-mono">{formatDatum(m.faellig)}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
        {massnahmenErledigt.length > 0 && (
          <div>
            <div className="font-medium text-status-success mb-2 flex items-center gap-2">
              <Check size={14} /> Erledigte Maßnahmen ({massnahmenErledigt.length})
            </div>
            <div className="space-y-1">
              {massnahmenErledigt.slice(0, 5).map((m: any) => (
                <div key={m.id} className="flex items-center gap-2 text-xs p-2 bg-[#f0f8ec] rounded border border-status-success/20">
                  <Check size={12} className="text-status-success shrink-0" />
                  <span className="flex-1 line-through text-neutral">{m.titel}</span>
                  {m.abgeschlossen && <span className="text-neutral-placeholder font-mono">{formatDatum(m.abgeschlossen)}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
        {massnahmenOffen.length === 0 && massnahmenErledigt.length === 0 && (
          <p className="text-neutral-placeholder italic">Keine Maßnahmen dokumentiert.</p>
        )}
      </div>
    )

    case 12: return (
      <div className="text-sm text-neutral space-y-2">
        <p>Empfehlungen und geplante Aktivitäten für {jahr + 1}:</p>
        <ul className="list-disc list-inside space-y-1">
          {massnahmenOffen.length > 0 && (
            <li>Abarbeitung der {massnahmenOffen.length} offenen Maßnahmen aus {jahr}</li>
          )}
          <li>Jährliche Betriebsbegehung(en) durchführen</li>
          <li>Unterweisungen für alle MitarbeiterInnen aktualisieren</li>
          <li>Ersthelfer-Auffrischungen überprüfen</li>
          <li className="text-neutral-placeholder italic">Weitere Ziele ergänzen...</li>
        </ul>
      </div>
    )

    default: return <p className="text-sm text-neutral-placeholder italic">Inhalt wird generiert...</p>
  }
}
