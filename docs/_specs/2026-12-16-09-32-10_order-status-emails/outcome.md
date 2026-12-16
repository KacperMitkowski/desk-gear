# Outcome: Maile do klienta przy zmianie statusu zamówienia na SHIPPED i DELIVERED

Issue: #74

## Tasks

- T1 - Udostępnij komponent Address maila z potwierdzeniem: done 90b35e6
- T2 - Wysyłaj mail o wysyłce i doręczeniu zamówienia: done
- T3 - Wysyłaj mail o statusie po zmianie przez admina: todo

## Notes

### T2

- decision | how to read an order by id (the action knows only the id) | added `findOrderById` to the repository; it and `findOrderByNumber` now share one private `findOrderView(where)`, so the select and mapping exist once
- decision | new i18n keys | `orders.statusEmail.{shipped,delivered}.{subject,preview,heading,sentence}`; shared labels reuse `orders.confirmationEmail.*`
- decision | red run | task has only the integration seam (no unit/composite test), so no red run was made
- review | Critical by kind | Test 1
- decision | fix T2-1: where the four branch decisions are proven | new unit test features/orders/services/order-status-email.service.test.ts (outside Files, needed by the finding); the template module is partially mocked (real orderStatusEmailKey, mocked OrderStatusEmail) so the R9 branch is read from the orderUrl it receives
