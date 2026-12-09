# Order confirmation email

An email confirming each placed order, sent through Resend (issue #50).

## Goal

After placing an order, the customer (guest or logged-in) gets no confirmation except the thank-you page, so they keep no record of what they ordered, for how much and where it ships. Issue #50 asks for an order confirmation email sent through Resend, in scope of Phase 2 (ARCHITECTURE.md §16). Today the only email the shop sends is the password reset.

## Requirements

- R1: After an order is placed successfully, by a guest or a logged-in customer, exactly one confirmation email is sent to the order's email address (the address entered in the checkout form).
- R2: Sending the email does not delay the thank-you page: the send runs after the order placement has responded.
- R3: The subject is "Potwierdzenie zamówienia {numer}" (e.g. "Potwierdzenie zamówienia DG-2026-000123").
- R4: The email content, top to bottom:
  - heading "Dziękujemy za zamówienie";
  - order number and placement date in Europe/Warsaw, formatted "dd.MM.yyyy, HH:mm";
  - items, each with product name, variant attributes, quantity, unit price and line value (unit price × quantity);
  - amounts "Produkty", "Kurier 0,00 zł" and "Razem", money formatted as e.g. "249,00 zł";
  - shipping address;
  - the "Faktura" block (R5);
  - the "Zobacz zamówienie" button (R6).
- R5: The "Faktura" block, with NIP and billing address, appears only when the order has an invoice.
- R6: The "Zobacz zamówienie" button appears only for an order placed with an account, linking to the absolute URL of that order's page in the customer account (`{AUTH_URL}/account/orders/{numer}`). A guest order's email has no link.
- R7: The email shows no product images; each item is text only.
- R8: When the placed order cannot be found by its number, an error is logged with the `[order-confirmation]` tag and the order number, and no email is sent.
- R9: When Resend is not configured (API key or sender missing), no email is sent; outside production a `console.info("[order-confirmation] ...")` message logs the order number and the recipient address, as the password reset does.
- R10: A send failure is logged with `console.error("[order-confirmation] Nie udało się wysłać maila", { orderNumber, error })` and not rethrown; the order stays saved and the order placement still returns success with the thank-you URL.
- R11: The CI workflow comment stating that e2e never calls Resend is corrected: every e2e order now calls the Resend API with the placeholder key and gets a 401, which is logged.

## Out of scope

- Status change emails (shipped, delivered).
- A queue and send retries.
- A separate plain-text version of the email beyond what Resend generates.
- Resending the confirmation from the admin panel.
- Product images in the email.

## Must not change

- The password reset email.
- The existing email sending function.
- The order placement transaction (`placeOrder`).
- The thank-you page.
- The response of the order placement action (`placeOrderAction`).

## Decisions

- D1: The order placement action, after a successful `placeOrder`, schedules the send with `after()` from `next/server`, so it runs after the action's response (R2); `after()` is supported in Server Functions in Next.js 16 and is new to the project. Rejected: awaiting the send inside the action in try/catch like the password reset, because it delays the response and in CI e2e every order would wait for a Resend API error.
- D2: A new service function `sendOrderConfirmation(orderNumber)` loads the order by its number, renders the template and sends it with the existing email sending function; `placeOrder` stays unchanged. Rejected: extending `placeOrder`'s result with the email data, to keep `placeOrder` and its callers unchanged.
- D3: Subject as in R3. Rejected: "DeskGear: potwierdzenie zamówienia {numer}".
- D4: Content as in R4, including line values and the "Faktura" block. Rejected: without line values (as the order details page shows it) and without the invoice block.
- D5: No product images (R7). Rejected: a 64x64 px thumbnail of the first product image, because images live in the public folder and would need absolute URLs that do not load from localhost.
- D6: Without Resend configured the skip is logged outside production (R9). Rejected: skipping silently.
- D7: CI e2e keeps its placeholder Resend API key (needed because a production build requires the key and sender pair), so e2e orders call the real Resend API and get a logged 401, harmless because the send runs after the response (D1). Rejected: a new env flag disabling email sending in e2e.
- D8: One part, one PR; no split into phases.

## Constraints

- The template is a new React Email component in the same style as the password reset email (inline styles), with Polish texts through `t()`.
- Dates and money use the project's existing formatters (the same date-time and money formatting used elsewhere in the shop).
- Variant attribute text uses the same formatting as the cart and orders (assumed to fit the email too).
- No line total exists anywhere today; the line value in R4 is new.

## Tests

Integration tests with Resend mocked by MSW, as in the existing password reset request integration test (env mocked with overrides, MSW request events observed). The service function is tested for recipient and subject, body content (R4), the conditional "Faktura" block and link (R5, R6), no request without the key (R9) and a logged, not thrown Resend error (R10). The order placement action is tested with `after()` mocked to run its callback immediately: with a Resend error (500) the order is saved and the action returns success. Rejected: an extra e2e test of checkout with sending enabled.
