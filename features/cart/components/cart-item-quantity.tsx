"use client"

import { Minus, Plus } from "lucide-react"
import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { FormNumberInput } from "@/components/form/form-number-input"
import { Button } from "@/components/ui/button"
import type { ApiErrorResponse } from "@/lib/actions/action-result"
import { resolveErrorMessage, type Translate } from "@/lib/validation/resolve-error-message"

/**
 * Obsługa błędu akcji koszyka według typu błędu, wspólna dla formularza dodawania na PDP i pozycji na /cart (R15).
 * Błąd walidacji pola `quantity` trafia do `onQuantityError` (PDP: komunikat przy polu); bez niego idzie w toast.
 * `t` tłumaczy klucze błędów z backendu na język żądania (zwraca sam klucz, gdy tekstu brak).
 */
export function showCartActionError(
  error: ApiErrorResponse,
  t: Translate,
  onQuantityError?: (message: string) => void,
) {
  switch (error.type) {
    case "validation": {
      const quantityErrors = (error.fieldErrors ?? []).filter(
        (fieldError) => fieldError.path[0] === "quantity",
      )
      for (const fieldError of quantityErrors) {
        if (onQuantityError) onQuantityError(fieldError.message)
        else toast.error(resolveErrorMessage(fieldError.message, "number", undefined, t))
      }
      if (quantityErrors.length === 0) toast.error(t(error.message))
      break
    }
    case "server":
      toast.error(t(error.message), {
        description: error.traceId ? t("errors.errorId", { id: error.traceId }) : undefined,
      })
      break
    default:
      // "business"/"auth": komunikat z backendu z parametrami (np. dostępna liczba sztuk).
      toast.error(t(error.message, error.params))
  }
}

type CartItemQuantityProps = {
  itemId: string
  productName: string
  quantity: number
  /** Stan wariantu: „+” blokuje się od tej ilości (R10). */
  stock: number
  /** Pozycja niedostępna blokuje „−”, pole i „+” (R11). */
  available: boolean
  /** Akcja na pozycji w toku blokuje kontrolki (R14). */
  pending: boolean
  /** Zwraca true po udanej zmianie; false (błąd) przywraca w polu poprzednią ilość (R15). */
  onChange: (quantity: number) => Promise<boolean>
}

type QuantityValues = Record<string, number | undefined>

// „−”, pole liczbowe i „+” (R9). Pole zatwierdza wartość na blur albo Enter; puste wraca do poprzedniej ilości (R13).
export function CartItemQuantity({
  itemId,
  productName,
  quantity,
  stock,
  available,
  pending,
  onChange,
}: CartItemQuantityProps) {
  const t = useTranslations()
  const fieldName = `quantity-${itemId}`
  const form = useForm<QuantityValues>({ defaultValues: { [fieldName]: quantity } })
  // FormNumberInput pamięta „wyczyszczone” lokalnie, więc po programowym powrocie do ilości montujemy go od nowa.
  const [inputKey, setInputKey] = useState(0)
  const disabled = !available || pending

  // Nowa ilość z serwera trafia do pola bez przemontowania kontrolek, więc fokus zostaje na „−”, polu albo „+”.
  useEffect(() => {
    form.reset({ [fieldName]: quantity })
  }, [form, fieldName, quantity])

  function revert() {
    form.reset({ [fieldName]: quantity })
    setInputKey((key) => key + 1)
  }

  async function send(next: number) {
    const ok = await onChange(next)
    if (!ok) revert()
  }

  function commitTyped() {
    if (pending) return
    const typed = form.getValues(fieldName)
    if (typed === undefined || typed === null || Number.isNaN(typed)) {
      revert()
      return
    }
    if (typed === quantity) return
    void send(typed)
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        className="size-11 cursor-pointer sm:size-9"
        aria-label={t("cart.item.decrease", { name: productName })}
        disabled={disabled || quantity <= 1}
        // Ilość ponad stan schodzi od razu do stanu, bo każdą wartość powyżej niego serwer odrzuca.
        onClick={() => void send(Math.min(quantity - 1, stock))}
      >
        <Minus aria-hidden />
      </Button>
      <FormProvider {...form}>
        <div className="w-16 [&_label]:sr-only [&_input]:h-11 [&_input]:px-2 [&_input]:text-center sm:[&_input]:h-9">
          <FormNumberInput<QuantityValues>
            key={inputKey}
            name={fieldName}
            label={t("cart.item.quantityLabel", { name: productName })}
            min={1}
            max={available ? stock : undefined}
            step={1}
            disabled={disabled}
            onBlur={commitTyped}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return
              event.preventDefault()
              commitTyped()
            }}
          />
        </div>
      </FormProvider>
      <Button
        type="button"
        variant="outline"
        className="size-11 cursor-pointer sm:size-9"
        aria-label={t("cart.item.increase", { name: productName })}
        disabled={disabled || quantity >= stock}
        onClick={() => void send(quantity + 1)}
      >
        <Plus aria-hidden />
      </Button>
    </div>
  )
}
