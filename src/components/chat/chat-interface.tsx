'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Send, Mic, MicOff, Pencil, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Firma {
  id: string
  name: string
  kurzname: string | null
}

interface ChatMessage {
  id: string
  typ: 'user' | 'system' | 'fehler'
  text?: string
  zeilen?: string[]
  rueckfragen?: Array<{ frage: string; optionen: string[]; feld: string }>
  eintragId?: string
  parsed?: any
  timestamp: Date
}

interface ChatInterfaceProps {
  firmen: Firma[]
  userName: string
}

const STORAGE_KEY = 'amedix_chat_messages'
const FIRMA_KEY = 'amedix_chat_firma'

function ladeGespeicherteMessages(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultMessages()
    const parsed = JSON.parse(raw) as ChatMessage[]
    return parsed.map(m => ({ ...m, timestamp: new Date(m.timestamp) }))
  } catch {
    return defaultMessages()
  }
}

function defaultMessages(): ChatMessage[] {
  return [{
    id: 'welcome',
    typ: 'system',
    zeilen: [
      'Guten Tag! Ich bin bereit.',
      'Einfach eintippen oder sprechen: "4h Begehung Gratkorn bei Pichler GmbH"',
    ],
    timestamp: new Date(),
  }]
}

export function ChatInterface({ firmen, userName }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(defaultMessages)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedFirma, setSelectedFirma] = useState<Firma | null>(null)
  const [hoeren, setHoeren] = useState(false)
  const [korrekturFuer, setKorrekturFuer] = useState<{ eintragId: string; label: string; parsed?: any } | null>(null)
  const [firmaMenuOffen, setFirmaMenuOffen] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const recognitionRef = useRef<any>(null)
  const isHydrated = useRef(false)

  useEffect(() => {
    if (!isHydrated.current) {
      isHydrated.current = true
      const gespeichert = ladeGespeicherteMessages()
      setMessages(gespeichert)
      try {
        const firmaRaw = sessionStorage.getItem(FIRMA_KEY)
        if (firmaRaw) {
          const f = JSON.parse(firmaRaw) as Firma
          const aktuell = firmen.find(x => x.id === f.id)
          if (aktuell) setSelectedFirma(aktuell)
        }
      } catch { /* ignore */ }
    }
  }, [firmen])

  useEffect(() => {
    if (!isHydrated.current) return
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages)) } catch { /* ignore */ }
  }, [messages])

  useEffect(() => {
    if (!isHydrated.current) return
    try {
      if (selectedFirma) sessionStorage.setItem(FIRMA_KEY, JSON.stringify(selectedFirma))
      else sessionStorage.removeItem(FIRMA_KEY)
    } catch { /* ignore */ }
  }, [selectedFirma])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (korrekturFuer) {
      inputRef.current?.focus()
      startSprache()
    }
  }, [korrekturFuer])

  const sendeNachricht = useCallback(async (text: string) => {
    if (!text.trim() || loading) return

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      typ: 'user',
      text: korrekturFuer ? `↩ Korrektur: ${text}` : text,
      timestamp: new Date(),
    }
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    const isKorrektur = !!korrekturFuer
    const aktuellerEintragId = korrekturFuer?.eintragId
    const aktuellerOriginalParsed = korrekturFuer?.parsed
    setKorrekturFuer(null)

    try {
      const url = isKorrektur ? '/api/chat/korrigieren' : '/api/chat'
      const body = isKorrektur
        ? { text, eintragId: aktuellerEintragId, originalParsed: aktuellerOriginalParsed }
        : { text }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()

      if (!res.ok) {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          typ: 'fehler',
          zeilen: [data.error ?? 'Fehler beim Verarbeiten'],
          timestamp: new Date(),
        }])
        return
      }

      if (data.typ === 'bestaetigung') {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          typ: 'system',
          zeilen: data.zeilen,
          eintragId: data.eintragId,
          parsed: data.parsed,
          timestamp: new Date(),
        }])
        if (data.parsed?.firmaId) {
          const f = firmen.find(f => f.id === data.parsed.firmaId)
          if (f) setSelectedFirma(f)
        }
      } else if (data.typ === 'rueckfrage') {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          typ: 'system',
          rueckfragen: data.rueckfragen,
          parsed: data.parsed,
          zeilen: [],
          timestamp: new Date(),
        }])
      } else {
        // Unbekannte Antwort — nie still scheitern
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          typ: 'fehler',
          zeilen: [data.error ?? 'Unerwartete Antwort vom Server. Bitte erneut versuchen.'],
          timestamp: new Date(),
        }])
      }
    } catch {
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        typ: 'fehler',
        zeilen: ['Verbindungsfehler. Bitte erneut versuchen.'],
        timestamp: new Date(),
      }])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }, [loading, firmen, korrekturFuer])

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendeNachricht(input)
    }
    if (e.key === 'Escape' && korrekturFuer) {
      setKorrekturFuer(null)
      setInput('')
    }
  }

  function startSprache() {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) return
    if (hoeren) return
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
    const recognition = new SR()
    recognition.lang = 'de-AT'
    recognition.continuous = false
    recognition.interimResults = false
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript
      setInput(prev => prev + (prev ? ' ' : '') + transcript)
    }
    recognition.onerror = () => setHoeren(false)
    recognition.onend = () => setHoeren(false)
    recognition.start()
    recognitionRef.current = recognition
    setHoeren(true)
  }

  function toggleSprache() {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      alert('Spracherkennung wird in diesem Browser nicht unterstützt.')
      return
    }
    if (hoeren) {
      recognitionRef.current?.stop()
      setHoeren(false)
    } else {
      startSprache()
    }
  }

  function starteKorrektur(eintragId: string, label: string, parsed?: any) {
    setKorrekturFuer({ eintragId, label, parsed })
    setInput('')
  }

  const zeitString = (d: Date) =>
    d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="flex h-full">
      {/* ── Chat-Bereich ── */}
      <div className="flex-1 flex flex-col bg-neutral-bg min-w-0">

        {/* Header */}
        <div className="h-14 md:h-16 bg-white border-b border-neutral-border px-3 md:px-6 flex items-center gap-2 shrink-0">
          <div className="w-2 h-2 rounded-full bg-primary shrink-0" />

          {/* Firma-Chip — tap to open dropdown on mobile */}
          <button
            onClick={() => setFirmaMenuOffen(prev => !prev)}
            className="flex items-center gap-1.5 min-w-0 flex-1"
          >
            <span className="font-semibold text-neutral-dark text-sm truncate">
              {selectedFirma ? selectedFirma.name : 'Chat — Eintrag erfassen'}
            </span>
            {selectedFirma && (
              <span className="text-[10px] text-primary bg-primary/10 px-1.5 py-0.5 rounded shrink-0">aktiv</span>
            )}
            <ChevronDown size={14} className={cn(
              'text-neutral-placeholder shrink-0 transition-transform md:hidden',
              firmaMenuOffen && 'rotate-180'
            )} />
          </button>

          <button
            onClick={() => {
              if (confirm('Chatverlauf löschen?')) {
                sessionStorage.removeItem(STORAGE_KEY)
                sessionStorage.removeItem(FIRMA_KEY)
                setMessages(defaultMessages())
                setSelectedFirma(null)
              }
            }}
            className="text-xs text-neutral-placeholder hover:text-status-error transition-colors hidden md:block shrink-0"
          >
            Verlauf löschen
          </button>
        </div>

        {/* Mobile Firma-Dropdown */}
        {firmaMenuOffen && (
          <div className="md:hidden bg-white border-b border-neutral-border px-3 py-3 shadow-sm z-10">
            <div className="text-xs text-neutral-placeholder mb-2 font-medium uppercase tracking-wide">Firma wählen</div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => { setSelectedFirma(null); setFirmaMenuOffen(false) }}
                className={cn(
                  'px-3 py-1.5 text-xs rounded-full border transition-colors',
                  !selectedFirma ? 'bg-primary text-white border-primary' : 'border-neutral-border text-neutral'
                )}
              >
                Keine
              </button>
              {firmen.map(f => (
                <button
                  key={f.id}
                  onClick={() => { setSelectedFirma(f); setFirmaMenuOffen(false) }}
                  className={cn(
                    'px-3 py-1.5 text-xs rounded-full border transition-colors',
                    selectedFirma?.id === f.id
                      ? 'bg-primary text-white border-primary'
                      : 'border-neutral-border text-neutral'
                  )}
                >
                  {f.kurzname ?? f.name}
                </button>
              ))}
            </div>
            {selectedFirma && (
              <div className="flex gap-4 mt-3 pt-2 border-t border-neutral-border items-center">
                <a href={`/firmen/${selectedFirma.id}/akte`} className="text-xs text-primary">📋 Akte</a>
                <a href={`/firmen/${selectedFirma.id}/rechnung`} className="text-xs text-primary">💳 Rechnung</a>
                <button
                  onClick={() => {
                    sessionStorage.removeItem(STORAGE_KEY)
                    sessionStorage.removeItem(FIRMA_KEY)
                    setMessages(defaultMessages())
                    setSelectedFirma(null)
                    setFirmaMenuOffen(false)
                  }}
                  className="text-xs text-status-error ml-auto"
                >
                  Verlauf löschen
                </button>
              </div>
            )}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-3 md:px-6 py-4 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn('flex', msg.typ === 'user' ? 'justify-end' : 'justify-start')}
            >
              {msg.typ === 'user' ? (
                <div className="max-w-[88%] md:max-w-[70%]">
                  <div className={cn(
                    'rounded-card rounded-tr-sm px-3 md:px-4 py-2.5 text-sm',
                    msg.text?.startsWith('↩ Korrektur:')
                      ? 'bg-[#fff3cd] text-[#856404]'
                      : 'bg-primary text-white'
                  )}>
                    {msg.text}
                  </div>
                  <div className="text-xs text-neutral-placeholder text-right mt-1">
                    {zeitString(msg.timestamp)}
                  </div>
                </div>
              ) : (
                <div className="max-w-[92%] md:max-w-[75%]">
                  <div className={cn(
                    'rounded-card rounded-tl-sm px-3 md:px-4 py-2.5 text-sm space-y-1',
                    msg.typ === 'fehler'
                      ? 'bg-[#fdeaea] border border-status-error text-status-error'
                      : 'bg-white border border-neutral-border text-neutral-dark'
                  )}>
                    {msg.zeilen?.map((z, i) => (
                      <div key={i} className={i === 0 ? 'font-medium' : ''}>{z}</div>
                    ))}
                    {msg.rueckfragen?.map((rq, i) => (
                      <div key={i} className="mt-2">
                        <div className="font-medium mb-2">{rq.frage}</div>
                        <div className="flex flex-wrap gap-2">
                          {(rq.optionen ?? []).map((opt, j) => (
                            <button
                              key={j}
                              onClick={() => {
                                const rohText = msg.parsed?.rohText
                                if (rohText) {
                                  sendeNachricht(`${rohText}\n[Klärung: ${rq.feld} = ${opt}]`)
                                } else {
                                  sendeNachricht(opt)
                                }
                              }}
                              className="px-3 py-1.5 text-xs border border-primary text-primary rounded hover:bg-primary hover:text-white transition-colors"
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {msg.eintragId && msg.typ === 'system' && (
                    <button
                      onClick={() => starteKorrektur(msg.eintragId!, msg.zeilen?.[0] ?? '', msg.parsed)}
                      className="mt-1.5 flex items-center gap-1.5 text-xs text-neutral hover:text-primary transition-colors"
                    >
                      <Pencil size={11} /> Korrigieren
                    </button>
                  )}
                  <div className="text-xs text-neutral-placeholder mt-1">
                    {zeitString(msg.timestamp)}
                  </div>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-neutral-border rounded-card rounded-tl-sm px-4 py-3">
                <div className="flex gap-1">
                  <div className="w-2 h-2 rounded-full bg-neutral-border animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-2 h-2 rounded-full bg-neutral-border animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-2 h-2 rounded-full bg-neutral-border animate-bounce" />
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Korrektur-Banner */}
        {korrekturFuer && (
          <div className="shrink-0 bg-[#fff8e1] border-t-2 border-[#f59e0b] px-3 md:px-4 py-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#92400e] min-w-0">
              <Pencil size={14} className="shrink-0" />
              <span className="text-xs md:text-sm truncate">
                <strong>Korrektur-Modus:</strong>
                <span className="hidden md:inline"> Sprich oder tippe den richtigen Eintrag</span>
              </span>
            </div>
            <button
              onClick={() => { setKorrekturFuer(null); setInput('') }}
              className="text-xs text-[#92400e] hover:text-[#78350f] underline shrink-0 ml-3"
            >
              Abbrechen
            </button>
          </div>
        )}

        {/* Input */}
        <div className="shrink-0 bg-white border-t border-neutral-border p-3 md:p-4">
          <div className="flex gap-2 items-end">
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                korrekturFuer
                  ? '🎤 Korrigierten Eintrag sprechen oder tippen…'
                  : '4h Begehung Gratkorn bei Pichler GmbH'
              }
              rows={2}
              disabled={loading}
              className={cn(
                'flex-1 resize-none rounded border px-3 py-2.5 text-sm text-neutral-dark placeholder:text-neutral-placeholder focus:outline-none focus:shadow-focus disabled:opacity-50',
                korrekturFuer
                  ? 'border-[#f59e0b] focus:border-[#f59e0b] bg-[#fffbeb]'
                  : 'border-neutral-border focus:border-primary'
              )}
            />
            {/* Mic button */}
            <button
              onClick={toggleSprache}
              className={cn(
                'w-12 h-12 md:w-10 md:h-10 rounded-full md:rounded border flex items-center justify-center transition-colors shrink-0',
                hoeren
                  ? 'bg-status-error border-status-error text-white animate-pulse'
                  : korrekturFuer
                  ? 'bg-[#f59e0b] border-[#f59e0b] text-white'
                  : 'border-neutral-border text-neutral hover:border-primary hover:text-primary'
              )}
              title={hoeren ? 'Aufnahme stoppen' : 'Spracheingabe'}
            >
              {hoeren ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            {/* Send button */}
            <button
              onClick={() => sendeNachricht(input)}
              disabled={loading || !input.trim()}
              className={cn(
                'w-12 h-12 md:w-10 md:h-10 rounded-full md:rounded flex items-center justify-center transition-colors disabled:opacity-40 shrink-0',
                korrekturFuer ? 'bg-[#f59e0b] text-white' : 'bg-primary hover:bg-primary/90 text-white'
              )}
              aria-label="Senden"
            >
              <Send size={18} />
            </button>
          </div>
          <div className="text-xs text-neutral-placeholder mt-1.5 hidden md:block">
            {korrekturFuer
              ? 'Enter zum Korrigieren · Esc zum Abbrechen'
              : 'Enter zum Senden · Shift+Enter für neue Zeile'
            }
          </div>
        </div>
      </div>

      {/* ── Firma-Kontext Panel — Desktop only ── */}
      <div className="hidden md:flex w-64 shrink-0 bg-white border-l border-neutral-border flex-col">
        <div className="h-16 px-4 flex items-center border-b border-neutral-border">
          <span className="text-sm font-semibold text-neutral-dark">Firma-Kontext</span>
        </div>

        {selectedFirma ? (
          <div className="p-4 space-y-3">
            <div>
              <div className="text-xs text-neutral-placeholder uppercase tracking-wide mb-1">Aktive Firma</div>
              <div className="font-semibold text-neutral-dark">{selectedFirma.name}</div>
            </div>
            <div className="space-y-2 pt-2 border-t border-neutral-border">
              <a href={`/firmen/${selectedFirma.id}/akte`} className="flex items-center gap-2 text-sm text-primary hover:underline">
                📋 Akte öffnen
              </a>
              <a href={`/firmen/${selectedFirma.id}/rechnung`} className="flex items-center gap-2 text-sm text-primary hover:underline">
                💳 Rechnung
              </a>
            </div>
          </div>
        ) : (
          <div className="p-4 text-sm text-neutral-placeholder">
            <p>Kein Kontext aktiv.</p>
            <p className="mt-2">Firma wird nach dem ersten Eintrag angezeigt.</p>
          </div>
        )}

        <div className="mt-auto p-4 border-t border-neutral-border">
          <div className="text-xs text-neutral-placeholder uppercase tracking-wide mb-2">Firma wählen</div>
          <select
            onChange={e => {
              const f = firmen.find(x => x.id === e.target.value)
              setSelectedFirma(f ?? null)
            }}
            value={selectedFirma?.id ?? ''}
            className="w-full text-sm border border-neutral-border rounded px-2 py-1.5 text-neutral-dark focus:outline-none focus:border-primary"
          >
            <option value="">– Keine –</option>
            {firmen.map(f => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  )
}
