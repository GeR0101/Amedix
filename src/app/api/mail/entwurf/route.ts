import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import OpenAI from 'openai'
import { fetchBusyTimes, berechneFreieTermine } from '@/lib/kalender/caldav'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const { betreff, vorschau, von, typ } = await req.json()
  if (!betreff || !vorschau) {
    return NextResponse.json({ error: 'Fehlende Felder: betreff, vorschau' }, { status: 400 })
  }

  // For appointment requests: fetch real free slots
  let freieTermineText = ''
  if (typ === 'terminanfrage') {
    try {
      const calCfg = await prisma.kalenderKonfiguration.findUnique({ where: { userId: user.id } })
      let slots
      if (calCfg?.aktiv && calCfg.caldavUrl && calCfg.caldavUser && calCfg.caldavPassword) {
        const now = new Date()
        const inVierWochen = new Date()
        inVierWochen.setDate(now.getDate() + 28)
        const busy = await fetchBusyTimes(
          { caldavUrl: calCfg.caldavUrl, caldavUser: calCfg.caldavUser, caldavPassword: calCfg.caldavPassword },
          now,
          inVierWochen
        )
        slots = berechneFreieTermine(busy, 28, 90, 8, 17, 3)
      } else {
        slots = berechneFreieTermine([], 21, 90, 8, 17, 3)
      }
      if (slots.length > 0) {
        freieTermineText = '\n\nMeine freien Termine:\n' + slots.map(s => `– ${s.label}`).join('\n')
      }
    } catch {
      // ignore calendar errors — continue without slots
    }
  }

  const signatur = `\n\nMit freundlichen Grüßen\n${user.name}\nFachärztin für Arbeitsmedizin\nARBEITSMEDIZIN-GRAZ`

  const systemPrompt = `Du bist Dr. Tanja Theuermann, Fachärztin für Arbeitsmedizin in Graz.
Schreibe eine professionelle, kurze E-Mail-Antwort auf Deutsch.
Ton: freundlich, professionell, direkt.
Schreibe KEINE Betreffzeile, NUR den E-Mail-Text.
Beginne immer mit "Sehr geehrte Damen und Herren," oder falls ein Name bekannt ist mit "Sehr geehrter Herr/Sehr geehrte Frau [Name],".
Enden Sie IMMER mit dem exakten Signatur-Text: "${signatur.trim()}"
Füge NICHTS nach der Signatur hinzu.`

  const userPrompt = `Eingehende E-Mail:
Von: ${von || 'unbekannt'}
Betreff: ${betreff}
Text: ${vorschau}
${freieTermineText ? '\nNutze diese echten freien Termine für Terminvorschläge:' + freieTermineText : ''}

Schreibe eine passende Antwort.`

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.4,
      max_tokens: 600,
    })

    const entwurf = completion.choices[0]?.message?.content ?? ''
    return NextResponse.json({ ok: true, entwurf })
  } catch (e) {
    return NextResponse.json({ error: `KI-Fehler: ${String(e)}` }, { status: 500 })
  }
}
