'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StatusDot, firmaStatusToColor } from '@/components/ui/status-dot'
import { ProgressBar } from '@/components/ui/progress-bar'
import {
  formatDatum, formatStunden, stundenProzent, firmaStatusLabel
} from '@/lib/utils'
import {
  ArrowLeft, FileText, Euro, Building2, Users, Save,
  Plus, AlertTriangle, Trash2
} from 'lucide-react'

interface Person {
  id: string
  vorname: string
  nachname: string
  email: string | null
  telefon: string | null
  funktion: string | null
  ersthelfer: boolean
  ehAblauf: string | null
  aktiv: boolean
}

interface Firma {
  id: string
  name: string
  kurzname: string | null
  strasse: string | null
  plz: string | null
  ort: string | null
  uid: string | null
  branche: string | null
  mitarbeiterAnzahl: number | null
  status: string
  stundensatzAmed: number
  stundensatzAfa: number
  praeventionszeitAmed: number
  praeventionszeitAfa: number
  offSiteAnteilProzent: number
  pauschalmodell: boolean
  jahresPauschaleNetto: number | null
  vertragsdatum: string | null
  betreuungBeginn: string | null
  layout: string
  personen: Person[]
  stundenkonten: Array<{ istAmed: number; sollAmed: number; istAfa: number; sollAfa: number; jahr: number }>
}

type Tab = 'stammdaten' | 'personen' | 'vertrag'

