import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'

export async function GET() {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const config = await prisma.kalenderKonfiguration.findUnique({ where: { userId: user.id } })
  if (!config) return NextResponse.json({ konfiguriert: false })

  return NextResponse.json({
    konfiguriert: true,
    typ: config.typ,
    caldavUrl: config.caldavUrl,
    caldavUser: config.caldavUser,
    // Never return password
    aktiv: config.aktiv,
  })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const body = await req.json()

  await prisma.kalenderKonfiguration.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      typ: 'CALDAV',
      caldavUrl: body.caldavUrl,
      caldavUser: body.caldavUser,
      caldavPassword: body.caldavPassword,
    },
    update: {
      caldavUrl: body.caldavUrl,
      caldavUser: body.caldavUser,
      ...(body.caldavPassword && { caldavPassword: body.caldavPassword }),
    },
  })

  return NextResponse.json({ ok: true })
}
