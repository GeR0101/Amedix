// CalDAV client using native fetch — no extra library needed

export interface CalDavConfig {
  caldavUrl: string
  caldavUser: string
  caldavPassword: string
}

export interface BusyInterval {
  start: Date
  end: Date
  title?: string
}

export interface FreerSlot {
  start: Date
  end: Date
  label: string  // human-readable "Di 3. Jun, 09:00–10:30"
}

export interface KalenderEvent {
  titel: string
  start: Date
  end: Date
  beschreibung?: string
  ort?: string
}

// ─── iCal helpers ─────────────────────────────────────────────────────────────

function formatICalDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
}

function parseICalDate(str: string): Date {
  // Handle formats: 20260603T090000Z or 20260603T090000 or 20260603
  const clean = str.replace(/[^0-9T]/g, '')
  if (clean.length === 8) {
    return new Date(
      `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}T00:00:00Z`
    )
  }
  return new Date(
    `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}T${clean.slice(9, 11)}:${clean.slice(11, 13)}:${clean.slice(13, 15)}Z`
  )
}

function extractVEvents(xml: string): BusyInterval[] {
  const events: BusyInterval[] = []

  // Extract calendar-data blocks from CalDAV REPORT response
  const calDataBlocks = [...xml.matchAll(/BEGIN:VCALENDAR([\s\S]*?)END:VCALENDAR/g)]
    .map(m => m[1])

  for (const block of calDataBlocks) {
    const veventMatches = [...block.matchAll(/BEGIN:VEVENT([\s\S]*?)END:VEVENT/g)]
    for (const ve of veventMatches) {
      const content = ve[1]

      const dtstartMatch = content.match(/DTSTART(?:;[^:\r\n]*)?:([^\r\n]+)/)
      const dtendMatch = content.match(/DTEND(?:;[^:\r\n]*)?:([^\r\n]+)/)
      const summaryMatch = content.match(/SUMMARY:([^\r\n]+)/)

      if (dtstartMatch && dtendMatch) {
        try {
          events.push({
            start: parseICalDate(dtstartMatch[1].trim()),
            end: parseICalDate(dtendMatch[1].trim()),
            title: summaryMatch?.[1]?.trim(),
          })
        } catch {
          // Skip malformed dates
        }
      }
    }
  }

  return events
}

// ─── CalDAV REPORT — fetch busy times ─────────────────────────────────────────

export async function fetchBusyTimes(
  cfg: CalDavConfig,
  from: Date,
  to: Date
): Promise<BusyInterval[]> {
  const credentials = Buffer.from(`${cfg.caldavUser}:${cfg.caldavPassword}`).toString('base64')

  const body = `<?xml version="1.0" encoding="utf-8"?>
<C:calendar-query xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">
  <D:prop>
    <D:getetag/>
    <C:calendar-data/>
  </D:prop>
  <C:filter>
    <C:comp-filter name="VCALENDAR">
      <C:comp-filter name="VEVENT">
        <C:time-range start="${formatICalDate(from)}" end="${formatICalDate(to)}"/>
      </C:comp-filter>
    </C:comp-filter>
  </C:filter>
</C:calendar-query>`

  const res = await fetch(cfg.caldavUrl, {
    method: 'REPORT',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/xml; charset=utf-8',
      Depth: '1',
    },
    body,
  })

  if (!res.ok) throw new Error(`CalDAV REPORT ${res.status}: ${await res.text()}`)

  const xml = await res.text()
  return extractVEvents(xml)
}

// ─── Free slot calculation ─────────────────────────────────────────────────────

