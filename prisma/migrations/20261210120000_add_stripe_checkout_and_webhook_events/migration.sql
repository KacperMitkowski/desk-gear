-- #73: Stripe Checkout Session + osobna tabela zdarzeń webhooka (idempotencja po stripeEventId).
CREATE TABLE "stripe_checkout_session" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "session_id" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripe_checkout_session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "stripe_webhook_event" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "stripe_event_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "received_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stripe_webhook_event_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "stripe_checkout_session_order_id_key" ON "stripe_checkout_session"("order_id");
CREATE UNIQUE INDEX "stripe_checkout_session_session_id_key" ON "stripe_checkout_session"("session_id");
CREATE UNIQUE INDEX "stripe_webhook_event_stripe_event_id_key" ON "stripe_webhook_event"("stripe_event_id");

ALTER TABLE "stripe_checkout_session" ADD CONSTRAINT "stripe_checkout_session_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
