import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { requireAuth } from '@/lib/auth/session'

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  await requireAuth()

  const rechnung = await prisma.rechnung.findUnique({
    where: { id: params.id },
    include: {
      firma: true,
      posten: { orderBy: { datum: 'asc' } },
    },
  })

  if (!rechnung) {
    return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })
  }

  return NextResponse.json(rechnung)
}
