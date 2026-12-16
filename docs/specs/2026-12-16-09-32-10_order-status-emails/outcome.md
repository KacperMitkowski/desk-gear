# Outcome: Maile do klienta przy zmianie statusu zamówienia na SHIPPED i DELIVERED

Issue: #74

## Summary

Delivered: R1 i R2 (mail do klienta po zmianie statusu przez admina na SHIPPED i DELIVERED, wysyłany przez `after()` po zapisie, R4), R3 (żadna inna zmiana statusu nie wysyła maila), R5-R7 (błędy logowane i raportowane bez wpływu na status, brak Resend tylko console.info, odbiorca z zamówienia), R8-R12 (szablon z produktami i adresem bez cen, przycisk tylko dla zamówienia z kontem, teksty w `orders.statusEmail.*`, wspólne napisy z potwierdzenia), R13 (dokumentacja).
Not delivered: none
Spec drift: none
Next: nothing. Uwaga: testy nie były uruchamiane w tym przebiegu (facts: tests SKIP).

## Tasks

- T1 - Udostępnij komponent Address maila z potwierdzeniem: done 90b35e6
- T2 - Wysyłaj mail o wysyłce i doręczeniu zamówienia: done a1d7a94
- T3 - Wysyłaj mail o statusie po zmianie przez admina: done 9117af9

## Notes

### T2

- decision | how to read an order by id (the action knows only the id) | added `findOrderById` to the repository; it and `findOrderByNumber` now share one private `findOrderView(where)`, so the select and mapping exist once
- decision | new i18n keys | `orders.statusEmail.{shipped,delivered}.{subject,preview,heading,sentence}`; shared labels reuse `orders.confirmationEmail.*`
- decision | red run | task has only the integration seam (no unit/composite test), so no red run was made
- review | Critical by kind | Test 1
- decision | fix T2-1: where the four branch decisions are proven | new unit test features/orders/services/order-status-email.service.test.ts (outside Files, needed by the finding); the template module is partially mocked (real orderStatusEmailKey, mocked OrderStatusEmail) so the R9 branch is read from the orderUrl it receives

### T3

- decision | red run | task has only the integration seam (no unit/composite test), so no red run was made
- decision | how the seam test proves the email | `next/server` `after` collects callbacks and `sendOrderStatusEmail` is mocked at its module (Resend boundary is covered by order-status-email tests); the test runs the callback to prove id + status args
