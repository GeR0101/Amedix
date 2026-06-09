import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const jahr = parseInt(searchParams.get('jahr') ?? String(new Date().getFullYear()))

  const unfaelle = await prisma.arbeitsunfall.findMany({
    where: {
      datum: {
        gte: new Date(`${jahr}-01-01`),
        lte: new Date(`${jahr}-12-31`),
      },
    },
    include: {
      firma: { select: { id: true, name: true } },
    },
    orderBy: { datum: 'desc' },
  })

  return NextResponse.json({ unfaelle, jahr })
}

export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id, status, notiz } = await req.json()
  if (!id) return NextResponse.json({ error: 'Fehlende id' }, { status: 400 })

  const updated = await prisma.arbeitsunfall.update({
    where: { id },
    data: {
      ...(status ? { status } : {}),
      ...(notiz !== undefined ? { notiz } : {}),
    },
  })
  return NextResponse.json({ ok: true, unfall: updated })
}
