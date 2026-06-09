import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import { korrigiereEintrag } from '@/lib/ki/claude'
import { fuegePostenHinzu, addOffSitePosten, aktualisiereRechnungsSummen } from '@/lib/finanz/finanz'
import { bucheStunden } from '@/lib/praeventionszeit/praeventionszeit'
import { format } from 'date-fns'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user) {
    return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })
  }

  const body = await req.json()
  const { text, eintragId, originalParsed } = body

  if (!text?.trim()) {
    return NextResponse.json({ error: 'Kein Text angegeben' }, { status: 400 })
  }
  if (!eintragId) {
    return NextResponse.json({ error: 'Kein eintragId angegeben' }, { status: 400 })
  }

  // Alten Eintrag laden
  const alterEintrag = await prisma.eintrag.findUnique({
    where: { id: eintragId },
    include: { massnahmen: true },
  })

  if (!alterEintrag) {
    return NextResponse.json({ error: 'Eintrag nicht gefunden' }, { status: 404 })
  }

  // Alten Eintrag vollständig rückgängig machen
  await prisma.$transaction(async (tx) => {
    // 1. Wiedervorlagen der Maßnahmen löschen
    const massnahmenIds = alterEintrag.massnahmen.map(m => m.id)
    if (massnahmenIds.length > 0) {
      await tx.wiedervorlage.deleteMany({ where: { massnahmeId: { in: massnahmenIds } } })
      await tx.massnahme.deleteMany({ where: { eintragId } })
    }

    // 2. Rechnungsposten löschen + Summen aktualisieren
    const betroffenePosten = await tx.rechnungsPosten.findMany({ where: { eintragId } })
    const betroffeneRechnungIds = [...new Set(betroffenePosten.map(p => p.rechnungId))]
    await tx.rechnungsPosten.deleteMany({ where: { eintragId } })
    // Summen nach dem Löschen
    for (const rId of betroffeneRechnungIds) {
      const verbleibend = await tx.rechnungsPosten.findMany({ where: { rechnungId: rId } })
      const gesamt = verbleibend.reduce((s, p) => s + Number(p.betrag), 0)
      const ustPflichtig = gesamt * 0.9
      const ust = ustPflichtig * 0.2
      await tx.rechnung.update({
        where: { id: rId },
        data: {
          summeNettoUstPflichtig: ustPflichtig,
          summeNettoUstFrei: gesamt * 0.1,
          ustBetrag: ust,
          brutto: gesamt + ust,
        },
      })
    }

    // 3. Stundenkonto rückbuchen
    const jahr = new Date(alterEintrag.datum).getFullYear()
    await tx.stundenkonto.updateMany({
      where: { firmaId: alterEintrag.firmaId, jahr },
      data: {
        istAmed: { decrement: alterEintrag.stundenAmed },
        istAfa: { decrement: alterEintrag.stundenAfa },
      },
    })

    // 4. Eintrag löschen
    await tx.eintrag.delete({ where: { id: eintragId } })
  })

  // Kontext laden
  const [firmen, personen] = await Promise.all([
    prisma.firma.findMany({ where: { aktiv: true }, select: { id: true, name: true, kurzname: true } }),
    prisma.person.findMany({ where: { aktiv: true }, select: { id: true, vorname: true, nachname: true, firmaId: true, aliaseJson: true } }),
  ])

  // KI-Korrektur: nutzt Kontext des Originaleintrags
  const heute = format(new Date(), 'yyyy-MM-dd')
  let parsed
  try {
    if (originalParsed) {
      // Korrektur-Modus: nur geänderte Felder überschreiben
      parsed = await korrigiereEintrag(text, originalParsed, heute)
    } else {
      // Fallback: normale Extraktion wenn kein Original vorhanden
      const { extrahiereEintrag } = await import('@/lib/ki/claude')
      parsed = await extrahiereEintrag(text, { firmen, personen }, heute)
    }
  } catch (e) {
    return NextResponse.json({ error: 'KI-Extraktion fehlgeschlagen', details: String(e) }, { status: 500 })
  }

  // Bei Korrektur: keine Rückfragen, firmaId aus Original als Fallback
  if (!parsed.firmaId && originalParsed?.firmaId) {
    parsed.firmaId = originalParsed.firmaId
    parsed.firmaName = originalParsed.firmaName
  }

  if (!parsed.firmaId) {
    return NextResponse.json({
      typ: 'rueckfrage',
      rueckfragen: [{ frage: `Welche Firma?`, optionen: firmen.slice(0, 4).map(f => f.name), feld: 'firmaId' }],
      parsed,
    })
  }

  const user = await prisma.user.findUnique({ where: { email: session.user.email! } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const firma = await prisma.firma.findUnique({ where: { id: parsed.firmaId } })
  if (!firma) return NextResponse.json({ error: 'Firma nicht gefunden' }, { status: 404 })

  const datum = new Date(parsed.datum)
  const jahr = datum.getFullYear()

  // Neuen Eintrag anlegen
  const result = await prisma.$transaction(async (tx) => {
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

    for (const m of parsed.massnahmenKandidaten) {
      const faellig = m.faelligIn ? new Date(Date.now() + m.faelligIn * 24 * 60 * 60 * 1000) : undefined
      const massnahme = await tx.massnahme.create({
        data: { firmaId: parsed.firmaId!, eintragId: eintrag.id, titel: m.titel, prioritaet: m.prioritaet, faellig },
      })
      if (faellig) {
        await tx.wiedervorlage.create({
          data: { firmaId: parsed.firmaId!, massnahmeId: massnahme.id, typ: 'MASSNAHME', titel: m.titel, faellig },
        })
      }
    }

    return eintrag
  })

  await Promise.all([
    fuegePostenHinzu({ firmaId: parsed.firmaId, eintragId: result.id, datum, beschreibung: `${parsed.typ}${parsed.ort ? ' ' + parsed.ort : ''}`, stunden: parsed.stunden, stundensatz: Number(firma.stundensatzAmed) }),
    firma.offSiteAnteilProzent > 0 ? addOffSitePosten({ firmaId: parsed.firmaId, eintragId: result.id, datum, stundenOnSite: parsed.stunden, stundensatz: Number(firma.stundensatzAmed) }) : Promise.resolve(),
    bucheStunden({ firmaId: parsed.firmaId, jahr, stundenAmed: parsed.stunden, stundenAfa: parsed.stundenAfa }),
  ])

  const zeilen = [
    `✓ Korrigiert: ${firma.name} · ${parsed.stunden}h · ${parsed.typ}${parsed.ort ? ' ' + parsed.ort : ''}`,
    `📋 Eintrag aktualisiert`,
    `💳 Rechnung: Posten neu berechnet`,
  ]
  if (firma.offSiteAnteilProzent > 0) zeilen.push(`📍 Off-Site ${(parsed.stunden * 0.25).toFixed(1)}h neu berechnet`)

  return NextResponse.json({ typ: 'bestaetigung', eintragId: result.id, zeilen, parsed })
}
