---
"@bringweb3/chrome-extension-kit": minor
---

Read the amounts of a purchase the user activated cashback on, so Bring can check that the store reports it in full. Only at the stores Bring turns this on for, and only after an activation: the kit reads the order number and the subtotal, shipping, tax, fees and total on the store's last checkout page and confirmation page, and sends them once the payment is completed. No names, addresses, emails or page text. Until then the amounts are kept in the extension's storage; without a purchase they expire 2 hours after the activation, and the next page load deletes them. `PORTAL_ACTIVATE` now passes the portal's `followups` on, like the popup's `ACTIVATE`. Nothing to set in the extension.
