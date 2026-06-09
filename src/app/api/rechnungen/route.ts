import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import { naechsteRechnungsnummer, aktualisiereRechnungsSummen } from '@/lib/finanz/finanz'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const firmaId = searchParams.get('firmaId')
  const status = searchParams.get('status')

  const rechnungen = await prisma.rechnung.findMany({
    where: {
      aktiv: true,
      ...(firmaId ? { firmaId } : {}),
      ...(status ? { status: status as any } : {}),
    },
    include: {
      firma: { select: { name: true } },
      posten: { orderBy: { datum: 'asc' } },
    },
    orderBy: [{ jahr: 'desc' }, { monat: 'desc' }],
  })

  return NextResponse.json(rechnungen)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { firmaId, monat, jahr } = body

  const rechnung = await prisma.rechnung.upsert({
    where: { firmaId_monat_jahr: { firmaId, monat, jahr } },
    update: {},
    create: { firmaId, monat, jahr, status: 'ENTWURF' },
  })

  return NextResponse.json(rechnung, { status: 201 })
}

// Rechnung finalisieren (Monat abschließen)
export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { id, aktion } = body

  if (aktion === 'finalisieren') {
    const rechnung = await prisma.rechnung.findUnique({ where: { id } })
    if (!rechnung) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })

    const nr = await naechsteRechnungsnummer(rechnung.jahr)
    await aktualisiereRechnungsSummen(id)

    const updated = await prisma.rechnung.update({
      where: { id },
      data: {
        rechnungsnummer: nr,
        status: 'VERSENDET',
        ausstelldatum: new Date(),
        faelligkeit: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      },
    })

    // Wiedervorlage: Zahlungseingang
    await prisma.wiedervorlage.create({
      data: {
        firmaId: rechnung.firmaId,
        typ: 'ZAHLUNGSEINGANG',
        titel: `Zahlungseingang Rechnung ${nr}`,
        faellig: updated.faelligkeit!,
      },
    })

    return NextResponse.json(updated)
  }

  if (aktion === 'bezahlt') {
    const updated = await prisma.rechnung.update({
      where: { id },
      data: { status: 'BEZAHLT', bezahltAm: new Date() },
    })
    return NextResponse.json(updated)
  }

  return NextResponse.json({ error: 'Unbekannte Aktion' }, { status: 400 })
}
