'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const result = await signIn('credentials', {
      email,
      password,
      redirect: false,
    })

    setLoading(false)
    if (result?.error) {
      setError('E-Mail oder Passwort falsch.')
    } else {
      router.push('/cockpit')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-bg px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-card bg-primary text-white text-2xl font-bold mb-4">
            A
          </div>
          <h1 className="text-h1 text-neutral-dark">Amedix</h1>
          <p className="text-sm text-neutral mt-1">ARBEITSMEDIZIN-GRAZ</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-card border border-neutral-border shadow-card p-6">
          <h2 className="text-h2 text-neutral-dark mb-6">Anmelden</h2>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label="E-Mail"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="tanja@arbeitsmedizin-graz.at"
              required
              autoComplete="email"
            />
            <Input
              label="Passwort"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="current-password"
            />

            {error && (
              <div className="rounded border border-status-error bg-[#fdeaea] p-3 text-sm text-status-error">
                {error}
              </div>
            )}

            <Button type="submit" disabled={loading} className="w-full mt-2 uppercase tracking-wide">
              {loading ? 'Wird angemeldet...' : 'Anmelden'}
            </Button>
          </form>
        </div>

        <p className="text-center text-xs text-neutral-placeholder mt-6">
          Amedix · DSGVO-konform · Daten in der EU
        </p>
      </div>
    </div>
  )
}
