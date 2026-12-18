"use client"

import { useState, type ComponentProps, type ReactNode } from "react"
import { useController, useFormContext, type FieldValues, type Path } from "react-hook-form"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import {
  resolveErrorMessage,
  type ErrorMessageOverride,
} from "@/lib/validation/resolve-error-message"

import { useErrorTranslator } from "./use-error-translator"

type FormNumberInputProps<T extends FieldValues> = {
  name: Path<T>
  label: string
  description?: ReactNode
  required?: boolean
  errorMessages?: Record<string, ErrorMessageOverride>
} & Omit<ComponentProps<typeof Input>, "name" | "type" | "value" | "onChange">

export function FormNumberInput<T extends FieldValues>({
  name,
  label,
  description,
  required,
  errorMessages,
  className,
  ...inputProps
}: FormNumberInputProps<T>) {
  const translateError = useErrorTranslator()
  const { control } = useFormContext<T>()
  const { field, fieldState } = useController({ control, name })
  const { value, onChange, ...fieldProps } = field
  // useController zwraca wartość domyślną formularza, gdy wartość pola to undefined,
  // więc "wyczyszczone" pamiętamy lokalnie, by pole zostało puste podczas pisania.
  const [cleared, setCleared] = useState(false)
  const hasError = !!fieldState.error
  const errorMsg = hasError
    ? resolveErrorMessage(fieldState.error?.message ?? "", "number", errorMessages, translateError)
    : undefined

  const describedBy = hasError ? `${name}-error` : description ? `${name}-description` : undefined

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>
        {label}
        {required && <span className="ml-1 text-destructive">*</span>}
      </Label>
      <Input
        id={name}
        type="number"
        inputMode="numeric"
        {...fieldProps}
        value={cleared ? "" : (value ?? "")}
        onChange={(event) => {
          const raw = event.target.value
          setCleared(raw === "")
          onChange(raw === "" ? undefined : Number(raw))
        }}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        className={cn("h-10 border-foreground/10 bg-input dark:bg-input", className)}
        {...inputProps}
      />
      {description && !hasError && (
        <p id={`${name}-description`} className="text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {hasError && (
        <p id={`${name}-error`} className="text-sm text-destructive">
          {errorMsg}
        </p>
      )}
    </div>
  )
}
