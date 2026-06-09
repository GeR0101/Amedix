'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ProgressBar } from '@/components/ui/progress-bar'
import {
  formatDatum, formatStunden,
  stundenProzent, eintragTypLabel
} from '@/lib/utils'
import { ArrowLeft, MessageSquare, Camera, AlertTriangle, Pencil, Trash2, Bot, X, CheckCheck, Calendar } from 'lucide-react'
import Link from 'next/link'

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
  massnahmen: Array<{ id: string; titel: string; status: string; prioritaet: string }>
  _count: { fotos: number }
}

interface Firma {
  id: string
  name: string
  status: string
  branche: string | null
  mitarbeiterAnzahl: number | null
  stundensatzAmed: any
  stundenkonten: Array<{ istAmed: any; sollAmed: any }>
  personen: Array<{ id: string; vorname: string; nachname: string; funktion: string | null; ersthelfer: boolean; ehAblauf: string | null }>
}

interface AktePageProps {
  firma: Firma
  eintraege: Eintrag[]
}

const typGruppen: Record<string, string[]> = {
  'Begehungen & Prüfungen': ['BEGEHUNG', 'ARBEITSINSPEKTORAT'],
  'Untersuchungen': ['UNTERSUCHUNG', 'IMPFUNG'],
  'Schulungen': ['UNTERWEISUNG'],
  'Sitzungen': ['ASA_SITZUNG', 'EVAL_PSYCHISCH'],
  'Sonstiges': ['VORBEREITUNG', 'SONSTIGES'],
}

const TYP_OPTIONEN = [
  'BEGEHUNG', 'UNTERSUCHUNG', 'UNTERWEISUNG', 'IMPFUNG',
  'ASA_SITZUNG', 'EVAL_PSYCHISCH', 'VORBEREITUNG',
  'ARBEITSINSPEKTORAT', 'SONSTIGES',
]

type Problem = { code: string; label: string; schwere: 'hoch' | 'mittel' }
type Befund = { eintrag: Eintrag; probleme: Problem[] }

function analysiere(eintraege: Eintrag[]): Befund[] {
  const map = new Map<string, Befund>()
  const datumTypMap = new Map<string, string>()

  function add(e: Eintrag, code: string, label: string, schwere: 'hoch' | 'mittel') {
    if (!map.has(e.id)) map.set(e.id, { eintrag: e, probleme: [] })
    map.get(e.id)!.probleme.push({ code, label, schwere })
  }

  for (const e of eintraege) {
    if (Number(e.stundenAmed) === 0 && Number(e.stundenAfa ?? 0) === 0) {
      add(e, 'null_stunden', '0 Stunden erfasst', 'hoch')
    }
    if (Number(e.stundenAmed) > 10) {
      add(e, 'zu_viele_stunden', `Ungewöhnlich viele Stunden: ${Number(e.stundenAmed)}h (max. 10h/Tag)`, 'hoch')
    }
    if (!e.beschreibung && e.massnahmen.length === 0) {
      add(e, 'keine_beschreibung', 'Keine Beschreibung und keine Maßnahmen', 'mittel')
    }
    const key = `${e.typ}_${new Date(e.datum).toISOString().slice(0, 10)}`
    if (datumTypMap.has(key)) {
      add(e, 'duplikat', 'Mögliches Duplikat (gleicher Typ + Datum)', 'hoch')
    } else {
      datumTypMap.set(key, e.id)
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const aHoch = a.probleme.some(p => p.schwere === 'hoch') ? 0 : 1
    const bHoch = b.probleme.some(p => p.schwere === 'hoch') ? 0 : 1
    return aHoch - bHoch
  })
}

