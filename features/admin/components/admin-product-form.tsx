"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useRef, useState, type FormEvent } from "react"
import {
  FormProvider,
  useController,
  useForm,
  useFormContext,
  useWatch,
  type ArrayPath,
  type FieldArray,
  type Path,
} from "react-hook-form"
import { toast } from "sonner"
import * as z from "zod"

import { FormCheckbox } from "@/components/form/form-checkbox"
import { FormFieldArray } from "@/components/form/form-field-array"
import { FormNumberInput } from "@/components/form/form-number-input"
import { FormSelect } from "@/components/form/form-select"
import { FormSubmitButton } from "@/components/form/form-submit-button"
import { FormTextInput } from "@/components/form/form-text-input"
import { FormTextarea } from "@/components/form/form-textarea"
import { useErrorTranslator } from "@/components/form/use-error-translator"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { createProductAction } from "@/features/admin/actions/create-product.action"
import { updateProductAction } from "@/features/admin/actions/update-product.action"
import { AdminProductImagesField } from "@/features/admin/components/admin-product-images-field"
import { buildAdminProductHref } from "@/features/products/admin-product-back"
import type {
  AdminProductDetail,
  LeafCategory,
} from "@/features/products/repositories/product.repository"
import {
  CATEGORY_SLUG_TO_TYPE,
  productFormSchema,
  variantAttributesSchema,
  type CategoryType,
  type ProductFormInput,
} from "@/features/products/schemas"
import { slugify } from "@/features/products/slugify"
import { ROUTES } from "@/lib/routes"
import { resolveErrorMessage } from "@/lib/validation/resolve-error-message"

type Variant = ProductFormInput["variants"][number]
type Attributes = Variant["attributes"]

// Atrybuty typu kategorii (R20) czytamy ze schematu wariantu, żeby formularz i walidacja miały jedno źródło: pole
// enum to select z wartościami, każde inne (kolor, przekątna, standard) to pole tekstowe.
type AttributeField = { key: string; options: string[] | null }

function attributeFields(type: CategoryType | undefined): AttributeField[] {
  if (!type) return []
  const option = variantAttributesSchema.options.find((o) => o.shape.categoryType.value === type)
  if (!option) return []
  return Object.entries(option.shape as Record<string, z.ZodType>)
    .filter(([key]) => key !== "categoryType")
    .map(([key, schema]) => ({
      key,
      options: schema instanceof z.ZodEnum ? [...(schema.options as string[])] : null,
    }))
}

// Puste atrybuty typu kategorii: każdy atrybut jest wymagany, więc zaczyna jako pusty.
function blankAttributes(type: CategoryType | undefined): Attributes {
  if (!type) return {} as Attributes
  const blank = Object.fromEntries(attributeFields(type).map((f) => [f.key, ""]))
  return { categoryType: type, ...blank } as Attributes
}

function blankVariant(type: CategoryType | undefined): Variant {
  return {
    sku: "",
    price: "",
    stock: undefined,
    attributes: blankAttributes(type),
  } as unknown as Variant
}

// Liście grupowane pod kategorią nadrzędną (R9); grupy od A do Z, liście w kolejności z wyszukiwania.
function groupByParent(categories: LeafCategory[]) {
  const groups = new Map<string, { label: string | null; items: LeafCategory[] }>()
  for (const category of categories) {
    const key = category.parent?.id ?? ""
    const group = groups.get(key) ?? { label: category.parent?.name ?? null, items: [] }
    group.items.push(category)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => (a.label ?? "").localeCompare(b.label ?? "", "pl"))
}

