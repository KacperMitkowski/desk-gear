import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type CheckoutStep = 1 | 2 | 3

const STEPS = [
  { step: 1, labelKey: "checkout.steps.contact" },
  { step: 2, labelKey: "checkout.steps.address" },
  { step: 3, labelKey: "checkout.steps.summary" },
] as const satisfies ReadonlyArray<{ step: CheckoutStep; labelKey: string }>

// Pasek kroków kasy (R7): ukończone kroki to przyciski powrotu, bieżący ma aria-current="step", przyszłe to zwykły tekst.
export function CheckoutStepBar({
  currentStep,
  onSelectStep,
}: {
  currentStep: CheckoutStep
  onSelectStep: (step: CheckoutStep) => void
}) {
  const t = useTranslations()
  return (
    <nav aria-label={t("checkout.stepBar.label")}>
      <ol className="flex items-center justify-between gap-2">
        {STEPS.map(({ step, labelKey }) => {
          const isCurrent = step === currentStep
          const isCompleted = step < currentStep
          const content = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                  isCurrent && "border-primary bg-primary text-primary-foreground",
                  isCompleted && "border-primary text-foreground",
                  !isCurrent && !isCompleted && "border-border text-muted-foreground",
                )}
              >
                {step}
              </span>
              <span>{t(labelKey)}</span>
            </>
          )

          return (
            <li
              key={step}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex min-w-0 items-center gap-2 text-sm",
                isCurrent ? "font-semibold text-foreground" : "font-medium",
                !isCurrent && !isCompleted && "text-muted-foreground",
              )}
            >
              {isCompleted ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="gap-2 px-1"
                  onClick={() => onSelectStep(step)}
                >
                  {content}
                </Button>
              ) : (
                content
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
