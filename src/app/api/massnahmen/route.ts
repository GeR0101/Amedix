import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const firmaId = searchParams.get('firmaId')
  const status = searchParams.get('status') ?? 'OFFEN'

  const massnahmen = await prisma.massnahme.findMany({
    where: {
      aktiv: true,
      ...(firmaId ? { firmaId } : {}),
      ...(status !== 'ALLE' ? { status: status as any } : {}),
    },
    include: {
      firma: { select: { name: true } },
      eintrag: { select: { datum: true, typ: true } },
    },
    orderBy: [{ prioritaet: 'desc' }, { faellig: 'asc' }],
  })

  return NextResponse.json(massnahmen)
}

export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { id, ...data } = body

  if (data.status === 'ERLEDIGT') {
    data.abgeschlossen = new Date()
  }

  const massnahme = await prisma.massnahme.update({ where: { id }, data })
  return NextResponse.json(massnahme)
}
