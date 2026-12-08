import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

// Szkielet dashboardu panelu (R12): nagłówek, dwa kafelki, siatka 6 kafelków statusów (2/3/6 kolumn, R7)
// i lista niskiego stanu, o układzie strony, żeby nic nie skakało po wczytaniu danych.
export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-8">
      <Skeleton className="h-8 w-64" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i} className="gap-3 px-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-10 w-20" />
          </Card>
        ))}
      </div>

      <section className="flex flex-col gap-4">
        <Skeleton className="h-6 w-56" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="gap-3 px-4">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-8 w-12" />
            </Card>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <Skeleton className="h-6 w-52" />
        <Skeleton className="h-5 w-40" />
        <div className="divide-y rounded-xl border">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 px-4 py-4">
              <div className="flex flex-col gap-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="h-5 w-16" />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
