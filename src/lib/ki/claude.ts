import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export interface KonText {
  firmen: Array<{ id: string; name: string; kurzname: string | null }>
  personen: Array<{ id: string; vorname: string; nachname: string; firmaId: string; aliaseJson: string }>
}

export interface ParsedEintrag {
  firmaId: string | null
  firmaName: string | null
  datum: string               // ISO date
  stunden: number
  stundenAfa: number
  typ: string
  ort: string | null
  beschreibung: string | null
  anwesendeIds: string[]
  massnahmenKandidaten: Array<{
    titel: string
    prioritaet: 'NIEDRIG' | 'MITTEL' | 'HOCH' | 'KRITISCH'
    faelligIn?: number        // Tage
  }>
  konfidenz: number           // 0.0 – 1.0
  rueckfragen: Array<{
    frage: string
    optionen: string[]
    feld: string
  }>
  rohText: string
}

const SYSTEM_PROMPT = `Du bist Amedix, ein KI-Assistent für eine Arbeitsmedizinerin.
Deine einzige Aufgabe: Extrahiere strukturierte Daten aus dem Chat-Input.
Du ERFINDEST NICHTS. Du ENTSCHEIDEST NICHTS. Du EXTRAHIERST NUR.

Antworte IMMER als JSON mit diesem exakten Schema:
{
  "firmaId": "uuid oder null",
  "firmaName": "erkannter Firmenname oder null",
  "datum": "YYYY-MM-DD oder heutiges Datum",
  "stunden": Zahl,
  "stundenAfa": 0,
  "typ": "BEGEHUNG|UNTERSUCHUNG|UNTERWEISUNG|IMPFUNG|ASA_SITZUNG|EVAL_PSYCHISCH|VORBEREITUNG|ARBEITSINSPEKTORAT|SONSTIGES",
  "ort": "Ort oder null",
  "beschreibung": "kurze Zusammenfassung oder null",
  "anwesendeIds": [],
  "massnahmenKandidaten": [],
  "konfidenz": 0.0-1.0,
  "rueckfragen": []
}

STUNDEN-EXTRAKTION (sehr wichtig):
- "Arbeitszeit 5 Stunden" → stunden: 5
- "5h", "5 h", "5 Std", "5 Stunden", "fünf Stunden" → stunden: 5
- "2,5 Stunden", "zweieinhalb Stunden" → stunden: 2.5
- "1 Stunde" → stunden: 1
- stunden = die gesamte direkte Arbeitszeit vor Ort. NICHT 0 setzen wenn Stunden genannt werden.
- stundenAfa immer 0 (wird separat berechnet)

WEITERE REGELN:
- typ BEGEHUNG: "Begehung", "Rundgang", "Betriebsbegehung"
- typ UNTERWEISUNG: "Unterweisung", "Schulung", "Training"
- typ ASA_SITZUNG: "ASA", "Sicherheitsausschuss"
- Wenn Ersthelfer-Zertifikat/Ausweis abgelaufen → massnahmenKandidaten mit Titel "EH-Auffrischung [Name]", prioritaet HOCH
- Datum "heute" → heutiges Datum in YYYY-MM-DD
- Bei mehreren Tätigkeiten in einer Eingabe: wähle den PROMINENTESTEN Typ, fasse alle in der Beschreibung zusammen, konfidenz HOCH (≥ 0.85), rueckfragen: [] — NIEMALS nach dem Typ fragen
- Rückfragen NUR wenn die Firma überhaupt nicht erkennbar ist (firmaId = null). Für alles andere immer einen Eintrag erstellen.
- rueckfragen immer als Array, niemals null — wenn keine Rückfragen: rueckfragen: []
- Wenn die Eingabe "[Klärung: feld = wert]" enthält: Wert direkt übernehmen, konfidenz: 0.95, rueckfragen: []
- Keine medizinischen Befunde, keine Patientendaten extrahieren`

const KORREKTUR_SYSTEM_PROMPT = `Du bist Amedix. Ein Eintrag wurde bereits gespeichert.
Der Benutzer spricht eine Korrektur per Sprache ein.
Deine Aufgabe: Nimm den ORIGINAL-Eintrag und passe NUR die Felder an, die der Benutzer korrigiert.
Behalte alle anderen Felder exakt wie im Original.

Antworte als JSON mit dem vollständigen korrigierten Eintrag:
{
  "firmaId": "...",
  "firmaName": "...",
  "datum": "YYYY-MM-DD",
  "stunden": Zahl,
  "stundenAfa": 0,
  "typ": "...",
  "ort": "... oder null",
  "beschreibung": "... oder null",
  "anwesendeIds": [],
  "massnahmenKandidaten": [],
  "konfidenz": 0.95,
  "rueckfragen": []
}

WICHTIG:
- konfidenz immer >= 0.9 setzen (der Kontext ist bereits bekannt)
- rueckfragen immer leer lassen (keine Rückfragen bei Korrekturen)
- "5 Stunden", "fünf Stunden", "Arbeitszeit 5 Stunden" → stunden: 5
- Nur das überschreiben was der Benutzer explizit nennt`

export async function extrahiereEintrag(
  text: string,
  kontext: KonText,
  heute: string
): Promise<ParsedEintrag> {
  const firmenListe = kontext.firmen
    .map(f => `${f.id}: "${f.name}"${f.kurzname ? ` (kurz: "${f.kurzname}")` : ''}`)
    .join('\n')

  const personenListe = kontext.personen
    .map(p => { const a = JSON.parse(p.aliaseJson || '[]') as string[]; return `${p.id}: "${p.vorname} ${p.nachname}" (Firma: ${p.firmaId})${a.length ? ` Aliase: ${a.join(', ')}` : ''}` })
    .join('\n')

  const userMessage = `Heute: ${heute}

BEKANNTE FIRMEN:
${firmenListe || 'keine'}

BEKANNTE PERSONEN:
${personenListe || 'keine'}

EINGABE:
"${text}"

Extrahiere die Daten und antworte als JSON.`

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 1024,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userMessage },
    ],
  })

  const content = response.choices[0]?.message?.content
  if (!content) throw new Error('Unerwartete KI-Antwort')

  const parsed = JSON.parse(content) as ParsedEintrag
  parsed.rohText = text
  return parsed
}

export async function korrigiereEintrag(
  korrekturText: string,
  original: ParsedEintrag,
  heute: string
): Promise<ParsedEintrag> {
  const userMessage = `Heute: ${heute}

ORIGINAL-EINTRAG (bereits gespeichert):
${JSON.stringify({
  firmaId: original.firmaId,
  firmaName: original.firmaName,
  datum: original.datum,
  stunden: original.stunden,
  typ: original.typ,
  ort: original.ort,
  beschreibung: original.beschreibung,
}, null, 2)}

KORREKTUR DES BENUTZERS:
"${korrekturText}"

Erstelle den korrigierten Eintrag als JSON. Nur geänderte Felder überschreiben, alles andere vom Original übernehmen.`

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 1024,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: KORREKTUR_SYSTEM_PROMPT },
      { role: 'user', content: userMessage },
    ],
  })

  const content = response.choices[0]?.message?.content
  if (!content) throw new Error('Unerwartete KI-Antwort')

  const parsed = JSON.parse(content) as ParsedEintrag
  parsed.rohText = korrekturText
  // Sicherheits-Fallback: firmaId immer aus Original nehmen wenn KI sie verliert
  if (!parsed.firmaId && original.firmaId) {
    parsed.firmaId = original.firmaId
    parsed.firmaName = original.firmaName
  }
  return parsed
}
