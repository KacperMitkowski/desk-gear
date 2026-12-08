import { Skeleton } from "@/components/ui/skeleton"

// Szkielet listy zamówień (R14, D8): nagłówek i tabela o tych samych wymiarach co na stronie, żeby układ nie skakał.
export default function AccountOrdersLoading() {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <Skeleton className="h-8 w-48" />
      <div className="mt-6 overflow-x-auto">
        <div className="min-w-[32rem]">
          <div className="grid grid-cols-4 gap-4 border-b px-4 py-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-5 w-20" />
            ))}
          </div>
          <div className="divide-y">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="grid grid-cols-4 gap-4 px-4 py-4">
                <Skeleton className="h-6 w-28" />
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-6 w-24" />
                <Skeleton className="ml-auto h-6 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
