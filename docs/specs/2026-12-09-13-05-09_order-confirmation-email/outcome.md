# Outcome: Order confirmation email

Issue: #50

## Summary

Delivered: after a successful order (guest or logged-in) the customer gets one Polish confirmation email through Resend, sent after the action responds via `after()` (R1, R2); subject, content, conditional "Faktura" block and "Zobacz zamówienie" link, no images (R3-R7); a missing order is logged and skipped (R8); with Resend unconfigured the send is skipped with a non-production log (R9); a send failure is logged and not rethrown, so the order still succeeds (R10). R11 was in the plan and is counted done by the facts (2/2 tasks done, tests PASS).
Not delivered: none
Spec drift: none
Next: nothing. Minor: T2 had no red run (integration tests only, judged by reading). Five integration tests (admin-dashboard, cart-update) failed once on remote DB latency or connection drops, outside the diff, and passed on rerun.

## Tasks

- T1 - Add sendOrderConfirmation with the order confirmation email: done 00c8162
- T2 - Send the confirmation email after placing an order: done b970848

## Notes

### T1

- decision | summary lines wording of R4 ("Produkty", "Kurier 0,00 zł", "Razem") | each line is one text "{label} {amount}" ("Produkty 249,00 zł", "Kurier 0,00 zł", "Razem 249,00 zł"), keys under orders.confirmationEmail; the shipping label comes from orders.details.shippingMethods.
- decision | where the lookup error is handled | sendOrderConfirmation wraps the order lookup too in the R10 try/catch, so it never rejects (it runs inside after() in T2).

### T2

- Minor | - | No red run: the red log blocked/T2.md.red.log does not exist; the tests of the diff are integration tests only and were judged by reading against features/orders/actions/place-order.action.ts:51 `after(() => sendOrderConfirmation(orderNumber))`

### Close

- decision | log number of this fix round, blocked/test-fix.md.1.log already held the tests-1 round's rerun cited above | wrote this round's run to blocked/test-fix.md.2.log so the earlier log is kept
