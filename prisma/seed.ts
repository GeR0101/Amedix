import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  // Ärztin anlegen
  const hash = await bcrypt.hash('amedix2026', 10)
  const tanja = await prisma.user.upsert({
    where: { email: 'tanja@arbeitsmedizin-graz.at' },
    update: {},
    create: {
      email: 'tanja@arbeitsmedizin-graz.at',
      name: 'Dr. Tanja Theuermann',
      kuerzel: 'TT',
      passwordHash: hash,
      rolle: 'ARZT',
    },
  })

  // Demo-Firma
  const pichler = await prisma.firma.upsert({
    where: { id: 'demo-pichler' },
    update: {},
    create: {
      id: 'demo-pichler',
      name: 'Pichler GmbH',
      kurzname: 'Pichler',
      strasse: 'Industriestraße 12',
      plz: '8020',
      ort: 'Graz',
      branche: 'Industrie',
      mitarbeiterAnzahl: 85,
      status: 'AKTIV',
      stundensatzAmed: 155,
      praeventionszeitAmed: 70,
      offSiteAnteilProzent: 25,
    },
  })

  // Stundenkonto für Demo-Firma
  await prisma.stundenkonto.upsert({
    where: { firmaId_jahr: { firmaId: pichler.id, jahr: 2026 } },
    update: {},
    create: {
      firmaId: pichler.id,
      jahr: 2026,
      sollAmed: 70,
      istAmed: 35,
    },
  })

  // Demo-Person
  await prisma.person.upsert({
    where: { id: 'demo-person-1' },
    update: {},
    create: {
      id: 'demo-person-1',
      firmaId: pichler.id,
      vorname: 'Thomas',
      nachname: 'Haidenbauer',
      funktion: 'Ersthelfer',
      aliaseJson: JSON.stringify(['Haidenbauer', 'Thomas']),
      ersthelfer: true,
      ehAblauf: new Date('2026-08-15'),
    },
  })

  // Demo-Eintrag
  const eintrag = await prisma.eintrag.upsert({
    where: { id: 'demo-eintrag-1' },
    update: {},
    create: {
      id: 'demo-eintrag-1',
      firmaId: pichler.id,
      autorId: tanja.id,
      datum: new Date('2026-05-28'),
      stundenAmed: 4,
      typ: 'BEGEHUNG',
      ort: 'Gratkorn',
      beschreibung: 'Betriebsbegehung Hauptgebäude, Lager und Sozialräume. Mängel bei Sicherheitskennzeichnung festgestellt.',
      chatInputRaw: '4h Begehung Gratkorn bei Pichler GmbH',
      quelle: 'CHAT',
      kiKonfidenz: 0.95,
      freigegeben: true,
    },
  })

  // Demo-Maßnahme
  await prisma.massnahme.upsert({
    where: { id: 'demo-massnahme-1' },
    update: {},
    create: {
      id: 'demo-massnahme-1',
      firmaId: pichler.id,
      eintragId: eintrag.id,
      titel: 'EH-Auffrischung Haidenbauer',
      beschreibung: 'Ersthelfer-Ausweis läuft im August ab. Kurs buchen.',
      prioritaet: 'HOCH',
      status: 'OFFEN',
      faellig: new Date('2026-07-15'),
    },
  })

  // Demo-Rechnung (Entwurf)
  const rechnung = await prisma.rechnung.upsert({
    where: { firmaId_monat_jahr: { firmaId: pichler.id, monat: 5, jahr: 2026 } },
    update: {},
    create: {
      firmaId: pichler.id,
      monat: 5,
      jahr: 2026,
      status: 'ENTWURF',
      summeNettoUstPflichtig: 558,
      summeNettoUstFrei: 62,
      ustBetrag: 111.6,
      brutto: 731.6,
    },
  })

  await prisma.rechnungsPosten.upsert({
    where: { id: 'demo-posten-1' },
    update: {},
    create: {
      id: 'demo-posten-1',
      rechnungId: rechnung.id,
      eintragId: eintrag.id,
      datum: new Date('2026-05-28'),
      beschreibung: 'Begehung Gratkorn',
      stunden: 4,
      stundensatz: 155,
      betrag: 620,
    },
  })

  // Wiedervorlage für Maßnahme
  await prisma.wiedervorlage.upsert({
    where: { id: 'demo-wv-1' },
    update: {},
    create: {
      id: 'demo-wv-1',
      firmaId: pichler.id,
      massnahmeId: 'demo-massnahme-1',
      typ: 'MASSNAHME',
      titel: 'EH-Auffrischung Haidenbauer',
      faellig: new Date('2026-07-15'),
    },
  })

  // ─── 2. Demo-Firma: Pongratz Bau ─────────────────────────────────────────────
  const pongratz = await prisma.firma.upsert({
    where: { id: 'demo-pongratz' },
    update: {},
    create: {
      id: 'demo-pongratz',
      name: 'Pongratz Bau GmbH',
      kurzname: 'Pongratz',
      strasse: 'Bauhofstraße 44',
      plz: '8054',
      ort: 'Seiersberg',
      branche: 'Bau',
      mitarbeiterAnzahl: 120,
      status: 'AKTIV',
      stundensatzAmed: 155,
      praeventionszeitAmed: 89,
      offSiteAnteilProzent: 25,
    },
  })

  await prisma.stundenkonto.upsert({
    where: { firmaId_jahr: { firmaId: pongratz.id, jahr: 2026 } },
    update: {},
    create: {
      firmaId: pongratz.id,
      jahr: 2026,
      sollAmed: 89,
      istAmed: 52,
    },
  })

  const eintrag2 = await prisma.eintrag.upsert({
    where: { id: 'demo-eintrag-2' },
    update: {},
    create: {
      id: 'demo-eintrag-2',
      firmaId: pongratz.id,
      autorId: tanja.id,
      datum: new Date('2026-05-24'),
      stundenAmed: 2,
      typ: 'UNTERSUCHUNG',
      ort: 'Seiersberg',
      beschreibung: 'Eignungsuntersuchungen Bauarbeiter, 8 Personen.',
      quelle: 'CHAT',
      kiKonfidenz: 0.92,
      freigegeben: true,
    },
  })

  await prisma.massnahme.upsert({
    where: { id: 'demo-massnahme-2' },
    update: {},
    create: {
      id: 'demo-massnahme-2',
      firmaId: pongratz.id,
      eintragId: eintrag2.id,
      titel: 'ASA-Sitzung Q3 planen',
      beschreibung: 'Nächste ASA-Sitzung für September koordinieren.',
      prioritaet: 'MITTEL',
      status: 'OFFEN',
      faellig: new Date('2026-06-15'),
    },
  })

  await prisma.wiedervorlage.upsert({
    where: { id: 'demo-wv-2' },
    update: {},
    create: {
      id: 'demo-wv-2',
      firmaId: pongratz.id,
      massnahmeId: 'demo-massnahme-2',
      typ: 'MASSNAHME',
      titel: 'ASA-Sitzung Q3 planen',
      faellig: new Date('2026-06-15'),
    },
  })

  // Versendete Rechnung April (für Cockpit offene Posten)
  const rechnungApril = await prisma.rechnung.upsert({
    where: { firmaId_monat_jahr: { firmaId: pongratz.id, monat: 4, jahr: 2026 } },
    update: {},
    create: {
      firmaId: pongratz.id,
      monat: 4,
      jahr: 2026,
      status: 'VERSENDET',
      rechnungsnummer: '2026-03',
      summeNettoUstPflichtig: 558,
      summeNettoUstFrei: 62,
      ustBetrag: 111.6,
      brutto: 731.6,
      ausstelldatum: new Date('2026-04-30'),
      faelligkeit: new Date('2026-05-14'),
    },
  })

  // ─── 3. Demo-Firma: Sanitär Kögl KG ─────────────────────────────────────────
  const koegl = await prisma.firma.upsert({
    where: { id: 'demo-koegl' },
    update: {},
    create: {
      id: 'demo-koegl',
      name: 'Sanitär Kögl KG',
      kurzname: 'Kögl',
      ort: 'Graz',
      branche: 'Haustechnik',
      mitarbeiterAnzahl: 22,
      status: 'AKTIV',
      stundensatzAmed: 155,
      praeventionszeitAmed: 21,
      offSiteAnteilProzent: 25,
    },
  })

  await prisma.stundenkonto.upsert({
    where: { firmaId_jahr: { firmaId: koegl.id, jahr: 2026 } },
    update: {},
    create: {
      firmaId: koegl.id,
      jahr: 2026,
      sollAmed: 21,
      istAmed: 8,
    },
  })

  console.log('✓ Seed abgeschlossen')
  console.log('  Login: tanja@arbeitsmedizin-graz.at / amedix2026')
  console.log('  Demo-Firmen: Pichler GmbH · Pongratz Bau GmbH · Sanitär Kögl KG')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
