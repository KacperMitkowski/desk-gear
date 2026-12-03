import { prisma } from "@/lib/db/prisma"

// Id konta o e-mailu z formularza logowania, do scalenia koszyka gościa (D2): Auth.js bez przekierowania
// nie zwraca id, a sesja nie jest widoczna w tym samym żądaniu. Email dopasowuje kolumna citext,
// bez względu na wielkość liter. Brak konta mimo udanego logowania to błąd scalania (D12), więc rzuca.
export async function getUserIdByEmail(email: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (!user) throw new Error("Brak konta o e-mailu z formularza logowania")
  return user.id
}
