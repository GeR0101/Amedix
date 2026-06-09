import { prisma } from '@/lib/db/prisma'

export const WARNUNG_UEBERSCHREITUNG_PROZENT = 105
export const WARNUNG_ZU_WENIG_AB_OKTOBER_PROZENT = 70

/**
 * Stunden auf das Konto buchen
 */
export async function bucheStunden(params: {
  firmaId: string
  jahr: number
  stundenAmed: number
  stundenAfa: number
}) {
  await prisma.stundenkonto.upsert({
    where: { firmaId_jahr: { firmaId: params.firmaId, jahr: params.jahr } },
    update: {
      istAmed: { increment: params.stundenAmed },
      istAfa: { increment: params.stundenAfa },
    },
    create: {
      firmaId: params.firmaId,
      jahr: params.jahr,
      sollAmed: 0,
      sollAfa: 0,
      istAmed: params.stundenAmed,
      istAfa: params.stundenAfa,
    },
  })
}

/**
 * Stunden-Status für Cockpit
 */
export async function getStundenStatus(firmaId: string, jahr: number) {
  const konto = await prisma.stundenkonto.findUnique({
    where: { firmaId_jahr: { firmaId, jahr } },
  })
  if (!konto) return null

  const prozentAmed = konto.sollAmed > 0
    ? Math.round((konto.istAmed / konto.sollAmed) * 100)
    : 0

  const monat = new Date().getMonth() + 1
  let warnung: 'ok' | 'zu_wenig' | 'ueberschreitung' = 'ok'
  if (prozentAmed >= WARNUNG_UEBERSCHREITUNG_PROZENT) warnung = 'ueberschreitung'
  else if (monat >= 10 && prozentAmed < WARNUNG_ZU_WENIG_AB_OKTOBER_PROZENT) warnung = 'zu_wenig'

  return { konto, prozentAmed, warnung }
}

/**
 * Jahres-Soll aus Firma laden und Konto anlegen/aktualisieren
 */
export async function initJahreskonto(firmaId: string, jahr: number) {
  const firma = await prisma.firma.findUnique({ where: { id: firmaId } })
  if (!firma) return

  await prisma.stundenkonto.upsert({
    where: { firmaId_jahr: { firmaId, jahr } },
    update: {
      sollAmed: firma.praeventionszeitAmed,
      sollAfa: firma.praeventionszeitAfa,
    },
    create: {
      firmaId,
      jahr,
      sollAmed: firma.praeventionszeitAmed,
      sollAfa: firma.praeventionszeitAfa,
      istAmed: 0,
      istAfa: 0,
    },
  })
}
