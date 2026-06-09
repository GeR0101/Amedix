import { requireAuth } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { notFound } from 'next/navigation'
import { AktePage } from '@/components/akte/akte-page'

export default async function FirmaAktePage({ params }: { params: { id: string } }) {
  await requireAuth()

  const firma = await prisma.firma.findUnique({
    where: { id: params.id, aktiv: true },
    include: {
      personen: { where: { aktiv: true }, orderBy: { nachname: 'asc' } },
      stundenkonten: { where: { jahr: new Date().getFullYear() } },
    },
  })

  if (!firma) notFound()

  const eintraege = await prisma.eintrag.findMany({
    where: { firmaId: params.id, aktiv: true },
    include: {
      autor: { select: { name: true, kuerzel: true } },
      massnahmen: { select: { id: true, titel: true, status: true, prioritaet: true } },
      _count: { select: { fotos: true } },
    },
    orderBy: { datum: 'desc' },
    take: 50,
  })

  return <AktePage firma={firma as any} eintraege={eintraege as any} />
}
