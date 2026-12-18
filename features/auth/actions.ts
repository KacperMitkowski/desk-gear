"use server"

import { AuthError } from "next-auth"
import { cookies } from "next/headers"
import { getLocale } from "next-intl/server"

import {
  ForgotPasswordFormValues,
  forgotPasswordSchema,
  LoginFormValues,
  loginSchema,
  RegisterFormValues,
  registerSchema,
  ResetPasswordFormValues,
  resetPasswordSchema,
} from "@/features/auth/schemas"
import { getUserIdByEmail } from "@/features/auth/services/get-user-id-by-email.service"
import { registerUser } from "@/features/auth/services/register.service"
import { requestPasswordReset } from "@/features/auth/services/request-password-reset.service"
import { resetPassword } from "@/features/auth/services/reset-password.service"
import { mergeGuestIntoUser } from "@/features/cart/services/cart.service"
import type { Locale } from "@/i18n/locale"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { signIn, signOut } from "@/lib/auth/auth"
import { clearGuestCartCookie, GUEST_CART_COOKIE } from "@/lib/cart/guest-cookie"
import { AppError } from "@/lib/errors/app-error"
import { reportError } from "@/lib/observability/report-error"
import { ROUTES } from "@/lib/routes"
import { isPrismaErrorCode, isSafeRedirectPath } from "./utils"
import { AuthSuccess } from "./types"

export async function loginAction(
  input: LoginFormValues,
  callbackUrl?: string,
): Promise<ActionResult<AuthSuccess>> {
  return toActionResult(async () => {
    const data = loginSchema.parse(input)
    try {
      await signIn("credentials", { ...data, redirect: false })
    } catch (err) {
      if (err instanceof AuthError) throw new AppError("INVALID_CREDENTIALS")
      throw err
    }

    // Scalanie koszyka gościa (D1, R2): tylko po udanym logowaniu i tylko z cookie gościa w żądaniu;
    // wynik wraca dopiero po zakończeniu scalania (R1). Błąd scalania (także pobrania id i brak konta)
    // nie blokuje logowania: jest logowany, a cookie zostaje na kolejną próbę (R10, D8).
    const cookieStore = await cookies()
    const guestToken = cookieStore.get(GUEST_CART_COOKIE)?.value
    if (guestToken) {
      try {
        const userId = await getUserIdByEmail(data.email)
        await mergeGuestIntoUser(guestToken, userId)
        await clearGuestCartCookie()
      } catch (error) {
        console.error("[cart-merge] Nie udało się scalić koszyka gościa", error)
        await reportError(error, { source: "cart-merge" })
      }
    }

    return { redirectTo: isSafeRedirectPath(callbackUrl) ? callbackUrl : ROUTES.HOME }
  })
}

// Rejestracja przez Credentials. NIE robimy auto-loginu — po `registerUser` redirect na
// `/login`, user samodzielnie wpisuje hasło. To świadoma zmiana względem pierwotnego AC
// issue #24 (rationale w ARCHITECTURE.md §E6.2). Jeśli AC ma kiedyś wrócić, dopisz `signIn`
// poniżej i podmień redirect na `ROUTES.HOME`.
//
// Mapowanie błędów: P2002 → AppError("EMAIL_ALREADY_EXISTS") przez ducktyping. Inne błędy
// Prismy (P1001 brak DB, itd.) lecą przez catch-all `toActionResult` → `server` + traceId.
export async function registerAction(
  input: RegisterFormValues,
): Promise<ActionResult<AuthSuccess>> {
  return toActionResult(async () => {
    const data = registerSchema.parse(input)

    try {
      await registerUser({ email: data.email, password: data.password })
    } catch (err) {
      if (isPrismaErrorCode(err, "P2002")) {
        throw new AppError("EMAIL_ALREADY_EXISTS")
      }
      throw err
    }
    return { redirectTo: ROUTES.LOGIN }
  })
}

// Wylogowanie wołane z menu użytkownika w nagłówku (form action). signOut z redirectTo rzuca
// NEXT_REDIRECT obsługiwany przez Next — bez ActionResult, bo to czysta nawigacja.
export async function logoutAction() {
  await signOut({ redirectTo: ROUTES.LOGIN })
}

// Prośba o reset hasła. Dla każdego poprawnego emaila zwraca sukces — niezależnie od tego, czy konto
// istnieje — żeby odpowiedź nie ujawniała istnienia konta (ARCHITECTURE.md §7.6).
export async function requestPasswordResetAction(
  input: ForgotPasswordFormValues,
): Promise<ActionResult<null>> {
  return toActionResult(async () => {
    const data = forgotPasswordSchema.parse(input)
    // Język żądania z serwera, nie z danych przeglądarki (D8).
    const locale = (await getLocale()) as Locale
    await requestPasswordReset(data.email, locale)
    return null
  })
}

// Ustawienie nowego hasła z linku resetu. Nieznany, wygasły i zużyty token dają ten sam błąd
// INVALID_RESET_TOKEN, bez rozróżniania przyczyny. Bez auto-loginu — redirect na `/login`.
export async function resetPasswordAction(
  input: ResetPasswordFormValues,
): Promise<ActionResult<AuthSuccess>> {
  return toActionResult(async () => {
    const data = resetPasswordSchema.parse(input)
    await resetPassword({ token: data.token, password: data.password })
    return { redirectTo: ROUTES.LOGIN }
  })
}
