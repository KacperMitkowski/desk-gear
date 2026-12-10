// Slug z nazwy produktu (R11): małe litery, polskie litery bez znaków diakrytycznych, każdy ciąg innych znaków to
// jedno „-”, bez „-” na początku i końcu. „ł” nie rozkłada się w NFD, więc zamieniamy je osobno.
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}