export function berechneFreieTermine(
  busyTimes: BusyInterval[],
  daysAhead = 28,
  slotMinutes = 90,
  arbeitsbeginn = 8,
  arbeitsende = 17,
  anzahl = 5
): FreerSlot[] {
  const slots: FreerSlot[] = []
  const now = new Date()
  // Start from next full hour, min 2 hours ahead
  now.setHours(now.getHours() + 2, 0, 0, 0)

  const wochentage = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
  const monate = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

  for (let d = 0; d < daysAhead && slots.length < anzahl; d++) {
    const day = new Date(now)
    day.setDate(now.getDate() + d)

    // Skip weekends
    if (day.getDay() === 0 || day.getDay() === 6) continue

    // Try each hour
    for (let h = arbeitsbeginn; h <= arbeitsende - slotMinutes / 60; h++) {
      const slotStart = new Date(day)
      slotStart.setHours(h, 0, 0, 0)
      const slotEnd = new Date(slotStart)
      slotEnd.setMinutes(slotEnd.getMinutes() + slotMinutes)

      if (slotStart < now) continue

      const conflict = busyTimes.some(
        b => slotStart < b.end && slotEnd > b.start
      )

      if (!conflict) {
        const endH = slotEnd.getHours()
        const endM = slotEnd.getMinutes()
        slots.push({
          start: slotStart,
          end: slotEnd,
          label: `${wochentage[slotStart.getDay()]} ${slotStart.getDate()}. ${monate[slotStart.getMonth()]}, ${h}:00–${endH}:${endM.toString().padStart(2, '0')} Uhr`,
        })
        if (slots.length >= anzahl) break
      }
    }
  }

  return slots
}

// ─── Create CalDAV event ───────────────────────────────────────────────────────

export async function erstelleKalenderEvent(
  cfg: CalDavConfig,
  event: KalenderEvent
): Promise<void> {
  const credentials = Buffer.from(`${cfg.caldavUser}:${cfg.caldavPassword}`).toString('base64')
  const uid = `amedix-${Date.now()}-${Math.random().toString(36).slice(2)}`

  // Ensure URL ends with /
  const baseUrl = cfg.caldavUrl.endsWith('/') ? cfg.caldavUrl : cfg.caldavUrl + '/'
  const eventUrl = `${baseUrl}${uid}.ics`

  const ical = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Amedix//DE',
    'BEGIN:VEVENT',
    `UID:${uid}@amedix`,
    `SUMMARY:${event.titel}`,
    `DTSTART:${formatICalDate(event.start)}`,
    `DTEND:${formatICalDate(event.end)}`,
    event.beschreibung ? `DESCRIPTION:${event.beschreibung.replace(/\n/g, '\\n')}` : '',
    event.ort ? `LOCATION:${event.ort}` : '',
    `DTSTAMP:${formatICalDate(new Date())}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean).join('\r\n')

  const res = await fetch(eventUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'text/calendar; charset=utf-8',
    },
    body: ical,
  })

  if (!res.ok && res.status !== 201 && res.status !== 204) {
    throw new Error(`CalDAV PUT ${res.status}: ${await res.text()}`)
  }
}

// ─── Test CalDAV connection ────────────────────────────────────────────────────

export async function testCalDavConnection(cfg: CalDavConfig): Promise<{ ok: boolean; fehler?: string }> {
  const credentials = Buffer.from(`${cfg.caldavUser}:${cfg.caldavPassword}`).toString('base64')

  try {
    const res = await fetch(cfg.caldavUrl, {
      method: 'PROPFIND',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/xml',
        Depth: '0',
      },
      body: `<?xml version="1.0"?><D:propfind xmlns:D="DAV:"><D:prop><D:resourcetype/></D:prop></D:propfind>`,
    })

    if (res.status === 207 || res.status === 200) return { ok: true }
    if (res.status === 401) return { ok: false, fehler: 'Authentifizierung fehlgeschlagen — Benutzername oder Passwort falsch.' }
    if (res.status === 404) return { ok: false, fehler: 'Kalender-URL nicht gefunden.' }
    return { ok: false, fehler: `Server antwortete mit Status ${res.status}` }
  } catch (e) {
    return { ok: false, fehler: `Verbindung fehlgeschlagen: ${String(e)}` }
  }
}
