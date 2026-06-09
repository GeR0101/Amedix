import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const personen = await prisma.person.findMany({
    where: { firmaId: params.id, aktiv: true },
    orderBy: { nachname: 'asc' },
  })
  return NextResponse.json(personen)
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { vorname, nachname, funktion, email, telefon, ersthelfer, ehAblauf } = body

  if (!vorname || !nachname) {
    return NextResponse.json({ error: 'Vor- und Nachname erforderlich' }, { status: 400 })
  }

  const person = await prisma.person.create({
    data: {
      firmaId: params.id,
      vorname,
      nachname,
      funktion: funktion || null,
      email: email || null,
      telefon: telefon || null,
      ersthelfer: ersthelfer ?? false,
      ehAblauf: ehAblauf ? new Date(ehAblauf) : null,
    },
  })

  return NextResponse.json(person, { status: 201 })
}
