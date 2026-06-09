import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import { extrahiereEintrag } from '@/lib/ki/claude'
import { fuegePostenHinzu, addOffSitePosten } from '@/lib/finanz/finanz'
import { bucheStunden } from '@/lib/praeventionszeit/praeventionszeit'
import { format } from 'date-fns'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })
  }

  const body = await req.json()
  const { text } = body

  if (!text?.trim()) {
    return NextResponse.json({ error: 'Kein Text angegeben' }, { status: 400 })
  }

  // Kontext laden
  const [firmen, personen] = await Promise.all([
    prisma.firma.findMany({
      where: { aktiv: true },
      select: { id: true, name: true, kurzname: true },
    }),
    prisma.person.findMany({
      where: { aktiv: true },
      select: { id: true, vorname: true, nachname: true, firmaId: true, aliaseJson: true },
    }),
  ])

  // KI-Extraktion
  const heute = format(new Date(), 'yyyy-MM-dd')
  let parsed
  try {
    parsed = await extrahiereEintrag(text, { firmen, personen }, heute)
  } catch (e) {
    console.error('KI Fehler:', e)
    return NextResponse.json(
      { error: 'KI-Extraktion fehlgeschlagen', details: String(e) },
      { status: 500 }
    )
  }

  // Null-Sicherheit: GPT könnte rueckfragen weglassen
  if (!Array.isArray(parsed.rueckfragen)) parsed.rueckfragen = []

  // Rückfrage nur wenn es tatsächlich Fragen gibt
  if (parsed.rueckfragen.length > 0) {
    return NextResponse.json({
      typ: 'rueckfrage',
      rueckfragen: parsed.rueckfragen,
      parsed,
    })
  }

  // Firma muss gefunden sein
  if (!parsed.firmaId) {
    return NextResponse.json({
      typ: 'rueckfrage',
      rueckfragen: [{
        frage: `Welche Firma meinst du mit "${parsed.firmaName}"?`,
        optionen: firmen.slice(0, 4).map(f => f.name),
        feld: 'firmaId',
      }],
      parsed,
    })
  }

  const user = await prisma.user.findUnique({ where: { email: session.user.email! } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const firma = await prisma.firma.findUnique({ where: { id: parsed.firmaId } })
  if (!firma) return NextResponse.json({ error: 'Firma nicht gefunden' }, { status: 404 })

  const datum = new Date(parsed.datum)
  const jahr = datum.getFullYear()

  // Alles in einer Transaktion
  const result = await prisma.$transaction(async (tx) => {
    // 1. Eintrag anlegen
    const eintrag = await tx.eintrag.create({
      data: {
        firmaId: parsed.firmaId!,
        autorId: user.id,
        datum,
        stundenAmed: parsed.stunden,
        stundenAfa: parsed.stundenAfa,
        typ: parsed.typ as any,
        ort: parsed.ort,
        beschreibung: parsed.beschreibung,
        chatInputRaw: text,
        anwesendeJson: JSON.stringify(parsed.anwesendeIds),
        quelle: 'CHAT',
        kiKonfidenz: parsed.konfidenz,
        freigegeben: true,
      },
    })

    // 2. Maßnahmen anlegen
    for (const m of parsed.massnahmenKandidaten) {
      const faellig = m.faelligIn
        ? new Date(Date.now() + m.faelligIn * 24 * 60 * 60 * 1000)
        : undefined

      const massnahme = await tx.massnahme.create({
        data: {
          firmaId: parsed.firmaId!,
          eintragId: eintrag.id,
          titel: m.titel,
          prioritaet: m.prioritaet,
          faellig,
        },
      })

      // Wiedervorlage für jede Maßnahme
      if (faellig) {
        await tx.wiedervorlage.create({
          data: {
            firmaId: parsed.firmaId!,
            massnahmeId: massnahme.id,
            typ: 'MASSNAHME',
            titel: m.titel,
            faellig,
          },
        })
      }
    }

    return eintrag
  })

  // Domain-Services außerhalb der Transaktion (parallel)
  await Promise.all([
    // Rechnung: Posten hinzufügen
    fuegePostenHinzu({
      firmaId: parsed.firmaId,
      eintragId: result.id,
      datum,
      beschreibung: `${parsed.typ === 'BEGEHUNG' ? 'Begehung' : parsed.typ}${parsed.ort ? ' ' + parsed.ort : ''}`,
      stunden: parsed.stunden,
      stundensatz: Number(firma.stundensatzAmed),
    }),
    // Off-Site Anteil
    firma.offSiteAnteilProzent > 0
      ? addOffSitePosten({
          firmaId: parsed.firmaId,
          eintragId: result.id,
          datum,
          stundenOnSite: parsed.stunden,
          stundensatz: Number(firma.stundensatzAmed),
        })
      : Promise.resolve(),
    // Präventionszeit buchen
    bucheStunden({
      firmaId: parsed.firmaId,
      jahr,
      stundenAmed: parsed.stunden,
      stundenAfa: parsed.stundenAfa,
    }),
  ])

  // Bestätigung aufbauen
  const zeilen = [
    `✓ Erfasst: ${firma.name} · ${parsed.stunden}h · ${parsed.typ}${parsed.ort ? ' ' + parsed.ort : ''}`,
    `📋 Eintrag in Akte angelegt`,
    `💳 Rechnung: Posten hinzugefügt`,
  ]
  if (firma.offSiteAnteilProzent > 0) {
    zeilen.push(`📍 Off-Site ${(parsed.stunden * 0.25).toFixed(1)}h automatisch ergänzt`)
  }
  for (const m of parsed.massnahmenKandidaten) {
    zeilen.push(`⚠️ Maßnahme: "${m.titel}" angelegt`)
  }

  return NextResponse.json({
    typ: 'bestaetigung',
    eintragId: result.id,
    zeilen,
    parsed,
  })
}
