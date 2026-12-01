"use client"

import { ChevronDownIcon } from "lucide-react"
import { useController, useFormContext, type FieldValues, type Path } from "react-hook-form"

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

export type MultiSelectOption = {
  value: string
  label: string
}

type FormMultiSelectProps<T extends FieldValues> = {
  name: Path<T>
  label: string
  options: MultiSelectOption[]
  placeholder: string
}

// Lista rozwijana z checkboxami; wartością pola jest `string[]`.
export function FormMultiSelect<T extends FieldValues>({
  name,
  label,
  options,
  placeholder,
}: FormMultiSelectProps<T>) {
  const { control } = useFormContext<T>()
  const { field } = useController({ control, name })
  const { value, onChange, ...fieldProps } = field
  const selected: string[] = value ?? []
  const labelId = `${name}-label`
  // Wartość spoza opcji (np. nieaktualny link) też dostaje pozycję na liście, żeby dało się ją odznaczyć.
  const allOptions = [
    ...options,
    ...selected
      .filter((item) => !options.some((option) => option.value === item))
      .map((item) => ({ value: item, label: item })),
  ]
  const summary = selected
    .map((item) => allOptions.find((option) => option.value === item)?.label)
    .join(", ")

  function toggle(item: string, checked: boolean) {
    onChange(checked ? [...selected, item] : selected.filter((other) => other !== item))
  }

  return (
    <div className="space-y-1.5">
      <Label id={labelId} htmlFor={name}>
        {label}
      </Label>
      {/* modal={false}: otwarta lista nie blokuje scrolla ani kliknięć w resztę strony. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            id={name}
            {...fieldProps}
            aria-labelledby={`${labelId} ${name}`}
            className="flex h-8 w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50"
          >
            <span className={cn("truncate", !summary && "text-muted-foreground")}>
              {summary || placeholder}
            </span>
            <ChevronDownIcon className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          aria-labelledby={labelId}
          className="max-h-(--radix-dropdown-menu-content-available-height) w-(--radix-dropdown-menu-trigger-width) overflow-y-auto"
        >
          {allOptions.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={selected.includes(option.value)}
              onCheckedChange={(checked) => toggle(option.value, checked)}
              // Wybór nie zamyka listy, żeby dało się zaznaczyć kilka opcji pod rząd.
              onSelect={(e) => e.preventDefault()}
            >
              {option.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
