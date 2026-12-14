# Stripe webhook answers 500 on unexpected errors so Stripe retries

Status: accepted (2026-12-14)

Stripe events are the only automatic way an order becomes paid or cancelled, so an event lost to a transient failure would leave a paid order pending with its stock reserved. The webhook answers 500 on any unexpected error, after reporting it, and relies on Stripe redelivering the event; it answers 200 only when the event was handled or deliberately skipped.

Rejected: always answer 200 and only report the error - Stripe would never redeliver, and every failed event would need someone to find it and fix the order by hand.

Consequences: an event can arrive more than once, so every handled event type must be idempotent, which the processed-event table written in the same transaction as the status change provides; a missing webhook secret also answers 500, so Stripe keeps retrying until the configuration is fixed.
