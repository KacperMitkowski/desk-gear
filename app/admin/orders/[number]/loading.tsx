import { Skeleton } from "@/components/ui/skeleton"

// Szkielet szczegółów zamówienia w panelu (R8): link powrotu, nagłówek, lista danych, pozycje i podsumowanie,
// o wymiarach strony, żeby układ nie skakał po wczytaniu danych.
export default function AdminOrderDetailsLoading() {
  return (
    <div>
      <Skeleton className="h-5 w-36" />
      <Skeleton className="mt-4 h-8 w-64" />

      <div className="mt-8 grid max-w-[65ch] gap-4 sm:grid-cols-[auto_1fr] sm:gap-x-8">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="contents">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-6 w-48" />
          </div>
        ))}
      </div>

      <Skeleton className="mt-12 h-7 w-32" />
      <div className="mt-4 divide-y border-y">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2 py-6">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-32" />
          </div>
        ))}
      </div>

      <div className="mt-8 flex max-w-[65ch] flex-col gap-3">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-6 w-full" />
      </div>
    </div>
  )
}
