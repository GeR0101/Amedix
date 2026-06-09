import { requireAuth } from '@/lib/auth/session'
import { FirmenListe } from '@/components/cockpit/firmen-liste'

export default async function FirmenPage() {
  await requireAuth()
  return <FirmenListe />
}
