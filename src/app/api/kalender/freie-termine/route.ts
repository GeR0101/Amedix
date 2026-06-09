import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import { fetchBusyTimes, berechneFreieTermine } from '@/lib/kalender/caldav'

export async function GET() {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const user = await prisma.user.findUnique({ where: { email: session.user.email } })
  if (!user) return NextResponse.json({ error: 'User nicht gefunden' }, { status: 404 })

  const calCfg = await prisma.kalenderKonfiguration.findUnique({ where: { userId: user.id } })
  if (!calCfg || !calCfg.aktiv || !calCfg.caldavUrl || !calCfg.caldavUser || !calCfg.caldavPassword) {
    // No calendar configured — return generic free slots (next 5 mornings)
    const slots = berechneFreieTermine([], 21, 90, 8, 17, 5)
    return NextResponse.json({ konfiguriert: false, slots })
  }

  try {
    const now = new Date()
    const inVierWochen = new Date()
    inVierWochen.setDate(now.getDate() + 28)

    const busyTimes = await fetchBusyTimes(
      {
        caldavUrl: calCfg.caldavUrl,
        caldavUser: calCfg.caldavUser,
        caldavPassword: calCfg.caldavPassword,
      },
      now,
      inVierWochen
    )

    const slots = berechneFreieTermine(busyTimes, 28, 90, 8, 17, 5)
    return NextResponse.json({ konfiguriert: true, slots })
  } catch (e) {
    // Fallback to generic slots on error
    const slots = berechneFreieTermine([], 21, 90, 8, 17, 5)
    return NextResponse.json({
      konfiguriert: true,
      fehler: String(e),
      slots,
    })
  }
}
