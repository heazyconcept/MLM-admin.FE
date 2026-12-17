# Admin FE — Cashout charge and withdrawal queue

Member-facing spec (policy, confirm flow, charge math): [MLM-User.FE/mlm-user.fe/docs/frontend-integration-cashout-charges.md](../../MLM-User.FE/mlm-user.fe/docs/frontend-integration-cashout-charges.md)

## Admin list (`GET /admin/withdrawals`)

- Row columns: wallet `amount`, `feeAmount` (omit when null), bank payout `netAmount` (fallback `amount` when null).
- **`summary.pendingByCurrency`**: bank payout totals for `PENDING`, `PROCESSING`, and `APPROVED` — separate `NGN` and `USD`.
- **`summary.paidByCurrency`**: bank payout totals for `PAID` — separate `NGN` and `USD`.
- Totals use `netAmount` with `amount` fallback; respect list filters across all pages (not only the current page). `total` row count respects the status filter; pagination applies to `data` only.

## Actions

- **Approve**: wallet debited full `amount`; confirm copy should show wallet debit, fee when present, and bank payout.
- **Mark paid**: transfer sent for **bank amount** (`netPayout`), not wallet `amount`.
- Voucher gate is **not** re-checked on approve (see member integration doc).

Profit reporting: `CASHOUT_FEE` — [frontend-integration-admin-profit-reports.md](../../MLM-User.FE/mlm-user.fe/docs/frontend-integration-admin-profit-reports.md) (member docs path).