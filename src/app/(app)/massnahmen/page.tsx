import { requireAuth } from '@/lib/auth/session'
import { MassnahmenListe } from '@/components/massnahmen/massnahmen-liste'

export default async function MassnahmenPage() {
  await requireAuth()
  return <MassnahmenListe />
}
