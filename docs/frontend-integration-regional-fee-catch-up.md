# Admin FE — Merchant fee catch-up

Member-facing spec: [MLM-User.FE/mlm-user.fe/docs/frontend-integration-regional-fee-catch-up.md](../../MLM-User.FE/mlm-user.fe/docs/frontend-integration-regional-fee-catch-up.md)

## Admin catalogue

- `GET /admin/merchant-category-config` and member `GET /merchants/category-config` return **REGIONAL**, **NATIONAL**, and **GLOBAL** only.
- Do **not** show an Old Regional configuration card or `PUT .../OLD_REGIONAL`.
- Edit each tier row for that type’s registration fee and `onboardingItems` — the catalogue a merchant of that type receives after their payment matches the configured fee.

Saving a larger product list creates allocations only for **active merchants of that type who have already paid its current fee**. Merchants who paid less keep the package from their approval until they pay the difference on the member app (`packageBalance` on upgrade-options).

When the catalogue changes for merchants who have **not** paid the current fee: catalogue products and extra quantities already given to them may be **taken back**, and products that were not in their approval package are removed from what they can sell. Paying the fee difference restores the current list for their type.

## Admin UI

- Merchant list / stock filters: three tier labels only; display legacy `OLD_REGIONAL` from API as Regional if it still appears during migration.
- Category config list and edit screens explain per-tier catalogue rules (see member doc link above).