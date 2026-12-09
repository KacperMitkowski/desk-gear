# Outcome: Order confirmation email

Issue: #50

## Tasks

- T1 - Add sendOrderConfirmation with the order confirmation email: done
- T2 - Send the confirmation email after placing an order: todo

## Notes

### T1

- decision | summary lines wording of R4 ("Produkty", "Kurier 0,00 zł", "Razem") | each line is one text "{label} {amount}" ("Produkty 249,00 zł", "Kurier 0,00 zł", "Razem 249,00 zł"), keys under orders.confirmationEmail; the shipping label comes from orders.details.shippingMethods.
- decision | where the lookup error is handled | sendOrderConfirmation wraps the order lookup too in the R10 try/catch, so it never rejects (it runs inside after() in T2).
