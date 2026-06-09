import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow, isAfter, isBefore, addDays } from 'date-fns'
import { de } from 'date-fns/locale'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDatum(datum: Date | string): string {
  return format(new Date(datum), 'dd.MM.yyyy', { locale: de })
}

export function formatDatumKurz(datum: Date | string): string {
  return format(new Date(datum), 'dd.MM.', { locale: de })
}

export function formatGeld(betrag: number | string): string {
  return new Intl.NumberFormat('de-AT', {
    style: 'currency',
    currency: 'EUR',
  }).format(Number(betrag))
}

export function formatStunden(stunden: number | string): string {
  const h = Number(stunden)
  return `${h.toFixed(1)}h`
}

export function stundenProzent(ist: number, soll: number): number {
  if (soll === 0) return 0
  return Math.round((ist / soll) * 100)
}

export function statusFarbe(prozent: number): 'gruen' | 'amber' | 'rot' {
  if (prozent >= 105) return 'rot'  // Überschreitung
  if (prozent >= 70) return 'gruen' // Im Plan
  // Nach 1. Oktober und < 70% = Warnung
  const monat = new Date().getMonth() + 1
  if (monat >= 10 && prozent < 70) return 'amber'
  return 'gruen'
}

export function istUeberfaellig(datum: Date | string): boolean {
  return isBefore(new Date(datum), new Date())
}

export function istBaldFaellig(datum: Date | string, tage = 14): boolean {
  const grenze = addDays(new Date(), tage)
  return isBefore(new Date(datum), grenze) && isAfter(new Date(datum), new Date())
}

export function relativZeit(datum: Date | string): string {
  return formatDistanceToNow(new Date(datum), { addSuffix: true, locale: de })
}

export function firmaStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    ANBAHNUNG: 'Anbahnung',
    ONBOARDING: 'Onboarding',
    VERTRAG_VERSANDT: 'Vertrag versandt',
    AKTIV: 'Aktiv',
    PAUSIERT: 'Pausiert',
    BEENDET: 'Beendet',
  }
  return labels[status] ?? status
}

export function eintragTypLabel(typ: string): string {
  const labels: Record<string, string> = {
    BEGEHUNG: 'Begehung',
    UNTERSUCHUNG: 'Untersuchung',
    UNTERWEISUNG: 'Unterweisung',
    IMPFUNG: 'Impfung',
    ASA_SITZUNG: 'ASA-Sitzung',
    EVAL_PSYCHISCH: 'Psych. Evaluierung',
    VORBEREITUNG: 'Vor-/Nachbereitung',
    ARBEITSINSPEKTORAT: 'Arbeitsinspektorat',
    SONSTIGES: 'Sonstiges',
  }
  return labels[typ] ?? typ
}
