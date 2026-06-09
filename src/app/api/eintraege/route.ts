import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const firmaId = searchParams.get('firmaId')
  const typ = searchParams.get('typ')
  const von = searchParams.get('von')
  const bis = searchParams.get('bis')

  const eintraege = await prisma.eintrag.findMany({
    where: {
      aktiv: true,
      ...(firmaId ? { firmaId } : {}),
      ...(typ ? { typ: typ as any } : {}),
      ...(von || bis ? {
        datum: {
          ...(von ? { gte: new Date(von) } : {}),
          ...(bis ? { lte: new Date(bis) } : {}),
        },
      } : {}),
    },
    include: {
      firma: { select: { name: true } },
      autor: { select: { name: true, kuerzel: true } },
      massnahmen: { select: { id: true, titel: true, status: true } },
      _count: { select: { fotos: true } },
    },
    orderBy: { datum: 'desc' },
    take: 100,
  })

  return NextResponse.json(eintraege)
}
