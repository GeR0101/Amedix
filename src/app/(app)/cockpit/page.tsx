import { requireAuth } from '@/lib/auth/session'
import { CockpitDashboard } from '@/components/cockpit/cockpit-dashboard'

export default async function CockpitPage() {
  await requireAuth()
  return <CockpitDashboard />
}
