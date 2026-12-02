import { getBySlug } from "@/features/products/services/product.service"

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const product = await getBySlug(slug)

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      {product.brand && (
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {product.brand}
        </p>
      )}
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">{product.name}</h1>
      <p className="mt-4 max-w-[65ch] text-pretty text-base leading-6 text-muted-foreground">
        {product.description}
      </p>
    </div>
  )
}
