import { requireAuth } from '@/lib/auth/session'
import { RechnungenPage } from '@/components/rechnung/rechnungen-page'

export default async function RechnungenRoute() {
  await requireAuth()
  return <RechnungenPage />
}
