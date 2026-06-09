import { requireAuth } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { notFound } from 'next/navigation'
import { MonatsberichtView } from '@/components/berichte/monatsbericht-view'

export default async function MonatsberichtPage({
  params,
  searchParams,
}: {
  params: { firmaId: string }
  searchParams: { monat?: string; jahr?: string }
}) {
  await requireAuth()

  const now = new Date()
  const monat = searchParams.monat ? parseInt(searchParams.monat) : now.getMonth() + 1
  const jahr = searchParams.jahr ? parseInt(searchParams.jahr) : now.getFullYear()

  const vonDatum = new Date(jahr, monat - 1, 1)
  const bisDatum = new Date(jahr, monat, 0, 23, 59, 59)

  const firma = await prisma.firma.findUnique({
    where: { id: params.firmaId, aktiv: true },
    include: {
      personen: { where: { aktiv: true }, orderBy: { nachname: 'asc' } },
      stundenkonten: { where: { jahr } },
    },
  })
  if (!firma) notFound()

  const eintraege = await prisma.eintrag.findMany({
    where: {
      firmaId: params.firmaId,
      aktiv: true,
      datum: { gte: vonDatum, lte: bisDatum },
    },
    include: {
      autor: { select: { name: true, kuerzel: true } },
    },
    orderBy: { datum: 'asc' },
  })

  return (
    <MonatsberichtView
      firma={firma as any}
      eintraege={eintraege as any}
      monat={monat}
      jahr={jahr}
    />
  )
}
