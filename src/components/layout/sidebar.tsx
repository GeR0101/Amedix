'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  MessageSquare,
  Building2,
  FileText,
  Settings,
  LogOut,
  BookOpen,
  Mail,
} from 'lucide-react'
import { signOut } from 'next-auth/react'

const navItems = [
  { href: '/cockpit', label: 'Cockpit', icon: LayoutDashboard },
  { href: '/chat', label: 'Chat', icon: MessageSquare },
  { href: '/firmen', label: 'Firmen', icon: Building2 },
  { href: '/rechnungen', label: 'Rechnungen', icon: FileText },
  { href: '/berichte', label: 'Berichte', icon: BookOpen },
  { href: '/mail', label: 'Mail', icon: Mail },
  { href: '/einstellungen', label: 'Einstellungen', icon: Settings },
]

// Bottom nav shows only the 5 most important items on mobile
const mobileNavItems = [
  { href: '/cockpit', label: 'Cockpit', icon: LayoutDashboard },
  { href: '/chat', label: 'Chat', icon: MessageSquare },
  { href: '/firmen', label: 'Firmen', icon: Building2 },
  { href: '/berichte', label: 'Berichte', icon: BookOpen },
  { href: '/einstellungen', label: 'Mehr', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <>
      {/* Desktop Sidebar — hidden on mobile */}
      <aside className="hidden md:flex w-56 shrink-0 bg-[#18181B] flex-col h-full">
        {/* Logo */}
        <div className="h-16 flex items-center px-5 border-b border-white/8">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl bg-primary text-white font-bold flex items-center justify-center text-sm"
              style={{ boxShadow: '0 0 16px rgba(45, 154, 107, 0.5)' }}
            >
              A
            </div>
            <div>
              <div className="text-[15px] font-semibold text-white leading-none">Amedix</div>
              <div className="text-xs text-white/35 leading-none mt-0.5">Dr. Theuermann</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-2 space-y-0.5" aria-label="Hauptnavigation">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + '/')
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                  active
                    ? 'bg-[#2C2C32] text-white'
                    : 'text-white/40 hover:bg-white/5 hover:text-white/70'
                )}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={17} aria-hidden="true" />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Logout */}
        <div className="p-2 border-t border-white/8">
          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-white/40 hover:bg-white/6 hover:text-white/70 w-full transition-all"
          >
            <LogOut size={17} aria-hidden="true" />
            Abmelden
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Nav — visible only on mobile */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur border-t border-neutral-border flex h-16 safe-area-pb"
        aria-label="Mobile Navigation"
      >
        {mobileNavItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/')
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex-1 flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors',
                active ? 'text-primary' : 'text-neutral-placeholder'
              )}
              aria-current={active ? 'page' : undefined}
            >
              <Icon size={20} aria-hidden="true" />
              {label}
            </Link>
          )
        })}
      </nav>
    </>
  )
}
