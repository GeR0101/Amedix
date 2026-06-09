import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import { sendeMail } from '@/lib/mail/smtp'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const smtpCfg = await prisma.imapKonfiguration.findUnique({ where: { userId: user.id } })
  if (!smtpCfg) return NextResponse.json({ error: 'SMTP nicht konfiguriert' }, { status: 400 })

  const { to, subject, text } = await req.json()
  if (!to || !subject || !text) {
    return NextResponse.json({ error: 'Fehlende Felder: to, subject, text' }, { status: 400 })
  }

  try {
    await sendeMail(
      {
        smtpHost: smtpCfg.smtpHost,
        smtpPort: smtpCfg.smtpPort,
        smtpSsl: smtpCfg.smtpSsl,
        smtpUser: smtpCfg.smtpUser,
        smtpPassword: smtpCfg.smtpPassword,
        fromName: smtpCfg.fromName,
        fromEmail: smtpCfg.fromEmail,
      },
      { to, subject, text }
    )
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: `Senden fehlgeschlagen: ${String(e)}` }, { status: 500 })
  }
}
