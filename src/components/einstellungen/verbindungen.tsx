'use client'

import { useState, useEffect } from 'react'
import { CheckCircle, XCircle, Loader2, Mail, Calendar, ChevronDown, ChevronUp, Eye, EyeOff } from 'lucide-react'

type TestStatus = 'idle' | 'testing' | 'ok' | 'fehler'

function StatusBadge({ status, fehler }: { status: TestStatus; fehler?: string }) {
  if (status === 'idle') return null
  if (status === 'testing') return (
    <span className="flex items-center gap-1.5 text-xs text-neutral-placeholder">
      <Loader2 size={13} className="animate-spin" /> Verbinde...
    </span>
  )
  if (status === 'ok') return (
    <span className="flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
      <CheckCircle size={13} /> Verbindung erfolgreich
    </span>
  )
  return (
    <span className="flex items-center gap-1.5 text-xs text-red-600">
      <XCircle size={13} /> {fehler ?? 'Verbindung fehlgeschlagen'}
    </span>
  )
}

function PasswordField({ value, onChange, placeholder }: {
  value: string; onChange: (v: string) => void; placeholder?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder ?? '••••••••'}
        className="w-full border border-neutral-border rounded-lg px-3 py-2 text-sm text-neutral-dark focus:outline-none focus:border-primary pr-9"
      />
      <button
        type="button"
        onClick={() => setShow(s => !s)}
        className="absolute right-2.5 top-2.5 text-neutral-placeholder hover:text-neutral"
      >
        {show ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-neutral-placeholder uppercase tracking-wide mb-1.5 block font-medium">{label}</label>
      {children}
    </div>
  )
}

function Input({ value, onChange, placeholder, type = 'text' }: {
  value: string; onChange: (v: string) => void; placeholder?: string; type?: string
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full border border-neutral-border rounded-lg px-3 py-2 text-sm text-neutral-dark focus:outline-none focus:border-primary"
    />
  )
}

// ─── IMAP Section ──────────────────────────────────────────────────────────────

