'use client'

import { useEffect, useState } from 'react'

const CSS = `
  @media print {
    @page { margin: 2cm; size: A4; }
    .no-print { display: none !important; }
    body { font-family: Arial, sans-serif; font-size: 11pt; color: #000; background: white !important; }
  }
  @media screen {
    body { background: #e5e7eb; }
    .page { background: white; max-width: 210mm; margin: 40px auto; padding: 40px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
  }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; color: #333; margin: 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 6px 8px; text-align: left; }
  th { font-weight: bold; font-size: 9pt; text-transform: uppercase; letter-spacing: 0.05em; color: #666; border-bottom: 1px solid #ccc; }
  td { border-bottom: 1px solid #eee; font-size: 10pt; }
  .right { text-align: right; }
  .mono { font-family: Courier New, monospace; font-size: 9pt; }
  .header-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 32px; padding-bottom: 16px; border-bottom: 2px solid #2D9A6B; }
  .absender { font-size: 9pt; color: #666; }
  .logo { font-size: 18pt; font-weight: bold; color: #2D9A6B; }
  .rechnung-meta { text-align: right; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 9pt; font-weight: bold; }
  .badge-entwurf { background: #f1f0e8; color: #888; }
  .badge-versendet { background: #fff3cd; color: #856404; }
  .badge-bezahlt { background: #d4edda; color: #155724; }
  .summen { margin-left: auto; width: 50%; }
  .summen-row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 10pt; border-bottom: 1px solid #eee; }
  .summen-row.total { border-top: 2px solid #333; border-bottom: none; font-weight: bold; font-size: 13pt; padding-top: 8px; margin-top: 4px; }
  .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #ccc; font-size: 9pt; color: #666; display: flex; justify-content: space-between; }
  .empfaenger { margin-bottom: 24px; }
  .empfaenger h3 { font-size: 10pt; color: #666; font-weight: normal; margin: 0 0 4px; }
  .empfaenger .firma-name { font-size: 14pt; font-weight: bold; color: #222; margin: 0 0 4px; }
  .section { margin-bottom: 24px; }
  .spin { animation: spin 0.8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
`

const MONATE = ['Jänner','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember']

function fmt(d: string) {
  const date = new Date(d)
  return `${String(date.getDate()).padStart(2,'0')}.${String(date.getMonth()+1).padStart(2,'0')}.${date.getFullYear()}`
}

function geld(n: number) {
  return new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' }).format(n)
}