// Pole kategorii (R9): jak FormSelect, ale z liśćmi pogrupowanymi pod kategorią nadrzędną. Zmiana kategorii na inny typ
// zmienia zestaw atrybutów, więc atrybuty wszystkich wariantów zaczynają od nowa (R20, R22).
function CategoryField({ categories }: { categories: LeafCategory[] }) {
  const t = useTranslations()
  const translate = useErrorTranslator()
  const { control, getValues, setValue } = useFormContext<ProductFormInput>()
  const { field, fieldState } = useController({ control, name: "categoryId" })
  const { value, onChange, onBlur, ...fieldProps } = field
  const hasError = !!fieldState.error
  const errorMsg = hasError
    ? resolveErrorMessage(
        fieldState.error?.message ?? "",
        "string",
        { invalid_format: t("admin.products.form.errors.category") },
        translate,
      )
    : undefined

  function select(id: string) {
    onChange(id)
    const slug = categories.find((c) => c.id === id)?.slug
    const type = slug ? CATEGORY_SLUG_TO_TYPE[slug] : undefined
    // Ten sam typ (inny liść tego samego typu) zachowuje wpisane atrybuty (R22, D10).
    getValues("variants").forEach((variant, index) => {
      if (variant.attributes?.categoryType === type) return
      setValue(`variants.${index}.attributes`, blankAttributes(type))
    })
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor="categoryId">
        {t("admin.products.form.category")}
        <span className="ml-1 text-destructive">*</span>
      </Label>
      <Select
        value={value ?? ""}
        onValueChange={select}
        onOpenChange={(open) => {
          if (!open) onBlur()
        }}
      >
        <SelectTrigger
          id="categoryId"
          {...fieldProps}
          aria-invalid={hasError}
          aria-describedby={hasError ? "categoryId-error" : undefined}
          className="w-full"
        >
          <SelectValue placeholder={t("admin.products.form.categoryPlaceholder")} />
        </SelectTrigger>
        <SelectContent>
          {groupByParent(categories).map((group) => {
            const items = group.items.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))
            return group.label === null ? (
              items
            ) : (
              <SelectGroup key={group.label}>
                <SelectLabel>{group.label}</SelectLabel>
                {items}
              </SelectGroup>
            )
          })}
        </SelectContent>
      </Select>
      {hasError && (
        <p id="categoryId-error" className="text-sm text-destructive">
          {errorMsg}
        </p>
      )}
    </div>
  )
}

// Pola jednego wariantu (R17, R19, R20): SKU, cena z przyrostkiem „zł”, stan i atrybuty wybranej kategorii.
function VariantFields({ index, fields }: { index: number; fields: AttributeField[] }) {
  const t = useTranslations()
  const translate = useErrorTranslator()
  const base = `variants.${index}` as const
  return (
    <fieldset className="space-y-4 rounded-lg border border-foreground/10 p-4">
      <legend className="px-1 text-sm font-semibold">
        {t("admin.products.form.variant", { n: index + 1 })}
      </legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormTextInput<ProductFormInput>
          name={`${base}.sku`}
          label={t("admin.products.form.sku")}
          description={t("admin.products.form.skuDescription")}
          required
          autoComplete="off"
          errorMessages={{ invalid_format: t("admin.products.form.errors.sku") }}
        />
        <FormTextInput<ProductFormInput>
          name={`${base}.price`}
          label={t("admin.products.form.price")}
          required
          inputMode="decimal"
          autoComplete="off"
          endAdornment={
            <span className="pr-2 text-sm text-muted-foreground">
              {t("admin.products.form.priceSuffix")}
            </span>
          }
          errorMessages={{
            invalid_format: t("admin.products.form.errors.price"),
            custom: t("admin.products.form.errors.price"),
          }}
        />
        <FormNumberInput<ProductFormInput>
          name={`${base}.stock`}
          label={t("admin.products.form.stock")}
          required
          min={0}
          max={99999}
          errorMessages={{
            invalid_type: t("admin.products.form.errors.stock"),
            too_small: t("admin.products.form.errors.stock"),
            too_big: t("admin.products.form.errors.stock"),
          }}
        />
        {fields.length === 0 && (
          <p className="text-sm text-muted-foreground sm:col-span-2">
            {t("admin.products.form.attributesNeedCategory")}
          </p>
        )}
        {fields.map(({ key, options }) => {
          const name = `${base}.attributes.${key}` as Path<ProductFormInput>
          const label = translate(`cart.attributes.labels.${key}`)
          return options ? (
            <FormSelect<ProductFormInput>
              key={key}
              name={name}
              label={label}
              required
              placeholder={t("admin.products.form.attributePlaceholder")}
              options={options.map((value) => ({ value, label: value }))}
              errorMessages={{ invalid_value: t("admin.products.form.errors.attributeRequired") }}
            />
          ) : (
            <FormTextInput<ProductFormInput>
              key={key}
              name={name}
              label={label}
              required
              autoComplete="off"
              errorMessages={{
                too_small: t("admin.products.form.errors.attributeText"),
                invalid_type: t("admin.products.form.errors.attributeText"),
                invalid_format: t("admin.products.form.errors.diagonal"),
              }}
            />
          )
        })}
      </div>
    </fieldset>
  )
}

