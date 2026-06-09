import 'next-auth'

declare module 'next-auth' {
  interface User {
    id: string
    email: string
    name?: string | null
    kuerzel: string
    rolle: string
  }

  interface Session {
    user: User & {
      id: string
      kuerzel: string
      rolle: string
    }
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string
    kuerzel: string
    rolle: string
  }
}
