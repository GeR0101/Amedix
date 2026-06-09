import { prisma } from '@/lib/db/prisma'

export const UST_SATZ = 0.20
export const UST_PFLICHTIG_ANTEIL = 0.90
export const OFFSITE_ANTEIL = 0.25  // 25% der On-Site-Stunden

/**
 * Fügt einen Rechnungsposten hinzu oder erstellt den Entwurf zuerst
 */
export async function fuegePostenHinzu(params: {
  firmaId: string
  eintragId: string
  datum: Date
  beschreibung: string
  stunden: number
  stundensatz: number
  offSite?: boolean
}) {
  // Aktuelles Monat/Jahr
  const monat = params.datum.getMonth() + 1
  const jahr = params.datum.getFullYear()

  // Entwurf finden oder erstellen
  let rechnung = await prisma.rechnung.findUnique({
    where: { firmaId_monat_jahr: { firmaId: params.firmaId, monat, jahr } },
  })

  if (!rechnung) {
    rechnung = await prisma.rechnung.create({
      data: { firmaId: params.firmaId, monat, jahr, status: 'ENTWURF' },
    })
  }

  const betrag = params.stunden * params.stundensatz

  await prisma.rechnungsPosten.create({
    data: {
      rechnungId: rechnung.id,
      eintragId: params.eintragId,
      datum: params.datum,
      beschreibung: params.beschreibung,
      stunden: params.stunden,
      stundensatz: params.stundensatz,
      betrag,
      offSite: params.offSite ?? false,
    },
  })

  // Summen neu berechnen
  await aktualisiereRechnungsSummen(rechnung.id)
  return rechnung.id
}

/**
 * USt-Aufteilung nach 90/10-Regel (exakt nach Pflichtenheft)
 */
export async function aktualisiereRechnungsSummen(rechnungId: string) {
  const posten = await prisma.rechnungsPosten.findMany({
    where: { rechnungId },
  })

  const gesamtNetto = posten.reduce((s, p) => s + Number(p.betrag), 0)
  const ustPflichtig = gesamtNetto * UST_PFLICHTIG_ANTEIL
  const ustFrei = gesamtNetto * (1 - UST_PFLICHTIG_ANTEIL)
  const ust = ustPflichtig * UST_SATZ
  const brutto = gesamtNetto + ust

  await prisma.rechnung.update({
    where: { id: rechnungId },
    data: {
      summeNettoUstPflichtig: ustPflichtig,
      summeNettoUstFrei: ustFrei,
      ustBetrag: ust,
      brutto,
    },
  })
}

/**
 * Off-Site Posten automatisch hinzufügen (25% der direkten Stunden)
 */
export async function addOffSitePosten(params: {
  firmaId: string
  eintragId: string
  datum: Date
  stundenOnSite: number
  stundensatz: number
}) {
  const offSiteStunden = params.stundenOnSite * OFFSITE_ANTEIL
  if (offSiteStunden <= 0) return

  await fuegePostenHinzu({
    ...params,
    beschreibung: 'Vor-/Nachbereitung (off-site)',
    stunden: offSiteStunden,
    offSite: true,
  })
}

/**
 * Nächste freie Rechnungsnummer im Format YYYY-NN
 */
export async function naechsteRechnungsnummer(jahr: number): Promise<string> {
  const letzte = await prisma.rechnung.findFirst({
    where: {
      rechnungsnummer: { startsWith: `${jahr}-` },
      NOT: { rechnungsnummer: null },
    },
    orderBy: { rechnungsnummer: 'desc' },
  })

  let nr = 1
  if (letzte?.rechnungsnummer) {
    const parts = letzte.rechnungsnummer.split('-')
    nr = parseInt(parts[1]) + 1
  }

  return `${jahr}-${String(nr).padStart(2, '0')}`
}
