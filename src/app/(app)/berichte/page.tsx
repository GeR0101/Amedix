import { requireAuth } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { BerichteHub } from '@/components/berichte/berichte-hub'

export default async function BerichtePage() {
  await requireAuth()

  const firmen = await prisma.firma.findMany({
    where: { aktiv: true, status: 'AKTIV' },
    select: {
      id: true, name: true, kurzname: true, branche: true, mitarbeiterAnzahl: true,
      stundenkonten: {
        where: { jahr: new Date().getFullYear() },
        select: { istAmed: true, sollAmed: true },
      },
      eintraege: {
        where: { aktiv: true, freigegeben: true, datum: { gte: new Date(new Date().getFullYear(), 0, 1) } },
        select: { typ: true, stundenAmed: true },
      },
      massnahmen: {
        where: { aktiv: true, status: 'OFFEN' },
        select: { id: true },
      },
    },
    orderBy: { name: 'asc' },
  })

  return <BerichteHub firmen={firmen as any} />
}