export function AktePage({ firma, eintraege: initialEintraege }: AktePageProps) {
  const router = useRouter()
  const [aktiverFilter, setAktiverFilter] = useState<string | null>(null)
  const [eintraege, setEintraege] = useState(initialEintraege)
  const [editEintrag, setEditEintrag] = useState<Eintrag | null>(null)
  const [deleteEintrag, setDeleteEintrag] = useState<Eintrag | null>(null)
  const [agentOffen, setAgentOffen] = useState(false)

  const konto = firma.stundenkonten[0]
  const sollAmed = konto ? Number(konto.sollAmed) : 0
  const [istAmed, setIstAmed] = useState(konto ? Number(konto.istAmed) : 0)
  const prozent = sollAmed > 0 ? stundenProzent(istAmed, sollAmed) : 0

  const befunde = useMemo(() => analysiere(eintraege), [eintraege])

  const gefiltert = aktiverFilter
    ? eintraege.filter(e => typGruppen[aktiverFilter]?.includes(e.typ) ?? e.typ === aktiverFilter)
    : eintraege

  function handleDeleted(id: string) {
    const deleted = eintraege.find(e => e.id === id)
    if (deleted) setIstAmed(prev => Math.max(0, prev - Number(deleted.stundenAmed)))
    setEintraege(prev => prev.filter(e => e.id !== id))
    setDeleteEintrag(null)
  }

  function handleUpdated(updated: Eintrag) {
    const old = eintraege.find(e => e.id === updated.id)
    if (old) {
      const diff = Number(updated.stundenAmed) - Number(old.stundenAmed)
      if (diff !== 0) setIstAmed(prev => Math.max(0, prev + diff))
    }
    setEintraege(prev => prev.map(e => e.id === updated.id ? { ...e, ...updated } : e))
    setEditEintrag(null)
  }

  return (
    <div className="space-y-6">
      {/* Navigation */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft size={16} /> Zurück
          </Button>
          <h1 className="text-h1 text-neutral-dark">{firma.name} — Akte</h1>
        </div>
        <button
          onClick={() => setAgentOffen(true)}
          className={`relative flex items-center gap-2 px-3 py-1.5 text-xs rounded border transition-colors ${
            befunde.length > 0
              ? 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100'
              : 'border-neutral-border text-neutral hover:border-primary hover:text-primary'
          }`}
          title="Qualitäts-Agent"
        >
          <Bot size={14} />
          Agent
          {befunde.length > 0 && (
            <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
              {befunde.length}
            </span>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Linke Spalte: Einträge */}
        <div className="lg:col-span-2 space-y-4">
          {/* Filter */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setAktiverFilter(null)}
              className={`px-3 py-1.5 text-xs rounded border transition-colors ${
                !aktiverFilter ? 'bg-primary text-white border-primary' : 'border-neutral-border text-neutral hover:border-primary'
              }`}
            >
              Alle ({eintraege.length})
            </button>
            {Object.entries(typGruppen).map(([gruppe, typen]) => {
              const anzahl = eintraege.filter(e => typen.includes(e.typ)).length
              if (anzahl === 0) return null
              return (
                <button
                  key={gruppe}
                  onClick={() => setAktiverFilter(gruppe)}
                  className={`px-3 py-1.5 text-xs rounded border transition-colors ${
                    aktiverFilter === gruppe ? 'bg-primary text-white border-primary' : 'border-neutral-border text-neutral hover:border-primary'
                  }`}
                >
                  {gruppe} ({anzahl})
                </button>
              )
            })}
          </div>

          {/* Einträge-Liste */}
          {gefiltert.length === 0 ? (
            <div className="text-sm text-neutral-placeholder p-8 text-center border border-dashed border-neutral-border rounded-card">
              Noch keine Einträge.{' '}
              <Link href="/chat" className="text-primary underline">Im Chat erfassen</Link>
            </div>
          ) : (
            gefiltert.map(e => {
              const hatProblem = befunde.some(b => b.eintrag.id === e.id)
              return (
                <Card key={e.id} className={hatProblem ? 'border-amber-200' : ''}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={e.typ === 'BEGEHUNG' ? 'gruen' : 'grau'}>
                          {eintragTypLabel(e.typ)}
                        </Badge>
                        <span className="text-sm text-neutral">{formatDatum(e.datum)}</span>
                        {e.ort && <span className="text-sm text-neutral-placeholder">· {e.ort}</span>}
                        {hatProblem && (
                          <button
                            onClick={() => setAgentOffen(true)}
                            className="flex items-center gap-1 text-[10px] text-amber-600 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5"
                          >
                            <Bot size={10} /> Problem erkannt
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => setEditEintrag(e)}
                          className="p-1.5 rounded hover:bg-neutral-bg text-neutral-placeholder hover:text-neutral-dark transition-colors"
                          title="Bearbeiten"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => setDeleteEintrag(e)}
                          className="p-1.5 rounded hover:bg-red-50 text-neutral-placeholder hover:text-status-error transition-colors"
                          title="Löschen"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-neutral-placeholder">
                      <span>{formatStunden(Number(e.stundenAmed))}</span>
                      <span>· {e.autor.kuerzel}</span>
                      {e._count.fotos > 0 && <span className="flex items-center gap-1"><Camera size={12} /> {e._count.fotos}</span>}
                      {!e.freigegeben && <Badge variant="amber">Entwurf</Badge>}
                    </div>
                  </CardHeader>
                  {(e.beschreibung || e.massnahmen.length > 0) && (
                    <CardContent>
                      {e.beschreibung && (
                        <p className="text-sm text-neutral mb-2">{e.beschreibung}</p>
                      )}
                      {e.massnahmen.filter(m => m.status === 'OFFEN').map(m => (
                        <div key={m.id} className="flex items-center gap-2 text-xs text-status-warning mt-1">
                          <AlertTriangle size={12} /> {m.titel}
                        </div>
                      ))}
                    </CardContent>
                  )}
                </Card>
              )
            })
          )}
        </div>

        {/* Rechte Spalte: Info */}
        <div className="space-y-4">
          {/* Stammdaten */}
          <Card>
            <CardHeader><CardTitle>Stammdaten</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {firma.branche && <div><span className="text-neutral-placeholder">Branche:</span> {firma.branche}</div>}
              {firma.mitarbeiterAnzahl && <div><span className="text-neutral-placeholder">Mitarbeiter:</span> {firma.mitarbeiterAnzahl}</div>}
              <div><span className="text-neutral-placeholder">Stundensatz:</span> €{Number(firma.stundensatzAmed)}/h</div>
            </CardContent>
          </Card>

          {/* Präventionszeit */}
          {konto && (
            <Card>
              <CardHeader><CardTitle>Präventionszeit {new Date().getFullYear()}</CardTitle></CardHeader>
              <CardContent>
                <ProgressBar value={prozent} label={`AMED: ${formatStunden(istAmed)}/${formatStunden(sollAmed)}`} />
              </CardContent>
            </Card>
          )}

          {/* Personen */}
          {firma.personen.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Personen ({firma.personen.length})</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {firma.personen.map(p => (
                  <div key={p.id} className="flex items-center justify-between text-sm">
                    <div>
                      <div className="font-medium text-neutral-dark">{p.vorname} {p.nachname}</div>
                      {p.funktion && <div className="text-xs text-neutral-placeholder">{p.funktion}</div>}
                    </div>
                    {p.ersthelfer && (
                      <Badge variant={p.ehAblauf && new Date(p.ehAblauf) < new Date() ? 'rot' : 'gruen'}>
                        EH
                      </Badge>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Link href={`/berichte/${firma.id}/monatsbericht`}>
            <Button variant="secondary" className="w-full">
              <Calendar size={16} />
              <span suppressHydrationWarning>
                Tätigkeitsbericht {new Date().toLocaleDateString('de-AT', { month: 'long', year: 'numeric' })}
              </span>
            </Button>
          </Link>

          <Link href="/chat">
            <Button className="w-full">
              <MessageSquare size={16} /> Eintrag im Chat erfassen
            </Button>
          </Link>
        </div>
      </div>

      {/* Edit Modal */}
      {editEintrag && (
        <EditModal
          eintrag={editEintrag}
          onClose={() => setEditEintrag(null)}
          onUpdated={handleUpdated}
        />
      )}

      {/* Delete Confirmation */}
      {deleteEintrag && (
        <DeleteModal
          eintrag={deleteEintrag}
          onClose={() => setDeleteEintrag(null)}
          onDeleted={handleDeleted}
        />
      )}

      {/* Qualitäts-Agent Panel */}
      {agentOffen && (
        <AgentPanel
          befunde={befunde}
          onClose={() => setAgentOffen(false)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  )
}

// ─── Qualitäts-Agent Panel ───────────────────────────────────────────────────

function AgentPanel({
  befunde, onClose, onDeleted
}: {
  befunde: Befund[]
  onClose: () => void
  onDeleted: (id: string) => void
}) {
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set())
  const [ignoredIds, setIgnoredIds] = useState<Set<string>>(new Set())
  const [alleLoading, setAlleLoading] = useState(false)

  const sichtbar = befunde.filter(b => !deletedIds.has(b.eintrag.id) && !ignoredIds.has(b.eintrag.id))

  async function loeschen(id: string) {
    setDeletingIds(prev => new Set(prev).add(id))
    try {
      const res = await fetch(`/api/eintraege/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      setDeletedIds(prev => new Set(prev).add(id))
      onDeleted(id)
    } finally {
      setDeletingIds(prev => { const s = new Set(prev); s.delete(id); return s })
    }
  }

  async function alleLoeschen() {
    setAlleLoading(true)
    for (const b of sichtbar) {
      await loeschen(b.eintrag.id)
    }
    setAlleLoading(false)
  }

  return (
    <div className="fixed inset-0 z-[200] flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />

      {/* Panel */}
      <div className="relative w-full max-w-md bg-white shadow-xl flex flex-col h-full overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-neutral-border bg-amber-50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
              <Bot size={16} />
            </div>
            <div>
              <div className="font-semibold text-neutral-dark text-sm">Qualitäts-Agent</div>
              <div className="text-xs text-neutral-placeholder">
                {sichtbar.length === 0 ? 'Alles in Ordnung' : `${sichtbar.length} Problem${sichtbar.length !== 1 ? 'e' : ''} gefunden`}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="text-neutral hover:text-neutral-dark p-1">
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {sichtbar.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-12 h-12 rounded-full bg-green-50 text-green-600 flex items-center justify-center mb-3">
                <CheckCheck size={20} />
              </div>
              <div className="text-sm font-medium text-neutral-dark">Keine Probleme gefunden</div>
              <div className="text-xs text-neutral-placeholder mt-1">Alle Einträge sehen gut aus.</div>
            </div>
          ) : (
            sichtbar.map(({ eintrag, probleme }) => (
              <div
                key={eintrag.id}
                className="border border-amber-200 rounded-card p-4 bg-amber-50/50 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-neutral-dark">{eintragTypLabel(eintrag.typ)}</span>
                      <span className="text-xs text-neutral-placeholder">{formatDatum(eintrag.datum)}</span>
                      {eintrag.ort && <span className="text-xs text-neutral-placeholder">· {eintrag.ort}</span>}
                    </div>
                    <div className="text-xs text-neutral-placeholder mt-0.5">
                      {formatStunden(Number(eintrag.stundenAmed))} · {eintrag.autor.kuerzel}
                    </div>
                  </div>
                </div>

                {/* Probleme */}
                <div className="space-y-1.5">
                  {probleme.map(p => (
                    <div
                      key={p.code}
                      className={`flex items-center gap-2 text-xs px-2 py-1 rounded ${
                        p.schwere === 'hoch'
                          ? 'bg-red-50 text-status-error border border-red-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      <AlertTriangle size={11} />
                      {p.label}
                    </div>
                  ))}
                </div>

                {/* Aktionen */}
                <div className="flex gap-2">
                  <button
                    onClick={() => setIgnoredIds(prev => new Set(prev).add(eintrag.id))}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs rounded border border-neutral-border text-neutral bg-white hover:bg-neutral-bg transition-colors"
                  >
                    Passt so
                  </button>
                  <button
                    onClick={() => loeschen(eintrag.id)}
                    disabled={deletingIds.has(eintrag.id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs rounded border border-red-200 text-status-error bg-white hover:bg-red-50 transition-colors disabled:opacity-50"
                  >
                    {deletingIds.has(eintrag.id) ? (
                      <><span className="w-3 h-3 border-2 border-red-300 border-t-transparent rounded-full animate-spin" /> Löschen...</>
                    ) : (
                      <><Trash2 size={12} /> Löschen</>
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {sichtbar.length > 1 && (
          <div className="p-4 border-t border-neutral-border">
            <button
              onClick={alleLoeschen}
              disabled={alleLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 text-sm rounded border border-red-300 text-status-error bg-white hover:bg-red-50 transition-colors font-medium disabled:opacity-50"
            >
              {alleLoading ? (
                <><span className="w-4 h-4 border-2 border-red-300 border-t-transparent rounded-full animate-spin" /> Alle werden gelöscht...</>
              ) : (
                <><Trash2 size={14} /> Alle {sichtbar.length} problematischen löschen</>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Edit Modal ───────────────────────────────────────────────────────────────

function EditModal({
  eintrag, onClose, onUpdated
}: {
  eintrag: Eintrag
  onClose: () => void
  onUpdated: (e: Eintrag) => void
}) {
  const [datum, setDatum] = useState(new Date(eintrag.datum).toISOString().slice(0, 10))
  const [typ, setTyp] = useState(eintrag.typ)
  const [ort, setOrt] = useState(eintrag.ort ?? '')
  const [beschreibung, setBeschreibung] = useState(eintrag.beschreibung ?? '')
  const [stundenAmed, setStundenAmed] = useState(String(Number(eintrag.stundenAmed)))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function speichern() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/eintraege/${eintrag.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          datum,
          typ,
          ort: ort || null,
          beschreibung: beschreibung || null,
          stundenAmed: parseFloat(stundenAmed) || 0,
        }),
      })
      if (!res.ok) throw new Error('Fehler beim Speichern')
      const updated = await res.json()
      onUpdated({ ...eintrag, ...updated })
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-card border border-neutral-border shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-neutral-border">
          <h2 className="text-h2 text-neutral-dark">Eintrag bearbeiten</h2>
          <button onClick={onClose} className="text-neutral hover:text-neutral-dark">✕</button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-neutral-dark block mb-1">Datum</label>
              <input
                type="date"
                value={datum}
                onChange={e => setDatum(e.target.value)}
                className="w-full border border-neutral-border rounded px-3 py-2 text-sm text-neutral-dark focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-neutral-dark block mb-1">Stunden AMED</label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={stundenAmed}
                onChange={e => setStundenAmed(e.target.value)}
                className="w-full border border-neutral-border rounded px-3 py-2 text-sm text-neutral-dark focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-dark block mb-1">Typ</label>
            <select
              value={typ}
              onChange={e => setTyp(e.target.value)}
              className="w-full border border-neutral-border rounded px-3 py-2 text-sm text-neutral-dark focus:outline-none focus:border-primary bg-white"
            >
              {TYP_OPTIONEN.map(t => (
                <option key={t} value={t}>{eintragTypLabel(t)}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-dark block mb-1">Ort</label>
            <input
              type="text"
              value={ort}
              onChange={e => setOrt(e.target.value)}
              placeholder="z.B. Betrieb Graz"
              className="w-full border border-neutral-border rounded px-3 py-2 text-sm text-neutral-dark focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-neutral-dark block mb-1">Beschreibung</label>
            <textarea
              value={beschreibung}
              onChange={e => setBeschreibung(e.target.value)}
              rows={3}
              placeholder="Kurzbeschreibung der Leistung..."
              className="w-full border border-neutral-border rounded px-3 py-2 text-sm text-neutral-dark focus:outline-none focus:border-primary resize-none"
            />
          </div>

          {error && <p className="text-xs text-status-error">{error}</p>}

          <div className="flex gap-3 justify-end pt-2">
            <Button variant="secondary" onClick={onClose}>Abbrechen</Button>
            <Button onClick={speichern} disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Speichern...
                </span>
              ) : 'Speichern'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Delete Confirmation ──────────────────────────────────────────────────────

function DeleteModal({
  eintrag, onClose, onDeleted
}: {
  eintrag: Eintrag
  onClose: () => void
  onDeleted: (id: string) => void
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function loeschen() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/eintraege/${eintrag.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Fehler beim Löschen')
      onDeleted(eintrag.id)
    } catch (e: any) {
      setError(e.message)
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-card border border-neutral-border shadow-lg w-full max-w-sm">
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-50 text-status-error flex items-center justify-center shrink-0">
              <Trash2 size={18} />
            </div>
            <div>
              <div className="font-medium text-neutral-dark">Eintrag löschen?</div>
              <div className="text-xs text-neutral-placeholder mt-0.5">
                {eintragTypLabel(eintrag.typ)} · {formatDatum(eintrag.datum)}
              </div>
            </div>
          </div>

          <p className="text-sm text-neutral">
            Der Eintrag wird unwiderruflich gelöscht. Zugehörige Rechnungsposten werden ebenfalls entfernt und die Präventionszeit wird angepasst.
          </p>

          {error && <p className="text-xs text-status-error">{error}</p>}

          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={onClose}>Abbrechen</Button>
            <Button
              onClick={loeschen}
              disabled={loading}
              className="bg-status-error hover:bg-status-error/90 text-white border-status-error"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Löschen...
                </span>
              ) : (
                <><Trash2 size={14} /> Löschen</>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
