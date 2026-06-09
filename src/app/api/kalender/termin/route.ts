import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import { erstelleKalenderEvent } from '@/lib/kalender/caldav'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const calCfg = await prisma.kalenderKonfiguration.findUnique({ where: { userId: user.id } })
  if (!calCfg?.caldavUrl || !calCfg.caldavUser || !calCfg.caldavPassword) {
    return NextResponse.json({ error: 'Kalender nicht konfiguriert' }, { status: 400 })
  }

  const { titel, start, end, beschreibung, ort } = await req.json()

  try {
    await erstelleKalenderEvent(
      {
        caldavUrl: calCfg.caldavUrl,
        caldavUser: calCfg.caldavUser,
        caldavPassword: calCfg.caldavPassword,
      },
      {
        titel,
        start: new Date(start),
        end: new Date(end),
        beschreibung,
        ort,
      }
    )
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
