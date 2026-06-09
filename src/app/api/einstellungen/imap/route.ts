import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'

export async function GET() {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const config = await prisma.imapKonfiguration.findUnique({ where: { userId: user.id } })
  if (!config) return NextResponse.json({ konfiguriert: false })

  // Never return password to frontend
  return NextResponse.json({
    konfiguriert: true,
    imapHost: config.imapHost,
    imapPort: config.imapPort,
    imapSsl: config.imapSsl,
    imapUser: config.imapUser,
    smtpHost: config.smtpHost,
    smtpPort: config.smtpPort,
    smtpSsl: config.smtpSsl,
    smtpUser: config.smtpUser,
    fromName: config.fromName,
    fromEmail: config.fromEmail,
    aktiv: config.aktiv,
  })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const body = await req.json()

  const config = await prisma.imapKonfiguration.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      imapHost: body.imapHost,
      imapPort: Number(body.imapPort) || 993,
      imapSsl: body.imapSsl ?? true,
      imapUser: body.imapUser,
      imapPassword: body.imapPassword,
      smtpHost: body.smtpHost,
      smtpPort: Number(body.smtpPort) || 587,
      smtpSsl: body.smtpSsl ?? false,
      smtpUser: body.smtpUser,
      smtpPassword: body.smtpPassword,
      fromName: body.fromName || null,
      fromEmail: body.fromEmail || null,
    },
    update: {
      imapHost: body.imapHost,
      imapPort: Number(body.imapPort) || 993,
      imapSsl: body.imapSsl ?? true,
      imapUser: body.imapUser,
      ...(body.imapPassword && { imapPassword: body.imapPassword }),
      smtpHost: body.smtpHost,
      smtpPort: Number(body.smtpPort) || 587,
      smtpSsl: body.smtpSsl ?? false,
      smtpUser: body.smtpUser,
      ...(body.smtpPassword && { smtpPassword: body.smtpPassword }),
      fromName: body.fromName || null,
      fromEmail: body.fromEmail || null,
    },
  })

  return NextResponse.json({ ok: true })
}
