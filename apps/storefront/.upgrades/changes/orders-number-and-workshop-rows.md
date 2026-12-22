---
type: minor
areas: [account, orders]
---

# Order number and workshop rows

## Intent

Give each purchase a number the customer can recognize, and put every notice in the row of the workshop it belongs to (ECOMM-247).

## Invariants

- The number comes from `activeCustomerOrderIndex`. The storefront never computes it from the page position.
- A purchase belongs to the group of each of its workshops, so the group counts can add up to more than the total.
- The rejected receipt is announced in the row of its workshop, never for the whole order.
- Hover text is also available with the keyboard, and stays visible on touch screens.

## Integration guidance

- The server must expose `activeCustomerOrderIndex` and `logo` in `MarketplaceWorkshopProgress`.
- `useWorkshopReservations` replaces `ReservationCountdown` in the order detail and also fires the paid notice. Do not render both there.
- `buttonVariants` does not merge classes; wrap it in `cn` to override its radius.

## Verification

- `node --test tests/account/ecomm247.test.mjs`
- Open an order with one paid workshop and one that rejected the receipt: only the second row has the alert icon.
