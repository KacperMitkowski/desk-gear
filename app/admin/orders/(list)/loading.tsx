import { Skeleton } from "@/components/ui/skeleton"

// Szkielet listy zamówień panelu (R14, D4): nagłówek, rząd filtrów, tabela o 5 kolumnach R2 i paginacja,
// o wymiarach strony, żeby układ nie skakał po wczytaniu danych.
export default function AdminOrdersLoading() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-48" />

      <div className="flex flex-wrap items-end gap-4">
        <Skeleton className="h-9 w-full sm:w-64" />
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-9 w-36" />
        <Skeleton className="h-9 w-36" />
      </div>

      <div>
        <div className="overflow-x-auto">
          <div className="min-w-[40rem]">
            <div className="grid grid-cols-5 gap-4 border-b px-4 py-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-5 w-20" />
              ))}
            </div>
            <div className="divide-y">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="grid grid-cols-5 gap-4 px-4 py-4">
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-6 w-32" />
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="ml-auto h-6 w-20" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-center gap-4">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-8 w-20" />
        </div>
      </div>
    </div>
  )
}
