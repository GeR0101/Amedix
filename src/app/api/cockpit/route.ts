import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth/auth'
import { prisma } from '@/lib/db/prisma'
import { startOfMonth, endOfMonth, startOfYear } from 'date-fns'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const heute = new Date()
  const monatStart = startOfMonth(heute)
  const monatEnde = endOfMonth(heute)
  const jahrStart = startOfYear(heute)
  const jahrNr = heute.getFullYear()
  const monatNr = heute.getMonth() + 1

  const [
    monatsumsatz,
    offenePosten,
    stundenDiesesMonat,
    firmen,
    naechsteFaelligkeiten,
    jahresUmsatzRaw,
    stundenkontenJahr,
    unfaelleJahr,
  ] = await Promise.all([
    // Monatsumsatz (versendete + bezahlte Rechnungen dieses Monats)
    prisma.rechnung.aggregate({
      where: {
        monat: monatNr,
        jahr: jahrNr,
        status: { in: ['VERSENDET', 'BEZAHLT'] },
        aktiv: true,
      },
      _sum: { brutto: true },
    }),

    // Offene Posten
    prisma.rechnung.findMany({
      where: { status: 'VERSENDET', aktiv: true },
      select: { id: true, rechnungsnummer: true, brutto: true, faelligkeit: true, firma: { select: { name: true } } },
    }),

    // Geleistete Stunden diesen Monat
    prisma.eintrag.aggregate({
      where: {
        datum: { gte: monatStart, lte: monatEnde },
        aktiv: true,
        freigegeben: true,
      },
      _sum: { stundenAmed: true },
    }),

    // Firmen mit Kontext + Präventionszeiten für Prognose
    prisma.firma.findMany({
      where: { aktiv: true, status: 'AKTIV' },
      include: {
        stundenkonten: { where: { jahr: jahrNr } },
        eintraege: {
          orderBy: { datum: 'desc' },
          take: 1,
          select: { datum: true, typ: true },
        },
        rechnungen: {
          where: { monat: monatNr, jahr: jahrNr },
          take: 1,
          select: { status: true, brutto: true },
        },
      },
      orderBy: { name: 'asc' },
    }),

    // Nächste Wiedervorlagen
    prisma.wiedervorlage.findMany({
      where: { erledigt: false, faellig: { lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) } },
      include: { firma: { select: { name: true } } },
      orderBy: { faellig: 'asc' },
      take: 10,
    }),

    // Jahresumsatz gesamt (alle verrechneten Rechnungen)
    prisma.rechnung.aggregate({
      where: {
        jahr: jahrNr,
        status: { in: ['VERSENDET', 'BEZAHLT'] },
        aktiv: true,
      },
      _sum: { brutto: true },
    }),

    // Stundenkonten für Jahresprognose (Soll/Ist über alle Firmen)
    prisma.stundenkonto.findMany({
      where: { jahr: jahrNr },
      select: { firmaId: true, sollAmed: true, sollAfa: true, istAmed: true, istAfa: true },
    }),

    // Unfälle dieses Jahr (graceful — model may not be in cached Prisma client after db push)
    Promise.resolve().then(() =>
      (prisma as any).arbeitsunfall?.count({
        where: { datum: { gte: jahrStart }, status: { not: 'ABGESCHLOSSEN' } },
      }) ?? 0
    ).catch(() => 0),
  ])

  // ─── Jahresprognose: Monatsdurchschnitt × 12 ───────────────────────────────
  const jahresPrognose = Number(monatsumsatz._sum.brutto ?? 0) > 0
    ? (Number(monatsumsatz._sum.brutto) / monatNr) * 12
    : null

  // ─── Vertragliches Jahresvolumen (Präventionsstunden × Stundensätze) ────────
  // Use Stundenkonto.sollAmed/sollAfa if populated, else fallback to Firma.praeventionszeitAmed
  const jahresstundenSoll = firmen.reduce((sum, f) => {
    const konto = stundenkontenJahr.find(k => k.firmaId === f.id)
    const amed = konto && Number(konto.sollAmed) > 0 ? Number(konto.sollAmed) : Number(f.praeventionszeitAmed)
    const afa  = konto && Number(konto.sollAfa)  > 0 ? Number(konto.sollAfa)  : Number(f.praeventionszeitAfa)
    return sum + amed + afa
  }, 0)

  const jahresvolumenSoll = firmen.reduce((sum, f) => {
    const konto = stundenkontenJahr.find(k => k.firmaId === f.id)
    const amed = konto && Number(konto.sollAmed) > 0 ? Number(konto.sollAmed) : Number(f.praeventionszeitAmed)
    const afa  = konto && Number(konto.sollAfa)  > 0 ? Number(konto.sollAfa)  : Number(f.praeventionszeitAfa)
    return sum + (amed * Number(f.stundensatzAmed)) + (afa * Number(f.stundensatzAfa))
  }, 0)

  const jahresstundenIst = stundenkontenJahr.reduce((sum, k) => sum + Number(k.istAmed) + Number(k.istAfa), 0)
  const jahresUmsatzIst = Number(jahresUmsatzRaw._sum.brutto ?? 0)

  // Per-Firma Prognose für Prognose-Karte
  const firmenPrognose = firmen.map(f => {
    const konto = stundenkontenJahr.find(k => k.firmaId === f.id)
    const sollAmed = konto && Number(konto.sollAmed) > 0 ? Number(konto.sollAmed) : Number(f.praeventionszeitAmed)
    const sollAfa  = konto && Number(konto.sollAfa)  > 0 ? Number(konto.sollAfa)  : Number(f.praeventionszeitAfa)
    const istAmed  = konto ? Number(konto.istAmed) : 0
    const istAfa   = konto ? Number(konto.istAfa)  : 0
    const volumen  = (sollAmed * Number(f.stundensatzAmed)) + (sollAfa * Number(f.stundensatzAfa))
    return {
      id: f.id,
      name: f.name,
      sollAmed,
      sollAfa,
      istAmed,
      istAfa,
      volumen,
    }
  }).filter(f => f.sollAmed + f.sollAfa > 0 || f.volumen > 0)

  return NextResponse.json({
    kpis: {
      monatsumsatz: Number(monatsumsatz._sum.brutto ?? 0),
      offenePostenAnzahl: offenePosten.length,
      offenePostenSumme: offenePosten.reduce((s, r) => s + Number(r.brutto), 0),
      stundenDiesesMonat: Number(stundenDiesesMonat._sum.stundenAmed ?? 0),
      jahresPrognose,
    },
    prognose: {
      jahresstundenSoll,
      jahresstundenIst,
      jahresvolumenSoll,
      jahresUmsatzIst,
      fortschrittProzent: jahresstundenSoll > 0 ? Math.round((jahresstundenIst / jahresstundenSoll) * 100) : 0,
      firmen: firmenPrognose,
    },
    unfaelleOffen: unfaelleJahr,
    offenePosten,
    firmen,
    naechsteFaelligkeiten,
  })
}
