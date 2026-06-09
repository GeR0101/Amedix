import nodemailer from 'nodemailer'

export interface SmtpConfig {
  smtpHost: string
  smtpPort: number
  smtpSsl: boolean
  smtpUser: string
  smtpPassword: string
  fromName?: string | null
  fromEmail?: string | null
}

export async function sendeMail(cfg: SmtpConfig, opts: {
  to: string
  subject: string
  text: string
  replyTo?: string
}): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpSsl,
    auth: { user: cfg.smtpUser, pass: cfg.smtpPassword },
  })

  const from = cfg.fromName
    ? `"${cfg.fromName}" <${cfg.fromEmail ?? cfg.smtpUser}>`
    : cfg.fromEmail ?? cfg.smtpUser

  await transporter.sendMail({
    from,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    replyTo: opts.replyTo,
  })
}

export async function testSmtpConnection(cfg: SmtpConfig): Promise<{ ok: boolean; fehler?: string }> {
  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpSsl,
    auth: { user: cfg.smtpUser, pass: cfg.smtpPassword },
  })

  try {
    await transporter.verify()
    return { ok: true }
  } catch (e) {
    return { ok: false, fehler: String(e) }
  }
}
