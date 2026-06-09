import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { datum, typ, ort, beschreibung, stundenAmed, stundenAfa } = body

  const eintrag = await prisma.eintrag.findUnique({
    where: { id: params.id, aktiv: true },
  })
  if (!eintrag) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })

  const alteStundenAmed = Number(eintrag.stundenAmed)
  const neueStundenAmed = stundenAmed !== undefined ? Number(stundenAmed) : alteStundenAmed
  const diffAmed = neueStundenAmed - alteStundenAmed

  const alteStundenAfa = Number(eintrag.stundenAfa)
  const neueStundenAfa = stundenAfa !== undefined ? Number(stundenAfa) : alteStundenAfa
  const diffAfa = neueStundenAfa - alteStundenAfa

  const updateData: any = {}
  if (datum !== undefined) updateData.datum = new Date(datum)
  if (typ !== undefined) updateData.typ = typ
  if (ort !== undefined) updateData.ort = ort
  if (beschreibung !== undefined) updateData.beschreibung = beschreibung
  if (stundenAmed !== undefined) updateData.stundenAmed = neueStundenAmed
  if (stundenAfa !== undefined) updateData.stundenAfa = neueStundenAfa

  const updated = await prisma.$transaction(async (tx) => {
    const e = await tx.eintrag.update({
      where: { id: params.id },
      data: updateData,
    })

    // Stundenkonto anpassen wenn Stunden geändert
    if (diffAmed !== 0 || diffAfa !== 0) {
      const eintragJahr = new Date(e.datum).getFullYear()
      await tx.stundenkonto.upsert({
        where: { firmaId_jahr: { firmaId: e.firmaId, jahr: eintragJahr } },
        update: {
          istAmed: { increment: diffAmed },
          istAfa: { increment: diffAfa },
        },
        create: {
          firmaId: e.firmaId,
          jahr: eintragJahr,
          istAmed: neueStundenAmed,
          istAfa: neueStundenAfa,
        },
      })
    }

    return e
  })

  return NextResponse.json(updated)
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const eintrag = await prisma.eintrag.findUnique({
    where: { id: params.id, aktiv: true },
  })
  if (!eintrag) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })

  const stundenAmed = Number(eintrag.stundenAmed)
  const stundenAfa = Number(eintrag.stundenAfa)
  const eintragJahr = new Date(eintrag.datum).getFullYear()

  await prisma.$transaction(async (tx) => {
    // Rechnungsposten löschen und Rechnungen neu berechnen
    const posten = await tx.rechnungsPosten.findMany({
      where: { eintragId: params.id },
      select: { id: true, rechnungId: true, betrag: true },
    })

    if (posten.length > 0) {
      await tx.rechnungsPosten.deleteMany({ where: { eintragId: params.id } })

      const betroffeneRechnungen = [...new Set(posten.map(p => p.rechnungId))]
      for (const rechnungId of betroffeneRechnungen) {
        const verbliebenePosten = await tx.rechnungsPosten.findMany({
          where: { rechnungId },
          select: { betrag: true, stunden: true },
        })
        const netto = verbliebenePosten.reduce((s, p) => s + p.betrag, 0)
        const ustBetrag = Math.round(netto * 0.2 * 100) / 100
        await tx.rechnung.update({
          where: { id: rechnungId },
          data: {
            summeNettoUstPflichtig: Math.round(netto * 100) / 100,
            ustBetrag,
            brutto: Math.round((netto + ustBetrag) * 100) / 100,
          },
        })
      }
    }

    // Stundenkonto dekrementieren
    await tx.stundenkonto.updateMany({
      where: { firmaId: eintrag.firmaId, jahr: eintragJahr },
      data: {
        istAmed: { decrement: stundenAmed },
        istAfa: { decrement: stundenAfa },
      },
    })

    // Soft-Delete des Eintrags
    await tx.eintrag.update({
      where: { id: params.id },
      data: { aktiv: false },
    })
  })

  return NextResponse.json({ ok: true })
}
