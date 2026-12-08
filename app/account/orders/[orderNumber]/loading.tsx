import { Skeleton } from "@/components/ui/skeleton"

// Szkielet szczegółów zamówienia (R13, D7): kolejność i wymiary bloków jak na stronie (R4) - link powrotu, nagłówek,
// lista danych, pozycje, podsumowanie i historia statusów - żeby układ nie skakał.
export default function AccountOrderDetailsLoading() {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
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

      <Skeleton className="mt-12 h-7 w-24" />
      <div className="mt-4 divide-y border-y">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-1 py-6">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-32" />
          </div>
        ))}
      </div>

      <Skeleton className="mt-12 h-7 w-40" />
      <div className="mt-4 grid max-w-[65ch] grid-cols-[1fr_auto] gap-x-8 gap-y-2">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-6 w-20" />
        <Skeleton className="mt-2 h-7 w-20" />
        <Skeleton className="mt-2 h-7 w-28" />
      </div>

      <Skeleton className="mt-12 h-7 w-44" />
      <div className="mt-4 divide-y border-y">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-4">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-5 w-36" />
          </div>
        ))}
      </div>
    </div>
  )
}
