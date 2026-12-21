import { Skeleton } from "@/components/ui/skeleton"

// Szkielet listy opinii panelu: nagłówek, tabela o 6 kolumnach i paginacja, o wymiarach strony, żeby układ nie
// skakał po wczytaniu danych.
export default function AdminReviewsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-48" />

      <div>
        <div className="overflow-x-auto">
          <div className="min-w-[56rem]">
            <div className="grid grid-cols-6 gap-4 border-b px-4 py-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-5 w-20" />
              ))}
            </div>
            <div className="divide-y">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="grid grid-cols-6 gap-4 px-4 py-4">
                  <Skeleton className="h-6 w-32" />
                  <Skeleton className="h-6 w-12" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-6 w-36" />
                  <Skeleton className="h-6 w-28" />
                  <Skeleton className="h-6 w-20" />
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
