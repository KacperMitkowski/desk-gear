-- CreateTable
CREATE TABLE "ProcessedStripeEvent" (
    "stripe_event_id" TEXT NOT NULL,
    "processed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessedStripeEvent_pkey" PRIMARY KEY ("stripe_event_id")
);
