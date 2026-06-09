import { requireAuth } from '@/lib/auth/session'
import { MailAssistent } from '@/components/mail/mail-assistent'

export const metadata = { title: 'Mail-Assistent – Amedix' }

export default async function MailPage() {
  await requireAuth()
  return <MailAssistent />
}
