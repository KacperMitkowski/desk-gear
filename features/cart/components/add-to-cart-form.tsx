"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import Link from "next/link"
import { useMemo } from "react"
import { FormProvider, useForm, type Resolver } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { FormNumberInput } from "@/components/form/form-number-input"
import { Button } from "@/components/ui/button"
import { addToCartAction } from "@/features/cart/actions/add-to-cart.action"
import { t } from "@/i18n/translate"
import { ROUTES } from "@/lib/routes"

type AddToCartFormValues = { quantity: number | undefined }

type AddToCartFormProps = {
  /** Wariant dodawany do koszyka (na PDP: startowy, D8). */
  variantId: string
  /** Stan wariantu: górna granica ilości (R17); 0 blokuje formularz (R18). */
  stock: number
}

// Pole ilości i przycisk „Dodaj do koszyka” (R16-R20): wynik akcji wraca jako toast, strona się nie zmienia (D11).
export function AddToCartForm({ variantId, stock }: AddToCartFormProps) {
  const schema = useMemo(() => z.object({ quantity: z.number().int().min(1).max(stock) }), [stock])
  const form = useForm<AddToCartFormValues>({
    resolver: zodResolver(schema) as Resolver<AddToCartFormValues>,
    mode: "onTouched",
    defaultValues: { quantity: 1 },
  })
  const unavailable = stock <= 0

  async function onSubmit(values: AddToCartFormValues) {
    const result = await addToCartAction({ variantId, quantity: values.quantity as number })

    if (result.status === "success") {
      toast.success(t("cart.add.success"), {
        description: (
          <Link href={ROUTES.CART} className="font-medium underline underline-offset-4">
            {t("cart.add.goToCart")}
          </Link>
        ),
      })
      return
    }

    const { error } = result
    switch (error.type) {
      case "validation": {
        const quantityErrors = (error.fieldErrors ?? []).filter(
          (fieldError) => fieldError.path[0] === "quantity",
        )
        for (const fieldError of quantityErrors) {
          form.setError("quantity", { message: fieldError.message })
        }
        if (quantityErrors.length === 0) toast.error(t(error.message))
        break
      }
      case "server":
        toast.error(t(error.message), {
          description: error.traceId ? `ID błędu: ${error.traceId}` : undefined,
        })
        break
      default:
        // "business"/"auth": komunikat z backendu z parametrami (np. dostępna liczba sztuk).
        toast.error(t(error.message, error.params))
    }
  }

  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end"
      >
        <div className="sm:w-28">
          <FormNumberInput<AddToCartFormValues>
            name="quantity"
            label={t("cart.add.quantity")}
            min={1}
            max={stock}
            step={1}
            disabled={unavailable}
          />
        </div>
        <Button
          type="submit"
          size="lg"
          className="h-11 w-full cursor-pointer sm:w-auto sm:px-8"
          disabled={unavailable || form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <>
              <Loader2 className="animate-spin" />
              {t("cart.add.submitting")}
            </>
          ) : (
            t("cart.add.submit")
          )}
        </Button>
      </form>
    </FormProvider>
  )
}
