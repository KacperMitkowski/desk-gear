import type { NextAuthConfig } from "next-auth"

// Edge-safe config — bez PrismaAdapter, bez bcryptjs.
// Używane przez proxy.ts (edge runtime). Pełna config z DB jest w ./auth.ts (Node runtime).
export const authConfig = {
  pages: { signIn: "/login" },
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user
      const path = request.nextUrl.pathname
      if (path.startsWith("/admin")) return isLoggedIn
      if (path === "/account" || path.startsWith("/account/")) {
        if (isLoggedIn) return true
        // Domyślny redirect Auth.js ustawia absolutny callbackUrl, który isSafeRedirectPath odrzuca,
        // więc po logowaniu użytkownik lądowałby na stronie głównej. Podajemy ścieżkę względną z query.
        const loginUrl = new URL("/login", request.nextUrl)
        loginUrl.searchParams.set("callbackUrl", `${path}${request.nextUrl.search}`)
        return Response.redirect(loginUrl)
      }
      return true
    },
  },
  providers: [],
} satisfies NextAuthConfig