export default function FirmaDetailPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [firma, setFirma] = useState<Firma | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState<Tab>('stammdaten')
  const [editMode, setEditMode] = useState(false)
  const [formData, setFormData] = useState<Partial<Firma>>({})
  const [fehler, setFehler] = useState('')
  const [erfolg, setErfolg] = useState('')

  useEffect(() => {
    fetch(`/api/firmen/${id}`)
      .then(r => r.json())
      .then(d => { setFirma(d); setFormData(d) })
      .finally(() => setLoading(false))
  }, [id])

  function setField(key: string, val: any) {
    setFormData(prev => ({ ...prev, [key]: val }))
  }

  async function handleSave() {
    setSaving(true)
    setFehler('')
    setErfolg('')
    try {
      const res = await fetch(`/api/firmen/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })
      if (!res.ok) throw new Error('Fehler beim Speichern')
      const updated = await res.json()
      setFirma(updated)
      setFormData(updated)
      setEditMode(false)
      setErfolg('Gespeichert.')
      setTimeout(() => setErfolg(''), 3000)
    } catch (e) {
      setFehler('Fehler beim Speichern. Bitte erneut versuchen.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!confirm(`"${firma?.name}" wirklich archivieren? Die Firma wird nicht gelöscht, nur deaktiviert.`)) return
    await fetch(`/api/firmen/${id}`, { method: 'DELETE' })
    router.push('/firmen')
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-neutral">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-sm">Lade Firmendaten...</p>
      </div>
    </div>
  )

  if (!firma) return (
    <div className="p-8 text-center text-neutral-placeholder">
      Firma nicht gefunden. <Link href="/firmen" className="text-primary underline">Zurück zur Übersicht</Link>
    </div>
  )

  const konto = firma.stundenkonten[0]
  const prozent = konto ? stundenProzent(konto.istAmed, konto.sollAmed) : 0

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'stammdaten', label: 'Stammdaten', icon: <Building2 size={14} /> },
    { id: 'personen', label: `Personen (${firma.personen.length})`, icon: <Users size={14} /> },
    { id: 'vertrag', label: 'Vertrag & Konditionen', icon: <FileText size={14} /> },
  ]

  return (
    <div className="space-y-6">
      {/* Breadcrumb + Aktionen */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/firmen">
            <Button variant="ghost" size="sm"><ArrowLeft size={16} /> Firmen</Button>
          </Link>
          <div className="flex items-center gap-2">
            <StatusDot status={firmaStatusToColor(firma.status)} size="md" />
            <h1 className="text-h1 text-neutral-dark">{firma.name}</h1>
            {firma.kurzname && (
              <span className="text-sm text-neutral-placeholder">({firma.kurzname})</span>
            )}
          </div>
          <Badge variant={firma.status === 'AKTIV' ? 'gruen' : 'grau'}>
            {firmaStatusLabel(firma.status)}
          </Badge>
        </div>
        <div className="flex gap-2">
          <Link href={`/firmen/${id}/akte`}>
            <Button variant="secondary" size="sm"><FileText size={14} /> Akte</Button>
          </Link>
          <Link href={`/rechnungen?firmaId=${id}`}>
            <Button variant="secondary" size="sm"><Euro size={14} /> Rechnung</Button>
          </Link>
        </div>
      </div>

      {/* Präventionszeit-Schnellinfo */}
      {konto && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center gap-6">
              <div className="flex-1">
                <ProgressBar
                  value={prozent}
                  label={`AMED ${new Date().getFullYear()}: ${formatStunden(konto.istAmed)} / ${formatStunden(konto.sollAmed)}`}
                />
              </div>
              <div className="text-sm text-neutral shrink-0">
                {prozent}% geleistet
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <div className="border-b border-neutral-border flex gap-1">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t.id
                ? 'border-primary text-primary'
                : 'border-transparent text-neutral hover:text-neutral-dark'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'stammdaten' && (
        <StammdatenTab
          firma={firma}
          formData={formData}
          editMode={editMode}
          saving={saving}
          fehler={fehler}
          erfolg={erfolg}
          onSetField={setField}
          onEdit={() => setEditMode(true)}
          onCancel={() => { setEditMode(false); setFormData(firma) }}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}

      {tab === 'personen' && (
        <PersonenTab firmaId={id} personen={firma.personen} onRefresh={() => {
          fetch(`/api/firmen/${id}`).then(r => r.json()).then(d => setFirma(d))
        }} />
      )}

      {tab === 'vertrag' && (
        <VertragTab
          firma={firma}
          formData={formData}
          editMode={editMode}
          saving={saving}
          onSetField={setField}
          onEdit={() => setEditMode(true)}
          onCancel={() => { setEditMode(false); setFormData(firma) }}
          onSave={handleSave}
        />
      )}
    </div>
  )
}

// ─── Stammdaten Tab ───────────────────────────────────────────────────────────

function StammdatenTab({
  firma, formData, editMode, saving, fehler, erfolg,
  onSetField, onEdit, onCancel, onSave, onDelete
}: any) {
  const field = (key: string) => ({
    value: formData[key] ?? '',
    onChange: (e: any) => onSetField(key, e.target.value),
    disabled: !editMode,
  })

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Grunddaten</CardTitle>
            <div className="flex gap-2">
              {editMode ? (
                <>
                  <Button variant="secondary" size="sm" onClick={onCancel} disabled={saving}>Abbrechen</Button>
                  <Button size="sm" onClick={onSave} disabled={saving}>
                    <Save size={14} /> {saving ? 'Speichern...' : 'Speichern'}
                  </Button>
                </>
              ) : (
                <Button variant="secondary" size="sm" onClick={onEdit}>Bearbeiten</Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <Input label="Firmenname" {...field('name')} className="col-span-2" />
            <Input label="Kurzname" {...field('kurzname')} />
            <Input label="UID-Nummer" {...field('uid')} />
            <Input label="Straße" {...field('strasse')} />
            <div className="grid grid-cols-3 gap-2">
              <Input label="PLZ" {...field('plz')} />
              <div className="col-span-2">
                <Input label="Ort" {...field('ort')} />
              </div>
            </div>
            <Input label="Branche" {...field('branche')} />
            <Input label="Mitarbeiter" type="number" value={String(formData.mitarbeiterAnzahl ?? '')} onChange={(e: any) => onSetField('mitarbeiterAnzahl', Number(e.target.value))} disabled={!editMode} />
          </CardContent>
        </Card>

        {fehler && <div className="p-3 rounded bg-[#fdeaea] border border-status-error text-sm text-status-error">{fehler}</div>}
        {erfolg && <div className="p-3 rounded bg-[#eaf5ef] border border-status-success text-sm text-status-success">✓ {erfolg}</div>}
      </div>

      {/* Rechte Spalte */}
      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle>Status</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-neutral-placeholder">Status</span>
              <Badge variant={firma.status === 'AKTIV' ? 'gruen' : 'grau'}>
                {firmaStatusLabel(firma.status)}
              </Badge>
            </div>
            {firma.vertragsdatum && (
              <div className="flex justify-between">
                <span className="text-neutral-placeholder">Vertragsdatum</span>
                <span>{formatDatum(firma.vertragsdatum)}</span>
              </div>
            )}
            {firma.betreuungBeginn && (
              <div className="flex justify-between">
                <span className="text-neutral-placeholder">Betreuung seit</span>
                <span>{formatDatum(firma.betreuungBeginn)}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Konditionen</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-neutral-placeholder">Stundensatz AMED</span>
              <span className="font-medium">€{firma.stundensatzAmed}/h</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-placeholder">Off-Site Anteil</span>
              <span>{firma.offSiteAnteilProzent}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-placeholder">Modell</span>
              <span>{firma.pauschalmodell ? 'Pauschal' : 'Nach Aufwand'}</span>
            </div>
          </CardContent>
        </Card>

        <button
          onClick={onDelete}
          className="w-full flex items-center gap-2 justify-center px-3 py-2 rounded border border-neutral-border text-sm text-neutral hover:border-status-error hover:text-status-error transition-colors"
        >
          <Trash2 size={14} /> Firma archivieren
        </button>
      </div>
    </div>
  )
}

// ─── Personen Tab ─────────────────────────────────────────────────────────────

function PersonenTab({ firmaId, personen, onRefresh }: { firmaId: string; personen: Person[]; onRefresh: () => void }) {
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ vorname: '', nachname: '', funktion: '', email: '', ersthelfer: false })
  const [saving, setSaving] = useState(false)

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    await fetch(`/api/firmen/${firmaId}/personen`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    setSaving(false)
    setShowForm(false)
    setForm({ vorname: '', nachname: '', funktion: '', email: '', ersthelfer: false })
    onRefresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-h2 text-neutral-dark">Ansprechpersonen</h2>
        <Button size="sm" onClick={() => setShowForm(true)}>
          <Plus size={14} /> Person hinzufügen
        </Button>
      </div>

      {personen.length === 0 && !showForm ? (
        <div className="text-sm text-neutral-placeholder p-8 text-center border border-dashed border-neutral-border rounded-card">
          Noch keine Personen angelegt.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {personen.filter(p => p.aktiv).map(p => (
            <Card key={p.id}>
              <CardContent className="py-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-medium text-neutral-dark">{p.vorname} {p.nachname}</div>
                    {p.funktion && <div className="text-xs text-neutral-placeholder mt-0.5">{p.funktion}</div>}
                    {p.email && <div className="text-xs text-neutral mt-0.5">{p.email}</div>}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {p.ersthelfer && (
                      <Badge variant={p.ehAblauf && new Date(p.ehAblauf) < new Date() ? 'rot' : 'gruen'}>
                        <AlertTriangle size={10} className="mr-1" />
                        EH {p.ehAblauf ? formatDatum(p.ehAblauf) : ''}
                      </Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <Card>
          <CardHeader><CardTitle>Neue Person</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid grid-cols-2 gap-4">
              <Input label="Vorname" value={form.vorname} onChange={e => setForm(p => ({ ...p, vorname: e.target.value }))} required />
              <Input label="Nachname" value={form.nachname} onChange={e => setForm(p => ({ ...p, nachname: e.target.value }))} required />
              <Input label="Funktion" value={form.funktion} onChange={e => setForm(p => ({ ...p, funktion: e.target.value }))} />
              <Input label="E-Mail" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
              <div className="col-span-2 flex items-center gap-2">
                <input type="checkbox" id="ersthelfer" checked={form.ersthelfer} onChange={e => setForm(p => ({ ...p, ersthelfer: e.target.checked }))} className="w-4 h-4 accent-primary" />
                <label htmlFor="ersthelfer" className="text-sm text-neutral-dark">Ersthelfer</label>
              </div>
              <div className="col-span-2 flex gap-2 justify-end">
                <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Abbrechen</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Wird gespeichert...' : 'Hinzufügen'}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ─── Vertrag Tab ──────────────────────────────────────────────────────────────

function VertragTab({ firma, formData, editMode, saving, onSetField, onEdit, onCancel, onSave }: any) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Konditionen</CardTitle>
          <div className="flex gap-2">
            {editMode ? (
              <>
                <Button variant="secondary" size="sm" onClick={onCancel} disabled={saving}>Abbrechen</Button>
                <Button size="sm" onClick={onSave} disabled={saving}>
                  <Save size={14} /> {saving ? 'Speichern...' : 'Speichern'}
                </Button>
              </>
            ) : (
              <Button variant="secondary" size="sm" onClick={onEdit}>Bearbeiten</Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Stundensatz AMED (€)"
              type="number"
              value={String(formData.stundensatzAmed ?? 155)}
              onChange={(e: any) => onSetField('stundensatzAmed', Number(e.target.value))}
              disabled={!editMode}
            />
            <Input
              label="Stundensatz AFA (€)"
              type="number"
              value={String(formData.stundensatzAfa ?? 100)}
              onChange={(e: any) => onSetField('stundensatzAfa', Number(e.target.value))}
              disabled={!editMode}
            />
            <Input
              label="Präventionszeit AMED (h/Jahr)"
              type="number"
              value={String(formData.praeventionszeitAmed ?? 0)}
              onChange={(e: any) => onSetField('praeventionszeitAmed', Number(e.target.value))}
              disabled={!editMode}
            />
            <Input
              label="Präventionszeit AFA (h/Jahr)"
              type="number"
              value={String(formData.praeventionszeitAfa ?? 0)}
              onChange={(e: any) => onSetField('praeventionszeitAfa', Number(e.target.value))}
              disabled={!editMode}
            />
            <Input
              label="Off-Site Anteil (%)"
              type="number"
              value={String(formData.offSiteAnteilProzent ?? 25)}
              onChange={(e: any) => onSetField('offSiteAnteilProzent', Number(e.target.value))}
              disabled={!editMode}
            />
            <div>
              <div className="text-sm font-medium text-neutral-dark mb-1">Abrechnungsmodell</div>
              <select
                value={formData.pauschalmodell ? 'pauschal' : 'aufwand'}
                onChange={(e: any) => onSetField('pauschalmodell', e.target.value === 'pauschal')}
                disabled={!editMode}
                className="w-full border border-neutral-border rounded px-3 py-2 text-sm text-neutral-dark disabled:opacity-60 focus:outline-none focus:border-primary"
              >
                <option value="aufwand">Nach Aufwand</option>
                <option value="pauschal">Pauschal</option>
              </select>
            </div>
          </div>

          {formData.pauschalmodell && (
            <Input
              label="Jahrespauschale Netto (€)"
              type="number"
              value={String(formData.jahresPauschaleNetto ?? '')}
              onChange={(e: any) => onSetField('jahresPauschaleNetto', Number(e.target.value))}
              disabled={!editMode}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Berichtslayout</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {['standard', 'premium'].map(layout => (
              <label
                key={layout}
                className={`flex items-start gap-3 p-3 rounded border cursor-pointer transition-colors ${
                  formData.layout === layout ? 'border-primary bg-primary/5' : 'border-neutral-border'
                } ${!editMode ? 'cursor-default opacity-70' : ''}`}
              >
                <input
                  type="radio"
                  name="layout"
                  value={layout}
                  checked={formData.layout === layout}
                  onChange={() => editMode && onSetField('layout', layout)}
                  className="mt-0.5 accent-primary"
                  disabled={!editMode}
                />
                <div>
                  <div className="text-sm font-medium text-neutral-dark capitalize">{layout}</div>
                  <div className="text-xs text-neutral-placeholder mt-0.5">
                    {layout === 'standard' ? 'Einfaches Layout, kein Deckblatt' : 'Mit Deckblatt und Firmenlogo'}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
