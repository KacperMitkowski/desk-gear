import { unstable_rethrow } from "next/navigation"
import * as z from "zod"

import { AppError } from "@/lib/errors/app-error"
import { reportError } from "@/lib/observability/report-error"
import { extractParams } from "@/lib/validation/extract-params"

import type { ActionResult, ApiErrorResponse } from "./action-result"

// Opakowuje logikę Server Action i mapuje wyjątki na ustrukturyzowany ActionResult:
// ZodError → validation, AppError → auth/business, cokolwiek innego → server (z traceId).
// Sygnały Next.js (notFound(), redirect()) przechodzą dalej bez mapowania, żeby obsłużył je framework.
export async function toActionResult<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn()
    return { status: "success", data }
  } catch (err) {
    unstable_rethrow(err)
    if (err instanceof z.ZodError) {
      return {
        status: "error",
        error: {
          type: "validation",
          message: "errors.validation.failed",
          fieldErrors: err.issues.map((issue) => ({
            code: issue.code,
            message: issue.message,
            params: extractParams(issue),
            path: issue.path as (string | number)[],
          })),
        },
      }
    }

    if (err instanceof AppError) {
      const type: ApiErrorResponse["type"] =
        err.code === "UNAUTHORIZED" ||
        err.code === "FORBIDDEN" ||
        err.code === "INVALID_CREDENTIALS"
          ? "auth"
          : "business"
      return {
        status: "error",
        error: {
          type,
          message: `errors.${err.code}`,
          // params tylko dla błędu bez pola, który je niesie — pusty obiekt nie zmienia kształtu odpowiedzi.
          params: !err.field && Object.keys(err.params).length > 0 ? err.params : undefined,
          fieldErrors: err.field
            ? [{ code: err.code, message: err.message, params: err.params, path: [err.field] }]
            : undefined,
        },
      }
    }

    const traceId = crypto.randomUUID()
    console.error("[Server Action]", { traceId, err })
    await reportError(err, { traceId })
    return {
      status: "error",
      error: {
        type: "server",
        message: "errors.unexpected",
        traceId,
      },
    }
  }
}
