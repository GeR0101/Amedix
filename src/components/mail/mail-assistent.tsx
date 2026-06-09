'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDatumKurz } from '@/lib/utils'
import {
  Mail, Clock, AlertTriangle, CheckCircle, RefreshCw,
  Send, Eye, Tag, Shield, FileText, Euro, WifiOff
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────

interface MailItem {
  id: string
  uid?: number
  von: string
  vonName?: string
  betreff: string
  vorschau: string
  datum: string | Date
  typ: string
  prioritaet: 'kritisch' | 'normal' | 'niedrig'
  status: 'neu' | 'entwurf' | 'erledigt' | 'eskaliert'
  firma: string
  sicherheitsFlag: boolean
  entwurf: string | null
}

// ─── Demo fallback ────────────────────────────────────────────────────────────

const DEMO_MAILS: MailItem[] = [
  {
    id: 'm1',
    von: 'gerold.pichler@pichler-gmbh.at',
    betreff: 'Anfrage Begehungstermin Juni',
    vorschau: 'Sehr geehrte Frau Dr. Theuermann, wir würden gerne einen Begehungstermin für Juni vereinbaren...',
    datum: new Date('2026-05-28T09:14:00'),
    typ: 'terminanfrage',
    prioritaet: 'normal',
    status: 'neu',
    firma: 'Pichler GmbH',
    sicherheitsFlag: false,
    entwurf: null,
  },
  {
    id: 'm2',
    von: 'buchhaltung@pongratz-bau.at',
    betreff: 'RE: Rechnung 2026-03 — Überweisung erfolgt',
    vorschau: 'Guten Tag, die Rechnung 2026-03 über EUR 731,60 wurde heute angewiesen...',
    datum: new Date('2026-05-27T14:32:00'),
    typ: 'zahlungseingang',
    prioritaet: 'normal',
    status: 'neu',
    firma: 'Pongratz Bau GmbH',
    sicherheitsFlag: false,
    entwurf: null,
  },
  {
    id: 'm3',
    von: 'it@koegl-haus.at',
    betreff: 'Unfall in der Werkstatt — dringlich',
    vorschau: 'Guten Morgen, heute Früh hat sich in der Werkstatt ein Unfall ereignet...',
    datum: new Date('2026-05-27T07:45:00'),
    typ: 'unfallmeldung',
    prioritaet: 'kritisch',
    status: 'eskaliert',
    firma: 'Sanitär Kögl KG',
    sicherheitsFlag: true,
    entwurf: null,
  },
  {
    id: 'm4',
    von: 'office@pongratz-bau.at',
    betreff: 'Neue Mitarbeiterin — Vorstellung Bauarbeiterin Tanja Kern',
    vorschau: 'Sehr geehrte Frau Dr. Theuermann, wir möchten Ihnen unsere neue Mitarbeiterin vorstellen...',
    datum: new Date('2026-05-26T11:20:00'),
    typ: 'neue_person',
    prioritaet: 'niedrig',
    status: 'erledigt',
    firma: 'Pongratz Bau GmbH',
    sicherheitsFlag: false,
    entwurf: null,
  },
]

// ─── Config ───────────────────────────────────────────────────────────────────

const typConfig: Record<string, { label: string; icon: React.ReactNode; badge: any }> = {
  terminanfrage: { label: 'Terminanfrage', icon: <Clock size={12} />, badge: 'gruen' },
  zahlungseingang: { label: 'Zahlungseingang', icon: <Euro size={12} />, badge: 'gruen' },
  unfallmeldung: { label: '⚡ Unfallmeldung', icon: <AlertTriangle size={12} />, badge: 'rot' },
  neue_person: { label: 'Neue Person', icon: <Tag size={12} />, badge: 'grau' },
  allgemein: { label: 'Allgemein', icon: <Mail size={12} />, badge: 'grau' },
  mahnung: { label: 'Mahnung', icon: <Euro size={12} />, badge: 'amber' },
}

const statusConfig: Record<string, { label: string; badge: any }> = {
  neu: { label: 'Neu', badge: 'amber' },
  entwurf: { label: 'Entwurf bereit', badge: 'gruen' },
  erledigt: { label: 'Erledigt', badge: 'grau' },
  eskaliert: { label: 'Eskaliert', badge: 'rot' },
}

// ─── Haupt-Komponente ─────────────────────────────────────────────────────────

export function MailAssistent() {
  const [mails, setMails] = useState<MailItem[]>([])
  const [ausgewaehlt, setAusgewaehlt] = useState<MailItem | null>(null)
  const [filterStatus, setFilterStatus] = useState('ALLE')
  const [entwurfText, setEntwurfText] = useState('')
  const [entwurfMode, setEntwurfMode] = useState(false)
  const [ladeEntwurf, setLadeEntwurf] = useState(false)
  const [sendeErfolg, setSendeErfolg] = useState(false)
  const [sendet, setSendet] = useState(false)
  const [sendeError, setSendeError] = useState('')
  const [ladePostfach, setLadePostfach] = useState(false)
  const [imapKonfiguriert, setImapKonfiguriert] = useState(false)
  const [postfachFehler, setPostfachFehler] = useState('')

  const ladeEmails = useCallback(async () => {
    setLadePostfach(true)
    setPostfachFehler('')
    try {
      const res = await fetch('/api/mail/postfach')
      const data = await res.json()
      if (data.konfiguriert) {
        setImapKonfiguriert(true)
        if (data.mails?.length > 0) {
          setMails(data.mails)
          setAusgewaehlt(data.mails[0])
        } else if (data.error) {
          setPostfachFehler(data.error)
          setMails([])
        } else {
          setMails([])
        }
      } else {
        setImapKonfiguriert(false)
        setMails(DEMO_MAILS)
        setAusgewaehlt(DEMO_MAILS[0])
      }
    } catch {
      setMails(DEMO_MAILS)
      setAusgewaehlt(DEMO_MAILS[0])
    } finally {
      setLadePostfach(false)
    }
  }, [])

  useEffect(() => {
    ladeEmails()
  }, [ladeEmails])

  const gefiltert = filterStatus === 'ALLE'
    ? mails
    : mails.filter(m => m.status === filterStatus.toLowerCase())

  const neuAnzahl = mails.filter(m => m.status === 'neu').length
  const eskaliert = mails.filter(m => m.sicherheitsFlag || m.status === 'eskaliert').length

  function waehleAus(mail: MailItem) {
    setAusgewaehlt(mail)
    setEntwurfMode(false)
    setSendeErfolg(false)
    setSendeError('')
    setEntwurfText(mail.entwurf ?? '')
  }

  async function generiereEntwurf() {
    if (!ausgewaehlt) return
    setLadeEntwurf(true)
    try {
      const res = await fetch('/api/mail/entwurf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          betreff: ausgewaehlt.betreff,
          vorschau: ausgewaehlt.vorschau,
          von: ausgewaehlt.von,
          typ: ausgewaehlt.typ,
        }),
      })
      const data = await res.json()
      if (data.ok && data.entwurf) {
        setEntwurfText(data.entwurf)
        setEntwurfMode(true)
      } else {
        setEntwurfText(data.error ?? 'KI-Entwurf konnte nicht generiert werden.')
        setEntwurfMode(true)
      }
    } catch {
      setEntwurfText('Verbindungsfehler beim Generieren des Entwurfs.')
      setEntwurfMode(true)
    } finally {
      setLadeEntwurf(false)
    }
  }

  async function handleSenden() {
    if (!ausgewaehlt) return
    setSendet(true)
    setSendeError('')

    if (imapKonfiguriert) {
      try {
        const res = await fetch('/api/mail/senden', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: ausgewaehlt.von,
            subject: `Re: ${ausgewaehlt.betreff}`,
            text: entwurfText,
          }),
        })
        const data = await res.json()
        if (!data.ok) {
          setSendeError(data.error ?? 'Senden fehlgeschlagen.')
          setSendet(false)
          return
        }
      } catch {
        setSendeError('Verbindungsfehler beim Senden.')
        setSendet(false)
        return
      }
    }

    setMails(prev => prev.map(m =>
      m.id === ausgewaehlt.id ? { ...m, status: 'erledigt' } : m
    ))
    setSendeErfolg(true)
    setEntwurfMode(false)
    setSendet(false)
  }

  function markiereErledigt(id: string) {
    setMails(prev => prev.map(m =>
      m.id === id ? { ...m, status: 'erledigt' } : m
    ))
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-h1 text-neutral-dark">Mail-Assistent</h1>
          <p className="text-sm text-neutral mt-1">
            {imapKonfiguriert ? 'Echtes IMAP-Postfach verbunden' : 'Demo-Modus — IMAP in Einstellungen konfigurieren'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!imapKonfiguriert && (
            <Badge variant="grau" className="gap-1">
              <WifiOff size={11} /> Demo
            </Badge>
          )}
          {eskaliert > 0 && (
            <Badge variant="rot" className="gap-1">
              <AlertTriangle size={12} /> {eskaliert} eskaliert
            </Badge>
          )}
          {neuAnzahl > 0 && (
            <Badge variant="amber">{neuAnzahl} neu</Badge>
          )}
          <Button variant="secondary" size="sm" onClick={ladeEmails} disabled={ladePostfach}>
            <RefreshCw size={14} className={ladePostfach ? 'animate-spin' : ''} />
            {ladePostfach ? 'Lädt...' : 'Postfach abrufen'}
          </Button>
        </div>
      </div>

      {/* IMAP not configured hint */}
      {!imapKonfiguriert && (
        <div className="flex items-start gap-3 p-4 bg-[#f0f4ff] border border-blue-200 rounded-card">
          <WifiOff size={18} className="text-blue-500 shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-medium text-blue-700">Kein E-Mail-Konto verbunden</div>
            <div className="text-blue-600/80 mt-0.5">
              Demo-Daten werden angezeigt. Verbinde dein IMAP-Konto unter{' '}
              <a href="/einstellungen" className="underline font-medium">Einstellungen → Verbindungen</a>.
            </div>
          </div>
        </div>
      )}

      {/* Error banner */}
      {postfachFehler && (
        <div className="flex items-start gap-3 p-4 bg-[#fdeaea] border border-status-error rounded-card">
          <AlertTriangle size={18} className="text-status-error shrink-0 mt-0.5" />
          <div className="text-sm text-status-error">{postfachFehler}</div>
        </div>
      )}

      {/* Sicherheits-Eskalation Banner */}
      {eskaliert > 0 && (
        <div className="flex items-start gap-3 p-4 bg-[#fdeaea] border border-status-error rounded-card">
          <Shield size={20} className="text-status-error shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-status-error text-sm">Sicherheits-Eskalation aktiv</div>
            <div className="text-xs text-neutral mt-0.5">
              {eskaliert} Mail(s) wurden als kritisch eingestuft und werden NICHT automatisch beantwortet.
              Ihre direkte Bearbeitung ist erforderlich.
            </div>
          </div>
        </div>
      )}

      {/* Filter-Tabs */}
      <div className="flex gap-2 flex-wrap">
        {['ALLE', 'NEU', 'ENTWURF', 'ERLEDIGT', 'ESKALIERT'].map(s => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`px-3 py-1.5 text-xs rounded border transition-colors ${
              filterStatus === s ? 'bg-primary text-white border-primary' : 'border-neutral-border text-neutral hover:border-primary'
            }`}
          >
            {s === 'ALLE' ? `Alle (${mails.length})` : s === 'NEU' ? `Neu (${mails.filter(m => m.status === 'neu').length})` : s.charAt(0) + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* 2-Spalten Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Mail-Liste */}
        <div className="lg:col-span-2 space-y-2">
          {ladePostfach && mails.length === 0 ? (
            <div className="text-sm text-neutral-placeholder p-8 text-center border border-dashed border-neutral-border rounded-card">
              <RefreshCw size={20} className="animate-spin mx-auto mb-2 text-neutral-placeholder" />
              Postfach wird geladen...
            </div>
          ) : gefiltert.length === 0 ? (
            <div className="text-sm text-neutral-placeholder p-8 text-center border border-dashed border-neutral-border rounded-card">
              Keine Mails in dieser Kategorie.
            </div>
          ) : (
            gefiltert.map(mail => {
              const sCfg = statusConfig[mail.status]
              const tCfg = typConfig[mail.typ] ?? typConfig['allgemein']
              return (
                <button
                  key={mail.id}
                  onClick={() => waehleAus(mail)}
                  className={`w-full text-left p-3 rounded-card border transition-all ${
                    ausgewaehlt?.id === mail.id
                      ? 'border-primary bg-primary/5'
                      : mail.sicherheitsFlag
                      ? 'border-status-error bg-[#fdeaea] hover:border-status-error'
                      : mail.status === 'neu'
                      ? 'border-neutral-border bg-white hover:border-neutral font-medium'
                      : 'border-neutral-border bg-white hover:border-neutral opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className={`text-sm truncate ${mail.status === 'neu' ? 'font-semibold text-neutral-dark' : 'text-neutral'}`}>
                      {mail.sicherheitsFlag && '⚡ '}{mail.betreff}
                    </span>
                    <Badge variant={sCfg?.badge ?? 'grau'} className="shrink-0 text-xs">
                      {sCfg?.label}
                    </Badge>
                  </div>
                  <div className="text-xs text-neutral-placeholder truncate">{mail.vonName || mail.von}</div>
                  <div className="flex items-center justify-between mt-1.5">
                    <Badge variant={tCfg.badge} className="text-xs gap-1">
                      {tCfg.icon} {tCfg.label}
                    </Badge>
                    <span className="text-xs text-neutral-placeholder">
                      {formatDatumKurz(new Date(mail.datum).toISOString())}
                    </span>
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Detail-Ansicht */}
        {ausgewaehlt && (
          <div className="lg:col-span-3">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle className="text-base">
                    {ausgewaehlt.sicherheitsFlag && (
                      <span className="text-status-error mr-1">⚡</span>
                    )}
                    {ausgewaehlt.betreff}
                  </CardTitle>
                  <div className="space-y-0.5 mt-1">
                    <div className="text-xs text-neutral-placeholder">
                      Von: {ausgewaehlt.vonName ? `${ausgewaehlt.vonName} <${ausgewaehlt.von}>` : ausgewaehlt.von}
                    </div>
                    <div className="text-xs text-neutral-placeholder">
                      {ausgewaehlt.firma && `Firma: ${ausgewaehlt.firma} · `}
                      {new Date(ausgewaehlt.datum).toLocaleString('de-AT')}
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-1 items-end">
                  <Badge variant={typConfig[ausgewaehlt.typ]?.badge ?? 'grau'} className="gap-1">
                    {typConfig[ausgewaehlt.typ]?.icon} {typConfig[ausgewaehlt.typ]?.label ?? 'Allgemein'}
                  </Badge>
                  <Badge variant={statusConfig[ausgewaehlt.status]?.badge ?? 'grau'}>
                    {statusConfig[ausgewaehlt.status]?.label}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Mail-Text */}
                <div className="bg-neutral-bg rounded p-4 text-sm text-neutral-dark leading-relaxed border border-neutral-border">
                  {ausgewaehlt.vorschau}
                  <span className="text-neutral-placeholder"> [...]</span>
                </div>

                {/* Sicherheits-Eskalation */}
                {ausgewaehlt.sicherheitsFlag && (
                  <div className="flex items-start gap-3 p-4 bg-[#fdeaea] border border-status-error rounded">
                    <AlertTriangle size={18} className="text-status-error shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <div className="font-medium text-status-error">Automatische Antwort gesperrt</div>
                      <div className="text-neutral mt-1">
                        Diese Mail wurde als <strong>{typConfig[ausgewaehlt.typ]?.label}</strong> klassifiziert.
                        Gemäß Sicherheitsprotokoll ist Ihre direkte Bearbeitung erforderlich.
                        KI-Entwürfe sind für diesen Typ deaktiviert.
                      </div>
                    </div>
                  </div>
                )}

                {/* KI-Entwurf */}
                {!ausgewaehlt.sicherheitsFlag && (
                  <>
                    {!entwurfMode && !sendeErfolg && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={generiereEntwurf}
                          disabled={ladeEntwurf}
                        >
                          {ladeEntwurf ? (
                            <span className="flex items-center gap-2">
                              <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              KI generiert...
                            </span>
                          ) : (
                            <><FileText size={14} /> KI-Entwurf generieren</>
                          )}
                        </Button>
                        {ausgewaehlt.status !== 'erledigt' && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => markiereErledigt(ausgewaehlt.id)}
                          >
                            <CheckCircle size={14} /> Erledigt markieren
                          </Button>
                        )}
                      </div>
                    )}

                    {entwurfMode && !sendeErfolg && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-status-success animate-pulse" />
                          <span className="text-xs font-medium text-neutral-dark">KI-Entwurf — bitte prüfen vor dem Senden</span>
                        </div>
                        {ausgewaehlt.typ === 'terminanfrage' && (
                          <div className="bg-[#eaf5ef] border border-status-success/30 rounded p-3 text-xs text-neutral-placeholder">
                            Terminvorschläge basieren auf Ihrem Kalender (echte freie Zeiten).
                          </div>
                        )}
                        {sendeError && (
                          <div className="text-xs text-status-error bg-[#fdeaea] border border-status-error/30 rounded p-3">
                            {sendeError}
                          </div>
                        )}
                        <textarea
                          value={entwurfText}
                          onChange={e => setEntwurfText(e.target.value)}
                          rows={10}
                          className="w-full border border-neutral-border rounded p-3 text-sm text-neutral-dark resize-none focus:outline-none focus:border-primary"
                        />
                        <div className="flex gap-2">
                          <Button onClick={handleSenden} className="gap-2" disabled={sendet}>
                            {sendet ? (
                              <span className="flex items-center gap-2">
                                <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                Sendet...
                              </span>
                            ) : (
                              <><Send size={14} /> {imapKonfiguriert ? 'Senden' : 'Als gesendet markieren'}</>
                            )}
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => setEntwurfMode(false)}>
                            Abbrechen
                          </Button>
                        </div>
                      </div>
                    )}

                    {sendeErfolg && (
                      <div className="flex items-center gap-3 p-4 bg-[#eaf5ef] border border-status-success/30 rounded">
                        <CheckCircle size={20} className="text-status-success" />
                        <div>
                          <div className="font-medium text-status-success text-sm">
                            {imapKonfiguriert ? 'Mail gesendet' : 'Als erledigt markiert'}
                          </div>
                          <div className="text-xs text-neutral mt-0.5">Antwort wurde versendet und in der Akte vermerkt.</div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            {/* Mahnungs-Modul */}
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-sm">Mahnungswesen</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[
                    { firma: 'Pongratz Bau GmbH', nr: '2026-03', betrag: '€ 731,60', ueberfaellig: 15, stufe: 1 },
                  ].map((m, i) => (
                    <div key={i} className="flex items-center justify-between p-3 border border-status-warning/40 bg-[#fff8e8] rounded text-sm">
                      <div>
                        <div className="font-medium text-neutral-dark">{m.firma}</div>
                        <div className="text-xs text-neutral-placeholder">RG {m.nr} · {m.betrag} · {m.ueberfaellig} Tage überfällig</div>
                      </div>
                      <Button size="sm" variant="secondary" className="gap-1 text-status-warning border-status-warning/40">
                        <Send size={12} /> Mahnung {m.stufe}
                      </Button>
                    </div>
                  ))}
                  <div className="text-xs text-neutral-placeholder text-center py-2">
                    Mahnungen werden automatisch bei überfälligen Rechnungen vorgeschlagen.
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
