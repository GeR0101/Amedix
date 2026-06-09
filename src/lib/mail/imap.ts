import { ImapFlow } from 'imapflow'

export interface ImapConfig {
  imapHost: string
  imapPort: number
  imapSsl: boolean
  imapUser: string
  imapPassword: string
}

export interface MailNachricht {
  uid: number
  von: string
  vonName: string
  betreff: string
  vorschau: string
  datum: Date
  gelesen: boolean
}

export async function fetchEmails(cfg: ImapConfig, limit = 30): Promise<MailNachricht[]> {
  const client = new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: cfg.imapSsl,
    auth: { user: cfg.imapUser, pass: cfg.imapPassword },
    logger: false,
    disableAutoIdle: true,
  })

  await client.connect()
  const messages: MailNachricht[] = []

  const lock = await client.getMailboxLock('INBOX')
  try {
    const status = await client.status('INBOX', { messages: true })
    const total = status.messages ?? 0
    if (total === 0) return []

    const from = Math.max(1, total - limit + 1)
    const range = `${from}:*`

    for await (const msg of client.fetch(range, {
      envelope: true,
      flags: true,
    })) {
      const fromAddr = msg.envelope?.from?.[0]
      messages.push({
        uid: msg.uid ?? msg.seq,
        von: fromAddr?.address ?? '',
        vonName: fromAddr?.name ?? '',
        betreff: msg.envelope?.subject ?? '(kein Betreff)',
        vorschau: '',
        datum: msg.envelope?.date ?? new Date(),
        gelesen: msg.flags?.has('\\Seen') ?? false,
      })
    }
  } finally {
    lock.release()
  }

  await client.logout()
  return messages.reverse()
}

export async function fetchEmailBody(cfg: ImapConfig, uid: number): Promise<string> {
  const client = new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: cfg.imapSsl,
    auth: { user: cfg.imapUser, pass: cfg.imapPassword },
    logger: false,
    disableAutoIdle: true,
  })

  await client.connect()
  let body = ''

  const lock = await client.getMailboxLock('INBOX')
  try {
    const msg = await client.fetchOne(uid.toString(), { source: true }, { uid: true })
    if (msg && msg.source) {
      const raw = (msg as any).source.toString()
      // Extract plain text body (simple extraction)
      const bodyMatch = raw.match(/\r\n\r\n([\s\S]+)$/)
      if (bodyMatch) body = bodyMatch[1].slice(0, 2000)
    }
  } catch {
    // uid not found or other error
  } finally {
    lock.release()
  }

  await client.logout()
  return body
}

export async function testImapConnection(cfg: ImapConfig): Promise<{ ok: boolean; fehler?: string }> {
  const client = new ImapFlow({
    host: cfg.imapHost,
    port: cfg.imapPort,
    secure: cfg.imapSsl,
    auth: { user: cfg.imapUser, pass: cfg.imapPassword },
    logger: false,
    disableAutoIdle: true,
  })

  try {
    await client.connect()
    const status = await client.status('INBOX', { messages: true })
    await client.logout()
    return { ok: true }
  } catch (e) {
    return { ok: false, fehler: String(e) }
  }
}
