# Admin FE — Unpaid merchant sell list

Admin category-config screens load and save the old-price merchant product list with a restock quantity on each product.

Merchant-app screens are out of scope for this note.

## Screens

- List: `/admin/merchants/category-config`
- Edit: `/admin/merchants/category-config/:type` where `:type` is `REGIONAL`, `NATIONAL`, or `GLOBAL`

Each type has two product editors:

1. Current catalogue — existing `onboardingItems` editor
2. Old-price merchant products — add, remove, and quantity

The picker offers saved current-catalogue products for that type. `GET /admin/products?status=ACTIVE&limit=500` supplies names and SKUs.

## Load

`GET /admin/merchant-category-config`

Each row includes:

- `unpaidSellableItems`: `{ productId, quantity, productName }[] | null`
- `unpaidSellableProducts`: same products, used for names when a saved product is outside the current catalogue
- `unpaidSellableProductIds`: older payloads only; used when `unpaidSellableItems` is absent

Rules:

| GET value | UI state |
| --- | --- |
| `unpaidSellableItems: null` (or missing, with no legacy ids) | Unset. Empty editor with **Add product**. Not the same as “sell nothing”. |
| `unpaidSellableItems: []` | Empty list. Old-price merchants currently have no products. Keep **Add product**. |
| Non-empty `unpaidSellableItems` | Configured. Show each product and quantity. |
| `quantity: null` | Legacy saved row. Admin must enter a positive integer before the next save. |

If a saved product is missing from current `onboardingItems`, still show it from `unpaidSellableProducts` and mark it **Outside current catalogue**.

Do not copy the current catalogue quantity onto a newly added product unless the admin chooses that amount.

## Save

`PUT /admin/merchant-category-config/:type`

Body still requires current `deliveryCommissionPct` and `productCommissionPct`. Save sell list and Clear sell list send those current commission values.

Send `unpaidSellableItems` as `{ productId, quantity }[]`. Do not send `unpaidSellableProductIds`.

| Send | Result |
| --- | --- |
| Omit `unpaidSellableItems` | Saved list stays as it is |
| Array, including `[]` | Replaces the saved list with the full current editor contents |
| `null` | Clears the list. UI returns to unset. |

Each `quantity` must be a positive integer. After save, the UI reloads `GET /admin/merchant-category-config`.

## List summary

The category-config list reads `unpaidSellableItems` and shows unset, empty, or configured. Configured rows include quantity. Legacy `quantity: null` is shown as quantity needed.
