import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import { fetchEmails } from '@/lib/mail/imap'

// Simple keyword-based mail classification
function klassifiziereMail(betreff: string, text: string): {
  typ: string
  prioritaet: 'kritisch' | 'normal' | 'niedrig'
  sicherheitsFlag: boolean
} {
  const lower = (betreff + ' ' + text).toLowerCase()

  if (/unfall|verletzt|notfall|sofort|dringend/.test(lower)) {
    return { typ: 'unfallmeldung', prioritaet: 'kritisch', sicherheitsFlag: true }
  }
  if (/termin|begehung|besuch|vereinbar|anfrage|wann/.test(lower)) {
    return { typ: 'terminanfrage', prioritaet: 'normal', sicherheitsFlag: false }
  }
  if (/bezahlt|überweisung|zahlung|rechnung.*bezahl|zahlung.*eingeg/.test(lower)) {
    return { typ: 'zahlungseingang', prioritaet: 'normal', sicherheitsFlag: false }
  }
  if (/mahnung|überfällig|erinnerung.*rechnung/.test(lower)) {
    return { typ: 'mahnung', prioritaet: 'normal', sicherheitsFlag: false }
  }
  if (/neue.*mitarbeit|mitarbeit.*vorstell|neuer.*kollege/.test(lower)) {
    return { typ: 'neue_person', prioritaet: 'niedrig', sicherheitsFlag: false }
  }
  return { typ: 'allgemein', prioritaet: 'normal', sicherheitsFlag: false }
}

// Try to match sender email domain to a known Firma
async function firmaAusEmail(vonEmail: string): Promise<string | null> {
  const domain = vonEmail.split('@')[1]?.toLowerCase()
  if (!domain) return null

  const firmen = await prisma.firma.findMany({
    where: { aktiv: true },
    select: { id: true, name: true },
  })

  // Simple: check if firm name parts appear in the domain
  for (const f of firmen) {
    const wörter = f.name.toLowerCase().split(/\s+/).filter(w => w.length > 3)
    if (wörter.some(w => domain.includes(w))) return f.id
  }
  return null
}

export async function GET() {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const imapCfg = await prisma.imapKonfiguration.findUnique({ where: { userId: user.id } })
  if (!imapCfg || !imapCfg.aktiv) {
    return NextResponse.json({ konfiguriert: false, mails: [] })
  }

  try {
    const rawMails = await fetchEmails({
      imapHost: imapCfg.imapHost,
      imapPort: imapCfg.imapPort,
      imapSsl: imapCfg.imapSsl,
      imapUser: imapCfg.imapUser,
      imapPassword: imapCfg.imapPassword,
    }, 30)

    const mails = await Promise.all(rawMails.map(async m => {
      const klassifizierung = klassifiziereMail(m.betreff, m.vorschau)

      // Auto-track Arbeitsunfall: create record if not yet tracked (keyed by IMAP UID)
      if (klassifizierung.typ === 'unfallmeldung' && m.uid) {
        const mailUid = `imap-${imapCfg.imapUser}-${m.uid}`
        const existing = await prisma.arbeitsunfall.findUnique({ where: { mailUid } })
        if (!existing) {
          const firmaId = await firmaAusEmail(m.von)
          await prisma.arbeitsunfall.create({
            data: {
              mailUid,
              mailVon: m.von,
              mailBetreff: m.betreff,
              beschreibung: m.vorschau?.slice(0, 1000) ?? m.betreff,
              person: m.vonName ?? m.von,
              firmaId,
              datum: new Date(m.datum),
              status: 'GEMELDET',
            },
          })
        }
      }

      return {
        id: `imap-${m.uid}`,
        uid: m.uid,
        von: m.von,
        vonName: m.vonName,
        betreff: m.betreff,
        vorschau: m.vorschau || '(keine Vorschau)',
        datum: m.datum,
        status: m.gelesen ? 'erledigt' : 'neu',
        ...klassifizierung,
        firma: '',
        entwurf: null,
      }
    }))

    return NextResponse.json({ konfiguriert: true, mails })
  } catch (e) {
    return NextResponse.json(
      { error: `IMAP-Fehler: ${String(e)}`, konfiguriert: true, mails: [] },
      { status: 500 }
    )
  }
}