export default function RechnungDruckenPage({ params }: { params: { id: string } }) {
  const [rechnung, setRechnung] = useState<any>(null)
  const [fehler, setFehler] = useState(false)

  useEffect(() => {
    fetch(`/api/rechnungen/${params.id}`)
      .then(r => {
        if (!r.ok) throw new Error('not found')
        return r.json()
      })
      .then(data => setRechnung(data))
      .catch(() => setFehler(true))
  }, [params.id])

  useEffect(() => {
    if (!rechnung) return
    const t = setTimeout(() => window.print(), 700)
    return () => clearTimeout(t)
  }, [rechnung])

  if (fehler) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: 'Arial, sans-serif', color: '#666' }}>
        Rechnung nicht gefunden.
      </div>
    )
  }

  if (!rechnung) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: 'Arial, sans-serif', color: '#888', gap: 12 }}>
        <div className="spin" style={{ width: 20, height: 20, border: '3px solid #ddd', borderTopColor: '#2D9A6B', borderRadius: '50%' }} />
        Lade Rechnung…
      </div>
    )
  }

  const titel = rechnung.rechnungsnummer ?? `Entwurf ${MONATE[rechnung.monat - 1]} ${rechnung.jahr}`
  const statusClass = rechnung.status === 'BEZAHLT' ? 'badge-bezahlt' : rechnung.status === 'VERSENDET' ? 'badge-versendet' : 'badge-entwurf'
  const statusLabel = rechnung.status === 'BEZAHLT' ? 'BEZAHLT' : rechnung.status === 'VERSENDET' ? 'VERSENDET' : 'ENTWURF'

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      {/* Aktions-Leiste — verschwindet beim Drucken */}
      <div className="no-print" style={{ position: 'fixed', top: 16, right: 16, zIndex: 50, display: 'flex', gap: 8 }}>
        <button
          onClick={() => window.print()}
          style={{ background: '#2D9A6B', color: 'white', padding: '8px 16px', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer', border: 'none' }}
        >
          Drucken / PDF speichern
        </button>
        <a
          href="/rechnungen"
          style={{ background: 'white', border: '1px solid #ccc', color: '#555', padding: '8px 16px', borderRadius: 6, fontSize: 14, cursor: 'pointer', textDecoration: 'none', display: 'inline-block' }}
        >
          ← Zurück zu Rechnungen
        </a>
      </div>

      <div className="page">
        {/* Header */}
        <div className="header-top">
          <div>
            <div className="logo">AMEDIX</div>
            <div className="absender" style={{ marginTop: 4 }}>
              Dr. Tanja Theuermann · ARBEITSMEDIZIN-GRAZ<br />
              Hans Sachs Gasse 12 · 8010 Graz<br />
              tanja@arbeitsmedizin-graz.at
            </div>
          </div>
          <div className="rechnung-meta">
            <div style={{ fontSize: '20pt', fontWeight: 'bold', color: '#222', marginBottom: 8 }}>RECHNUNG</div>
            <div style={{ fontSize: '11pt', marginBottom: 4 }}>
              Nr. <strong>{rechnung.rechnungsnummer ?? '— (Entwurf)'}</strong>
            </div>
            <span className={`badge ${statusClass}`}>{statusLabel}</span>
            {rechnung.ausstelldatum && (
              <div style={{ fontSize: '9pt', color: '#666', marginTop: 8 }}>
                Ausgestellt: {fmt(rechnung.ausstelldatum)}<br />
                {rechnung.faelligkeit && <>Fälligkeit: {fmt(rechnung.faelligkeit)}</>}
              </div>
            )}
          </div>
        </div>

        {/* Empfänger */}
        <div className="empfaenger">
          <h3>Rechnungsempfänger:</h3>
          <div className="firma-name">{rechnung.firma.name}</div>
          {rechnung.firma.strasse && <div>{rechnung.firma.strasse}</div>}
          {(rechnung.firma.plz || rechnung.firma.ort) && <div>{rechnung.firma.plz} {rechnung.firma.ort}</div>}
          {rechnung.firma.uid && <div style={{ color: '#666', fontSize: '9pt', marginTop: 4 }}>UID: {rechnung.firma.uid}</div>}
        </div>

        {/* Betreff */}
        <div className="section">
          <p style={{ margin: 0, fontSize: '11pt' }}>
            Leistungen der Arbeitsmedizin — {MONATE[rechnung.monat - 1]} {rechnung.jahr}
          </p>
        </div>

        {/* Posten-Tabelle */}
        <div className="section">
          <table>
            <thead>
              <tr>
                <th>Datum</th>
                <th>Leistungsbeschreibung</th>
                <th className="right">Std.</th>
                <th className="right">Satz (€)</th>
                <th className="right">Betrag (€)</th>
              </tr>
            </thead>
            <tbody>
              {rechnung.posten.map((p: any) => (
                <tr key={p.id}>
                  <td className="mono">{fmt(p.datum)}</td>
                  <td>
                    {p.beschreibung}
                    {p.offSite && <span style={{ color: '#888', fontSize: '9pt' }}> (off-site)</span>}
                  </td>
                  <td className="right mono">{Number(p.stunden).toFixed(2)}</td>
                  <td className="right mono">{Number(p.stundensatz).toFixed(2)}</td>
                  <td className="right mono">{Number(p.betrag).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summen */}
        <div className="summen">
          <div className="summen-row">
            <span>Netto 90% USt-pflichtig (20%)</span>
            <span>{geld(Number(rechnung.summeNettoUstPflichtig))}</span>
          </div>
          <div className="summen-row">
            <span>Umsatzsteuer 20%</span>
            <span>{geld(Number(rechnung.ustBetrag))}</span>
          </div>
          <div className="summen-row">
            <span>Netto 10% USt-frei</span>
            <span>{geld(Number(rechnung.summeNettoUstFrei))}</span>
          </div>
          <div className="summen-row total">
            <span>GESAMTBETRAG BRUTTO</span>
            <span>{geld(Number(rechnung.brutto))}</span>
          </div>
        </div>

        {/* Zahlungsdetails */}
        <div style={{ marginTop: 32, padding: '16px', background: '#f8f8f8', borderRadius: 6, fontSize: '10pt' }}>
          <strong>Zahlungsbedingungen:</strong> Zahlbar binnen 14 Tagen nach Rechnungserhalt.<br />
          <strong>IBAN:</strong> [IBAN hier eintragen] &nbsp;|&nbsp; <strong>BIC:</strong> [BIC hier eintragen]<br />
          <strong>Verwendungszweck:</strong> Rechnung {titel}
        </div>

        {/* Footer */}
        <div className="footer">
          <div>Dr. Tanja Theuermann<br />Fachärztin für Arbeitsmedizin</div>
          <div style={{ textAlign: 'center' }}>ARBEITSMEDIZIN-GRAZ<br />Hans Sachs Gasse 12, 8010 Graz</div>
          <div style={{ textAlign: 'right' }}>UID: ATU [eintragen]<br />Steuer-Nr: [eintragen]</div>
        </div>
      </div>
    </>
  )
}
