"use client"

import { PlusIcon, Trash2Icon } from "lucide-react"
import type { ReactNode } from "react"
import {
  get,
  useFieldArray,
  useFormContext,
  type ArrayPath,
  type FieldArray,
  type FieldArrayWithId,
  type FieldValues,
} from "react-hook-form"

import { Button } from "@/components/ui/button"
import {
  resolveErrorMessage,
  type ErrorMessageOverride,
} from "@/lib/validation/resolve-error-message"

import { useErrorTranslator } from "./use-error-translator"

type FormFieldArrayProps<T extends FieldValues> = {
  name: ArrayPath<T>
  // Wartość nowego wiersza dodawanego przyciskiem.
  emptyValue: FieldArray<T, ArrayPath<T>>
  addLabel: string
  // Nazwa dostępna dla przycisku usuwania wiersza (przycisk ma tylko ikonę).
  removeLabel: (index: number) => string
  // Wiersz, dla którego zwróci `false`, nie ma przycisku usuwania. Domyślnie każdy da się usunąć.
  isRemovable?: (index: number, row: FieldArrayWithId<T, ArrayPath<T>, "id">) => boolean
  errorMessages?: Record<string, ErrorMessageOverride>
  children: (index: number) => ReactNode
}

// Lista wierszy formularza (`useFieldArray`) z przyciskiem dodawania i usuwania; pola wiersza
// renderuje wywołujący w `children`. Błąd całej listy pojawia się pod listą.
export function FormFieldArray<T extends FieldValues>({
  name,
  emptyValue,
  addLabel,
  removeLabel,
  isRemovable,
  errorMessages,
  children,
}: FormFieldArrayProps<T>) {
  const translateError = useErrorTranslator()
  const {
    control,
    formState: { errors },
  } = useFormContext<T>()
  const { fields, append, remove } = useFieldArray({ control, name })

  // Błąd tablicy jako całości leży w `root` (resolver) albo bezpośrednio pod nazwą (`setError`).
  const arrayError = get(errors, name)
  const rawMessage: unknown = arrayError?.root?.message ?? arrayError?.message
  const errorMsg =
    typeof rawMessage === "string" && rawMessage
      ? resolveErrorMessage(rawMessage, "string", errorMessages, translateError)
      : undefined

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {fields.map((row, index) => (
          <li key={row.id} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">{children(index)}</div>
            {(isRemovable?.(index, row) ?? true) && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={removeLabel(index)}
                onClick={() => remove(index)}
              >
                <Trash2Icon aria-hidden="true" />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        onClick={() => append(emptyValue)}
        aria-describedby={errorMsg ? `${name}-error` : undefined}
      >
        <PlusIcon aria-hidden="true" />
        {addLabel}
      </Button>
      {errorMsg && (
        <p id={`${name}-error`} role="alert" className="text-sm text-destructive">
          {errorMsg}
        </p>
      )}
    </div>
  )
}