export function ImapVerbindung() {
  const [offen, setOffen] = useState(false)
  const [geladen, setGeladen] = useState(false)
  const [speichern, setSpeichern] = useState(false)
  const [gespeichert, setGespeichert] = useState(false)

  const [imapHost, setImapHost] = useState('')
  const [imapPort, setImapPort] = useState('993')
  const [imapSsl, setImapSsl] = useState(true)
  const [imapUser, setImapUser] = useState('')
  const [imapPassword, setImapPassword] = useState('')

  const [smtpHost, setSmtpHost] = useState('')
  const [smtpPort, setSmtpPort] = useState('587')
  const [smtpSsl, setSmtpSsl] = useState(false)
  const [smtpUser, setSmtpUser] = useState('')
  const [smtpPassword, setSmtpPassword] = useState('')
  const [fromName, setFromName] = useState('')
  const [fromEmail, setFromEmail] = useState('')

  const [imapStatus, setImapStatus] = useState<TestStatus>('idle')
  const [smtpStatus, setSmtpStatus] = useState<TestStatus>('idle')
  const [imapFehler, setImapFehler] = useState('')
  const [smtpFehler, setSmtpFehler] = useState('')

  useEffect(() => {
    fetch('/api/einstellungen/imap')
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(d => {
      if (d.konfiguriert) {
        setImapHost(d.imapHost ?? '')
        setImapPort(String(d.imapPort ?? 993))
        setImapSsl(d.imapSsl ?? true)
        setImapUser(d.imapUser ?? '')
        setSmtpHost(d.smtpHost ?? '')
        setSmtpPort(String(d.smtpPort ?? 587))
        setSmtpSsl(d.smtpSsl ?? false)
        setSmtpUser(d.smtpUser ?? '')
        setFromName(d.fromName ?? '')
        setFromEmail(d.fromEmail ?? '')
        setOffen(false)
      } else {
        setOffen(true)
      }
      setGeladen(true)
    }).catch(() => { setGeladen(true); setOffen(true) })
  }, [])

  async function testVerbindung(typ: 'imap' | 'smtp') {
    if (typ === 'imap') { setImapStatus('testing'); setImapFehler('') }
    else { setSmtpStatus('testing'); setSmtpFehler('') }

    const body = typ === 'imap'
      ? { typ, imapHost, imapPort, imapSsl, imapUser, imapPassword }
      : { typ, smtpHost, smtpPort, smtpSsl, smtpUser, smtpPassword }

    const res = await fetch('/api/einstellungen/imap/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).then(r => r.json())

    if (typ === 'imap') {
      setImapStatus(res.ok ? 'ok' : 'fehler')
      setImapFehler(res.fehler ?? '')
    } else {
      setSmtpStatus(res.ok ? 'ok' : 'fehler')
      setSmtpFehler(res.fehler ?? '')
    }
  }

  async function handleSpeichern() {
    setSpeichern(true)
    await fetch('/api/einstellungen/imap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imapHost, imapPort, imapSsl, imapUser, imapPassword,
        smtpHost, smtpPort, smtpSsl, smtpUser, smtpPassword,
        fromName, fromEmail,
      }),
    })
    setSpeichern(false)
    setGespeichert(true)
    setTimeout(() => setGespeichert(false), 3000)
    setOffen(false)
  }

  const konfiguriert = geladen && imapHost && smtpHost

  return (
    <div className="bg-white rounded-card border border-neutral-border overflow-hidden">
      <button
        onClick={() => setOffen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-neutral-bg/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${konfiguriert ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
            <Mail size={16} />
          </div>
          <div className="text-left">
            <div className="text-sm font-semibold text-neutral-dark">E-Mail-Konto (IMAP/SMTP)</div>
            <div className="text-xs text-neutral-placeholder mt-0.5">
              {konfiguriert ? `${imapUser} — verbunden` : 'Noch nicht konfiguriert'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {konfiguriert && !offen && (
            <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium bg-emerald-50 px-2 py-0.5 rounded-full">
              <CheckCircle size={11} /> Aktiv
            </span>
          )}
          {gespeichert && <span className="text-xs text-emerald-600">Gespeichert ✓</span>}
          {offen ? <ChevronUp size={16} className="text-neutral-placeholder" /> : <ChevronDown size={16} className="text-neutral-placeholder" />}
        </div>
      </button>

      {offen && (
        <div className="px-5 pb-5 border-t border-neutral-border space-y-6 pt-5">
          {/* IMAP */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-neutral-dark">Posteingang (IMAP)</h3>
              <button
                onClick={() => testVerbindung('imap')}
                disabled={!imapHost || !imapUser || !imapPassword}
                className="text-xs text-primary hover:underline disabled:opacity-40 disabled:no-underline"
              >
                Verbindung testen
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Server">
                <Input value={imapHost} onChange={setImapHost} placeholder="mail.meinserver.at" />
              </Field>
              <Field label="Port">
                <Input value={imapPort} onChange={setImapPort} placeholder="993" type="number" />
              </Field>
              <Field label="Benutzername / E-Mail">
                <Input value={imapUser} onChange={setImapUser} placeholder="dr.theuermann@meinserver.at" />
              </Field>
              <Field label="Passwort">
                <PasswordField value={imapPassword} onChange={setImapPassword} />
              </Field>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <input type="checkbox" id="imapssl" checked={imapSsl} onChange={e => setImapSsl(e.target.checked)} className="accent-primary" />
              <label htmlFor="imapssl" className="text-xs text-neutral">SSL/TLS verwenden</label>
              <div className="ml-auto">
                <StatusBadge status={imapStatus} fehler={imapFehler} />
              </div>
            </div>
          </div>

          {/* SMTP */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-neutral-dark">Postausgang (SMTP)</h3>
              <button
                onClick={() => testVerbindung('smtp')}
                disabled={!smtpHost || !smtpUser || !smtpPassword}
                className="text-xs text-primary hover:underline disabled:opacity-40 disabled:no-underline"
              >
                Verbindung testen
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Server">
                <Input value={smtpHost} onChange={setSmtpHost} placeholder="smtp.meinserver.at" />
              </Field>
              <Field label="Port">
                <Input value={smtpPort} onChange={setSmtpPort} placeholder="587" type="number" />
              </Field>
              <Field label="Benutzername">
                <Input value={smtpUser} onChange={setSmtpUser} placeholder="dr.theuermann@meinserver.at" />
              </Field>
              <Field label="Passwort">
                <PasswordField value={smtpPassword} onChange={setSmtpPassword} />
              </Field>
              <Field label="Absendername">
                <Input value={fromName} onChange={setFromName} placeholder="Dr. Tanja Theuermann" />
              </Field>
              <Field label="Absender-E-Mail (optional)">
                <Input value={fromEmail} onChange={setFromEmail} placeholder="tanja@arbeitsmedizin-graz.at" />
              </Field>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <input type="checkbox" id="smtpssl" checked={smtpSsl} onChange={e => setSmtpSsl(e.target.checked)} className="accent-primary" />
              <label htmlFor="smtpssl" className="text-xs text-neutral">SSL verwenden (Port 465)</label>
              <div className="ml-auto">
                <StatusBadge status={smtpStatus} fehler={smtpFehler} />
              </div>
            </div>
          </div>

          <button
            onClick={handleSpeichern}
            disabled={speichern || !imapHost || !smtpHost}
            className="w-full bg-primary text-white rounded-lg py-2.5 text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {speichern ? 'Speichert...' : 'Konfiguration speichern'}
          </button>
        </div>
      )}
    </div>
  )
}

// ─── CalDAV Section ────────────────────────────────────────────────────────────

export function KalenderVerbindung() {
  const [offen, setOffen] = useState(false)
  const [geladen, setGeladen] = useState(false)
  const [speichern, setSpeichern] = useState(false)
  const [gespeichert, setGespeichert] = useState(false)

  const [caldavUrl, setCaldavUrl] = useState('')
  const [caldavUser, setCaldavUser] = useState('')
  const [caldavPassword, setCaldavPassword] = useState('')
  const [testStatus, setTestStatus] = useState<TestStatus>('idle')
  const [testFehler, setTestFehler] = useState('')

  useEffect(() => {
    fetch('/api/einstellungen/kalender')
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(d => {
        if (d.konfiguriert) {
          setCaldavUrl(d.caldavUrl ?? '')
          setCaldavUser(d.caldavUser ?? '')
          setOffen(false)
        } else {
          setOffen(true)
        }
        setGeladen(true)
      })
      .catch(() => { setGeladen(true); setOffen(true) })
  }, [])

  async function testVerbindung() {
    setTestStatus('testing')
    setTestFehler('')
    const res = await fetch('/api/einstellungen/kalender/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caldavUrl, caldavUser, caldavPassword }),
    }).then(r => r.json())
    setTestStatus(res.ok ? 'ok' : 'fehler')
    setTestFehler(res.fehler ?? '')
  }

  async function handleSpeichern() {
    setSpeichern(true)
    await fetch('/api/einstellungen/kalender', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caldavUrl, caldavUser, caldavPassword }),
    })
    setSpeichern(false)
    setGespeichert(true)
    setTimeout(() => setGespeichert(false), 3000)
    setOffen(false)
  }

  const konfiguriert = geladen && caldavUrl && caldavUser

  return (
    <div className="bg-white rounded-card border border-neutral-border overflow-hidden">
      <button
        onClick={() => setOffen(o => !o)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-neutral-bg/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${konfiguriert ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
            <Calendar size={16} />
          </div>
          <div className="text-left">
            <div className="text-sm font-semibold text-neutral-dark">Kalender (CalDAV)</div>
            <div className="text-xs text-neutral-placeholder mt-0.5">
              {konfiguriert ? `${caldavUser} — verbunden` : 'Noch nicht konfiguriert'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {konfiguriert && !offen && (
            <span className="flex items-center gap-1 text-xs text-blue-600 font-medium bg-blue-50 px-2 py-0.5 rounded-full">
              <CheckCircle size={11} /> Aktiv
            </span>
          )}
          {gespeichert && <span className="text-xs text-emerald-600">Gespeichert ✓</span>}
          {offen ? <ChevronUp size={16} className="text-neutral-placeholder" /> : <ChevronDown size={16} className="text-neutral-placeholder" />}
        </div>
      </button>

      {offen && (
        <div className="px-5 pb-5 border-t border-neutral-border space-y-4 pt-5">
          <div className="text-xs text-neutral-placeholder bg-blue-50 rounded-lg p-3 border border-blue-100">
            <strong className="text-blue-700">CalDAV</strong> funktioniert mit jedem Standard-Kalender:
            Nextcloud, iCloud, Exchange/Outlook, Fastmail, Posteo, Horde u.v.m.
            Die URL findest du in den Kalender-Einstellungen deines Servers.
          </div>

          <div className="space-y-3">
            <Field label="CalDAV-URL">
              <Input
                value={caldavUrl}
                onChange={setCaldavUrl}
                placeholder="https://nextcloud.meinserver.at/remote.php/dav/calendars/dr.theuermann/personal/"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Benutzername">
                <Input value={caldavUser} onChange={setCaldavUser} placeholder="dr.theuermann" />
              </Field>
              <Field label="Passwort">
                <PasswordField value={caldavPassword} onChange={setCaldavPassword} />
              </Field>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <button
              onClick={testVerbindung}
              disabled={!caldavUrl || !caldavUser || !caldavPassword}
              className="text-xs text-primary hover:underline disabled:opacity-40 disabled:no-underline"
            >
              Verbindung testen
            </button>
            <StatusBadge status={testStatus} fehler={testFehler} />
          </div>

          <div className="text-xs text-neutral-placeholder space-y-1 pt-1">
            <div className="font-medium text-neutral-dark">Was Amedix mit dem Kalender macht:</div>
            <div>• Freie Termine werden beim E-Mail-Antworten automatisch vorgeschlagen</div>
            <div>• Eingetragene Begehungen werden als Kalender-Ereignisse eingetragen</div>
            <div>• Kein Lesen von privaten Termininhalten — nur Frei/Belegt-Abfrage</div>
          </div>

          <button
            onClick={handleSpeichern}
            disabled={speichern || !caldavUrl || !caldavUser}
            className="w-full bg-primary text-white rounded-lg py-2.5 text-sm font-medium hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {speichern ? 'Speichert...' : 'Kalender speichern'}
          </button>
        </div>
      )}
    </div>
  )
}
