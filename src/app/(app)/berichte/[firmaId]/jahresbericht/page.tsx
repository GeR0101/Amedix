import { requireAuth } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { notFound } from 'next/navigation'
import { JahresberichtView } from '@/components/berichte/jahresbericht-view'

export default async function JahresberichtPage({ params }: { params: { firmaId: string } }) {
  await requireAuth()
  const jahr = new Date().getFullYear()

  const firma = await prisma.firma.findUnique({
    where: { id: params.firmaId, aktiv: true },
    include: {
      personen: { where: { aktiv: true } },
      stundenkonten: { where: { jahr } },
    },
  })
  if (!firma) notFound()

  const eintraege = await prisma.eintrag.findMany({
    where: { firmaId: params.firmaId, aktiv: true, freigegeben: true },
    include: {
      autor: { select: { name: true, kuerzel: true } },
      massnahmen: { select: { id: true, titel: true, status: true, prioritaet: true, faellig: true, abgeschlossen: true } },
    },
    orderBy: { datum: 'asc' },
  })

  const massnahmen = await prisma.massnahme.findMany({
    where: { firmaId: params.firmaId, aktiv: true },
    orderBy: [{ status: 'asc' }, { faellig: 'asc' }],
  })

  const unfaelle = await prisma.arbeitsunfall.findMany({
    where: {
      firmaId: params.firmaId,
      datum: { gte: new Date(`${jahr}-01-01`), lte: new Date(`${jahr}-12-31`) },
    },
    orderBy: { datum: 'desc' },
  })

  return (
    <JahresberichtView
      firma={firma as any}
      eintraege={eintraege as any}
      massnahmen={massnahmen as any}
      unfaelle={unfaelle as any}
      jahr={jahr}
    />
  )
}
