import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth/auth'
import { Sidebar } from '@/components/layout/sidebar'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session?.user) {
    redirect('/login')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-neutral-bg">
      <Sidebar />
      <main className="flex-1 overflow-auto pb-16 md:pb-0">
        <div className="max-w-app mx-auto px-4 py-4 md:px-8 md:py-8 page-enter">
          {children}
        </div>
      </main>
    </div>
  )
}
