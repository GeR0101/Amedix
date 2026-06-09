import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import { z } from 'zod'

const FirmaSchema = z.object({
  name: z.string().min(1).max(200),
  kurzname: z.string().max(50).optional(),
  strasse: z.string().optional(),
  plz: z.string().max(10).optional(),
  ort: z.string().optional(),
  branche: z.string().optional(),
  mitarbeiterAnzahl: z.number().int().positive().optional(),
  stundensatzAmed: z.number().positive().default(155),
  stundensatzAfa: z.number().positive().default(100),
  praeventionszeitAmed: z.number().min(0).default(0),
  praeventionszeitAfa: z.number().min(0).default(0),
  offSiteAnteilProzent: z.number().int().min(0).max(100).default(25),
  pauschalmodell: z.boolean().default(false),
  jahresPauschaleNetto: z.number().optional(),
  layout: z.enum(['standard', 'premium']).default('standard'),
})

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status')

  const firmen = await prisma.firma.findMany({
    where: {
      aktiv: true,
      ...(status ? { status: status as any } : {}),
    },
    include: {
      _count: { select: { eintraege: true, massnahmen: true } },
      stundenkonten: {
        where: { jahr: new Date().getFullYear() },
        take: 1,
      },
      eintraege: {
        orderBy: { datum: 'desc' },
        take: 1,
        select: { datum: true, typ: true },
      },
      massnahmen: {
        where: { status: 'OFFEN', aktiv: true },
        orderBy: { faellig: 'asc' },
        take: 1,
        select: { titel: true, faellig: true, prioritaet: true },
      },
    },
    orderBy: { name: 'asc' },
  })

  return NextResponse.json(firmen)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const parsed = FirmaSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validierungsfehler', details: parsed.error.issues }, { status: 400 })
  }

  const firma = await prisma.firma.create({ data: parsed.data })
  return NextResponse.json(firma, { status: 201 })
}
