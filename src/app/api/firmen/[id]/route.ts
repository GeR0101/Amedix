import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const firma = await prisma.firma.findUnique({
    where: { id: params.id },
    include: {
      personen: { where: { aktiv: true }, orderBy: { nachname: 'asc' } },
      vertraege: { orderBy: { createdAt: 'desc' } },
      stundenkonten: { where: { jahr: new Date().getFullYear() } },
    },
  })

  if (!firma) return NextResponse.json({ error: 'Nicht gefunden' }, { status: 404 })
  return NextResponse.json(firma)
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const firma = await prisma.firma.update({ where: { id: params.id }, data: body })
  return NextResponse.json(firma)
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Soft delete
  await prisma.firma.update({ where: { id: params.id }, data: { aktiv: false } })
  return NextResponse.json({ ok: true })
}
