import { requireAuth } from '@/lib/auth/session'
import { SignOutButton } from '@/components/layout/sign-out-button'
import { ImapVerbindung, KalenderVerbindung } from '@/components/einstellungen/verbindungen'

export default async function EinstellungenPage() {
  const session = await requireAuth()
  const user = session.user as any

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-h1 text-neutral-dark">Einstellungen</h1>

      {/* Benutzerprofil */}
      <div className="bg-white rounded-card border border-neutral-border p-6 space-y-4">
        <h2 className="text-h2 text-neutral-dark">Benutzerprofil</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-neutral-placeholder text-xs uppercase tracking-wide mb-1">Name</div>
            <div className="text-neutral-dark font-medium">{session.user.name}</div>
          </div>
          <div>
            <div className="text-neutral-placeholder text-xs uppercase tracking-wide mb-1">Kürzel</div>
            <div className="text-neutral-dark font-medium font-mono">{user.kuerzel}</div>
          </div>
          <div>
            <div className="text-neutral-placeholder text-xs uppercase tracking-wide mb-1">E-Mail</div>
            <div className="text-neutral-dark">{session.user.email}</div>
          </div>
          <div>
            <div className="text-neutral-placeholder text-xs uppercase tracking-wide mb-1">Rolle</div>
            <div className="text-neutral-dark">{user.rolle === 'ARZT' ? 'Ärztin' : user.rolle}</div>
          </div>
        </div>
        <div className="pt-4 border-t border-neutral-border">
          <SignOutButton />
        </div>
      </div>

      {/* App-Info */}
      <div className="bg-white rounded-card border border-neutral-border p-6 space-y-3">
        <h2 className="text-h2 text-neutral-dark">App-Informationen</h2>
        <div className="grid grid-cols-2 gap-3 text-sm">
          {[
            ['Version', 'Amedix v0.1 (Sprint 4)'],
            ['Datenbank', 'SQLite (dev) / PostgreSQL (prod)'],
            ['Hosting', 'Hetzner Wien (EU)'],
            ['Datenschutz', 'DSGVO Art. 30 konform'],
            ['KI-Modell', 'Claude Sonnet (Anthropic EU)'],
            ['Backup', 'Täglich, 30 Tage Aufbewahrung'],
          ].map(([label, value]) => (
            <div key={label}>
              <div className="text-neutral-placeholder text-xs uppercase tracking-wide mb-0.5">{label}</div>
              <div className="text-neutral-dark">{value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Verbindungen */}
      <div className="space-y-3">
        <h2 className="text-h2 text-neutral-dark">Verbindungen</h2>
        <ImapVerbindung />
        <KalenderVerbindung />
      </div>

      {/* Demo-Zugangsdaten */}
      <div className="bg-[#fff8e8] rounded-card border border-status-warning/30 p-4 text-sm">
        <div className="font-medium text-status-warning mb-2">⚠️ Entwicklungs-Zugangsdaten</div>
        <div className="text-neutral space-y-1 font-mono text-xs">
          <div>E-Mail: tanja@arbeitsmedizin-graz.at</div>
          <div>Passwort: amedix2026</div>
        </div>
        <div className="text-neutral-placeholder text-xs mt-2">Diese Sektion ist nur im Dev-Modus sichtbar.</div>
      </div>
    </div>
  )
}
