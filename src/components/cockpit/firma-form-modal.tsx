'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { X } from 'lucide-react'

interface FirmaFormModalProps {
  onClose: () => void
  onCreated: (firma: any) => void
}

export function FirmaFormModal({ onClose, onCreated }: FirmaFormModalProps) {
  const [loading, setLoading] = useState(false)
  const [fehler, setFehler] = useState('')
  const [form, setForm] = useState({
    name: '',
    kurzname: '',
    strasse: '',
    plz: '',
    ort: '',
    branche: '',
    stundensatzAmed: 155,
    praeventionszeitAmed: 0,
    offSiteAnteilProzent: 25,
  })

  function set(key: string, val: any) {
    setForm(prev => ({ ...prev, [key]: val }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setFehler('')
    try {
      const res = await fetch('/api/firmen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          stundensatzAmed: Number(form.stundensatzAmed),
          praeventionszeitAmed: Number(form.praeventionszeitAmed),
          offSiteAnteilProzent: Number(form.offSiteAnteilProzent),
        }),
      })
      if (!res.ok) {
        const d = await res.json()
        setFehler(d.error ?? 'Fehler beim Anlegen')
        return
      }
      const firma = await res.json()
      onCreated(firma)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 p-4" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-card border border-neutral-border shadow-lg w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-neutral-border">
          <h2 className="text-h2 text-neutral-dark">Neue Firma anlegen</h2>
          <button onClick={onClose} className="text-neutral hover:text-neutral-dark" aria-label="Schließen">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <Input label="Firmenname" value={form.name} onChange={e => set('name', e.target.value)} required placeholder="Pichler GmbH" />
          <Input label="Kurzname" value={form.kurzname} onChange={e => set('kurzname', e.target.value)} placeholder="Pichler" />

          <div className="grid grid-cols-2 gap-3">
            <Input label="Straße" value={form.strasse} onChange={e => set('strasse', e.target.value)} placeholder="Hauptstraße 1" />
            <Input label="PLZ" value={form.plz} onChange={e => set('plz', e.target.value)} placeholder="8010" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Ort" value={form.ort} onChange={e => set('ort', e.target.value)} placeholder="Graz" />
            <Input label="Branche" value={form.branche} onChange={e => set('branche', e.target.value)} placeholder="Bau" />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input label="Stundensatz AMED (€)" type="number" value={String(form.stundensatzAmed)} onChange={e => set('stundensatzAmed', e.target.value)} required />
            <Input label="Präv.zeit AMED (h/Jahr)" type="number" value={String(form.praeventionszeitAmed)} onChange={e => set('praeventionszeitAmed', e.target.value)} />
            <Input label="Off-Site %" type="number" value={String(form.offSiteAnteilProzent)} onChange={e => set('offSiteAnteilProzent', e.target.value)} />
          </div>

          {fehler && (
            <div className="p-3 rounded bg-[#fdeaea] border border-status-error text-sm text-status-error">{fehler}</div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>Abbrechen</Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Wird angelegt...' : 'Firma anlegen'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
