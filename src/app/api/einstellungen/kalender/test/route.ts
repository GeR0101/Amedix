import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { testCalDavConnection } from '@/lib/kalender/caldav'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.email) return NextResponse.json({ error: 'Nicht angemeldet' }, { status: 401 })

  const body = await req.json()
  const result = await testCalDavConnection({
    caldavUrl: body.caldavUrl,
    caldavUser: body.caldavUser,
    caldavPassword: body.caldavPassword,
  })
  return NextResponse.json(result)
}
