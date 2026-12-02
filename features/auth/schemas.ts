import { z } from "zod"

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
})

export type LoginFormValues = z.infer<typeof loginSchema>

const PASSWORD_MIN_LENGTH = 12

// Wspólne reguły hasła (rejestracja i reset hasła); teksty błędów: auth.errors.* w i18n/pl/auth/login.json.
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH)
  .regex(/[a-z]/) // wymaga przynajmniej jednej małej litery (a-z)
  .regex(/[A-Z]/) // wymaga przynajmniej jednej wielkiej litery (A-Z)
  .regex(/[0-9]/) // wymaga przynajmniej jednej cyfry (0-9)

// Wspólna reguła zgodności potwierdzenia z hasłem; błąd trafia na pole confirmPassword.
export const confirmPasswordMatches = (data: { password: string; confirmPassword: string }) =>
  data.password === data.confirmPassword

export const confirmPasswordMismatchIssue = { path: ["confirmPassword"] }

export const registerSchema = z
  .object({
    email: z.email(),
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((val) => val === true),
  })
  .refine(confirmPasswordMatches, confirmPasswordMismatchIssue)

export type RegisterFormValues = z.infer<typeof registerSchema>

export const forgotPasswordSchema = z.object({
  email: z.email(),
})

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>

// Ustawienie nowego hasła z linku resetu — te same reguły hasła i potwierdzenia co przy rejestracji.
export const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine(confirmPasswordMatches, confirmPasswordMismatchIssue)

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>
