import { requireAuth } from '@/lib/auth/session'
import { prisma } from '@/lib/db/prisma'
import { ChatInterface } from '@/components/chat/chat-interface'

export default async function ChatPage() {
  const session = await requireAuth()

  const firmen = await prisma.firma.findMany({
    where: { aktiv: true, status: 'AKTIV' },
    select: { id: true, name: true, kurzname: true },
    orderBy: { name: 'asc' },
  })

  return (
    // Mobile: full height minus bottom nav (4rem=64px); desktop: minus py-8 top (same as before)
    <div className="h-[calc(100svh-4rem)] md:h-[calc(100vh-4rem)] -mt-4 -mx-4 md:-mt-8 md:-mx-8">
      <ChatInterface firmen={firmen} userName={session.user.name ?? 'Dr. Theuermann'} />
    </div>
  )
}
