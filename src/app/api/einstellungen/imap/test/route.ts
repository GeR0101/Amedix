import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { testImapConnection } from '@/lib/mail/imap'
import { testSmtpConnection } from '@/lib/mail/smtp'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const body = await req.json()
  const { typ } = body // 'imap' | 'smtp'

  if (typ === 'imap') {
    const result = await testImapConnection({
      imapHost: body.imapHost,
      imapPort: Number(body.imapPort),
      imapSsl: body.imapSsl ?? true,
      imapUser: body.imapUser,
      imapPassword: body.imapPassword,
    })
    return NextResponse.json(result)
  }

  if (typ === 'smtp') {
    const result = await testSmtpConnection({
      smtpHost: body.smtpHost,
      smtpPort: Number(body.smtpPort),
      smtpSsl: body.smtpSsl ?? false,
      smtpUser: body.smtpUser,
      smtpPassword: body.smtpPassword,
    })
    return NextResponse.json(result)
  }

  return NextResponse.json({ error: 'Ungültiger Typ' }, { status: 400 })
}
