import type { NextAuthConfig } from "next-auth"
import { NextResponse } from "next/server"

import type { UserRole } from "@/lib/generated/prisma"

// Edge-safe config — bez PrismaAdapter, bez bcryptjs.
// Używane przez proxy.ts (edge runtime). Pełna config z DB jest w ./auth.ts (Node runtime).
export const authConfig = {
  pages: { signIn: "/login" },
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user
      const path = request.nextUrl.pathname
      const pathWithQuery = `${path}${request.nextUrl.search}`
      // Domyślny redirect Auth.js ustawia absolutny callbackUrl, który isSafeRedirectPath odrzuca,
      // więc po logowaniu użytkownik lądowałby na stronie głównej. Podajemy ścieżkę względną z query.
      const redirectToLogin = () => {
        const loginUrl = new URL("/login", request.nextUrl)
        loginUrl.searchParams.set("callbackUrl", pathWithQuery)
        return Response.redirect(loginUrl)
      }
      if (path === "/admin" || path.startsWith("/admin/")) {
        if (!isLoggedIn) return redirectToLogin()
        // Nie-admin dostaje globalne 404 (nie 403), żeby nie zdradzać istnienia panelu. Rewrite na ścieżkę
        // bez trasy renderuje app/not-found.tsx przed stroną panelu; URL w przeglądarce zostaje.
        if (auth?.user?.role !== "ADMIN") {
          return NextResponse.rewrite(new URL("/404", request.nextUrl), { status: 404 })
        }
        // Layout panelu (RSC) nie zna URL żądania — przekazujemy mu ścieżkę z query do callbackUrl.
        // set() nadpisuje wartość podesłaną przez klienta.
        const headers = new Headers(request.headers)
        headers.set("x-admin-path", pathWithQuery)
        return NextResponse.next({ request: { headers } })
      }
      if (path === "/account" || path.startsWith("/account/")) {
        if (isLoggedIn) return true
        return redirectToLogin()
      }
      return true
    },
    // jwt/session nie dotykają DB, więc żyją w edge config: proxy widzi id i rolę (sprawdzanie /admin),
    // a auth.ts dziedziczy je przez spread authConfig.
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id as string
        token.role = user.role
      }
      return token
    },
    async session({ session, token }) {
      if (token.id) session.user.id = token.id as string
      if (token.role) session.user.role = token.role as UserRole
      return session
    },
  },
  providers: [],
} satisfies NextAuthConfig
