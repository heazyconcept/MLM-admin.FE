# Admin FE — Regional fee catch-up

Member-facing spec: [MLM-User.FE/mlm-user.fe/docs/frontend-integration-regional-fee-catch-up.md](../../MLM-User.FE/mlm-user.fe/docs/frontend-integration-regional-fee-catch-up.md)

## Admin catalogue

- `GET /admin/merchant-category-config` returns **REGIONAL**, **NATIONAL**, and **GLOBAL** only.
- Do **not** show an Old Regional configuration card or `PUT .../OLD_REGIONAL`.
- Edit the **Regional** row for the current Regional fee and `onboardingItems`.
- Merchant list / stock filters: three tier labels only; display legacy `OLD_REGIONAL` from API as Regional if it still appears during migration.