// Wartości początkowe edycji (R13, R18): zapisana cena z przecinkiem, a wariant z własnym `id`, które akcja edycji
// rozpoznaje jako zapisany wariant. `isFeatured` nie należy do formularza (R10).
function savedValues(product: AdminProductDetail): ProductFormInput {
  return {
    name: product.name,
    slug: product.slug,
    categoryId: product.category.id,
    brand: product.brand ?? "",
    description: product.description,
    isActive: product.isActive,
    images: product.images.map((image) => image.id),
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      price: v.price.replace(".", ","),
      stock: v.stock,
      attributes: v.attributes,
    })),
  }
}

type AdminProductFormProps = {
  categories: LeafCategory[]
  // Zapisany produkt (R4): z nim formularz edytuje go, bez niego tworzy nowy.
  product?: AdminProductDetail
  // Adres listy z `back` (R8, D1): po utworzeniu strona edycji dostaje go dalej, żeby jej „Wróć do produktów” trafiało na tę samą listę.
  listHref?: string
}

// Formularz produktu z wariantami: tworzenie (R9, R11, R14, R17, R19-R21, R27) albo edycja zapisanego produktu (R13, R18,
// R21, R28). Przy tworzeniu slug podąża za nazwą, dopóki admin nie wpisze czegoś w pole slug (R11); przy edycji nie
// podąża wcale (R13). Zapisany wariant nie ma przycisku usuwania (R21, D9). Wartości idą do akcji w postaci surowej (akcja parsuje je tym samym schematem).
// Błąd pola z serwera (zajęty slug lub SKU) trafia do pola jak w formularzu zamówienia (D11), reszta to toast (R6).
export function AdminProductForm({
  categories,
  product,
  listHref = ROUTES.ADMIN_PRODUCTS,
}: AdminProductFormProps) {
  const router = useRouter()
  const t = useTranslations()
  const translate = useErrorTranslator()
  // Po sukcesie przycisk zostaje zablokowany do końca nawigacji.
  const [redirecting, setRedirecting] = useState(false)
  // Trwa wgrywanie zdjęć (R5, D8): „Zapisz” czeka do jego końca, żeby nie zgubić niewgranych.
  const [uploadingImages, setUploadingImages] = useState(false)
  const slugEdited = useRef(product !== undefined)
  // Zapisane warianty zawsze stoją przed dodanymi na stronie, więc o zapisanym wariancie mówi sam indeks.
  const savedVariantCount = product?.variants.length ?? 0
  const form = useForm<ProductFormInput>({
    resolver: zodResolver(productFormSchema, undefined, { raw: true }),
    mode: "onTouched",
    defaultValues: product
      ? savedValues(product)
      : {
          name: "",
          slug: "",
          categoryId: "",
          brand: "",
          description: "",
          isActive: true,
          images: [],
          variants: [blankVariant(undefined)],
        },
  })
  const categoryId = useWatch({ control: form.control, name: "categoryId" })
  const slug = categories.find((c) => c.id === categoryId)?.slug
  const type = slug ? CATEGORY_SLUG_TO_TYPE[slug] : undefined
  const fields = attributeFields(type)

  function followName(event: FormEvent<HTMLInputElement>) {
    if (slugEdited.current) return
    form.setValue("slug", slugify(event.currentTarget.value), {
      shouldValidate: form.getFieldState("slug").error !== undefined,
    })
  }

  async function onSubmit(values: ProductFormInput) {
    try {
      const result = product
        ? await updateProductAction(product.id, values)
        : await createProductAction(values)
      if (result.status === "success") {
        if (product) {
          // Po edycji zostajemy na stronie (D13): formularz trzyma zapisane wartości.
          toast.success(t("admin.products.form.saved"))
          return
        }
        toast.success(t("admin.products.form.created"))
        setRedirecting(true)
        router.push(buildAdminProductHref(result.data.id, listHref))
        return
      }

      const { error } = result
      const fieldErrors = error.fieldErrors ?? []
      if (fieldErrors.length > 0) {
        for (const fieldError of fieldErrors) {
          // Błąd walidacji niesie gotowy komunikat Zoda, błąd biznesowy (zajęty slug lub SKU) tylko kod.
          form.setError(fieldError.path.join(".") as Path<ProductFormInput>, {
            message:
              error.type === "business"
                ? translate(`errors.${fieldError.code}`, fieldError.params)
                : fieldError.message,
          })
        }
        return
      }
      if (error.type === "server") {
        toast.error(translate(error.message), {
          description: error.traceId
            ? t("admin.products.form.traceId", { traceId: error.traceId })
            : undefined,
        })
      } else {
        toast.error(translate(error.message, error.params))
      }
    } catch {
      toast.error(t("errors.unexpected"))
    }
  }

  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="flex max-w-3xl flex-col gap-6"
      >
        <FormTextInput<ProductFormInput>
          name="name"
          label={t("admin.products.form.name")}
          required
          autoComplete="off"
          onInput={followName}
        />
        <FormTextInput<ProductFormInput>
          name="slug"
          label={t("admin.products.form.slug")}
          description={t("admin.products.form.slugDescription")}
          required
          autoComplete="off"
          onInput={() => {
            slugEdited.current = true
          }}
          errorMessages={{ invalid_format: t("admin.products.form.errors.slug") }}
        />
        <CategoryField categories={categories} />
        <FormTextInput<ProductFormInput>
          name="brand"
          label={t("admin.products.form.brand")}
          autoComplete="off"
        />
        <FormTextarea<ProductFormInput>
          name="description"
          label={t("admin.products.form.description")}
          required
          rows={6}
        />
        <FormCheckbox<ProductFormInput> name="isActive" label={t("admin.products.form.isActive")} />

        <AdminProductImagesField
          saved={product?.images ?? []}
          onUploadingChange={setUploadingImages}
        />

        <section aria-labelledby="admin-product-variants-title" className="space-y-4">
          <h2 id="admin-product-variants-title" className="text-xl font-semibold leading-7">
            {t("admin.products.form.variants")}
          </h2>
          <FormFieldArray<ProductFormInput>
            name="variants"
            emptyValue={
              blankVariant(type) as FieldArray<ProductFormInput, ArrayPath<ProductFormInput>>
            }
            isRemovable={(index) => index >= savedVariantCount}
            addLabel={t("admin.products.form.addVariant")}
            removeLabel={(index) => t("admin.products.form.removeVariant", { n: index + 1 })}
            errorMessages={{ too_small: t("admin.products.form.errors.variantsMin") }}
          >
            {(index) => <VariantFields index={index} fields={fields} />}
          </FormFieldArray>
        </section>

        <FormSubmitButton
          label={t("admin.products.form.submit")}
          submittingLabel={
            uploadingImages ? t("admin.products.form.submit") : t("admin.products.form.submitting")
          }
          pending={redirecting || uploadingImages}
          className="self-start"
        />
      </form>
    </FormProvider>
  )
}
