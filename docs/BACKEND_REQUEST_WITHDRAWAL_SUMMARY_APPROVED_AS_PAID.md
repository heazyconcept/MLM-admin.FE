# Backend request: Withdrawal summary — count APPROVED as paid

**Context:** Admin `GET /admin/withdrawals` returns `summary.pendingByCurrency` and `summary.paidByCurrency`. Production data has many rows in **`APPROVED`** with **`paidByCurrency.NGN: 0`**, while **`pendingByCurrency`** includes those amounts. Operations treat **Approve** as “bank payout done” (legacy workflow). **Mark paid** is often not used.

**Example (2026-11-30):** 18 withdrawals, all visible rows `APPROVED`, `pendingByCurrency.NGN` ≈ 4,869,702.1, `paidByCurrency.NGN` = 0.

---

## Requested behaviour

| Summary field | Include statuses | Bank amount |
|---------------|------------------|-------------|
| **`paidByCurrency`** | `APPROVED`, `PAID` | `netAmount`, fallback `amount` when `netAmount` / `feeAmount` null (pre-charge rows) |
| **`pendingByCurrency`** | `PENDING`, `PROCESSING` only | Same sum rule |

`REJECTED` excluded from both.

Optional: on **approve**, set status to `PAID` instead of `APPROVED` if product wants a single terminal state (breaking change for admin UI that shows Mark paid after Approved).

---

## Acceptance

1. Filtered list where every row is `APPROVED` → `paidByCurrency` matches sum of bank amounts; `pendingByCurrency` is 0 (unless PENDING/PROCESSING rows exist).
2. Row with `status: PAID` still counts in `paidByCurrency`.
3. Filters (user, wallet type, dates, search, status) apply to **both** summary totals and `total`, across all pages (unchanged).

---

## Frontend

Admin FE displays API `summary` as-is ([`withdrawals-list.component.html`](../src/app/features/withdrawals/list/withdrawals-list.component.html)). No correct client-side fix without full-list aggregation. Update member doc when API ships: [frontend-integration-cashout-charges.md](../../MLM-User.FE/mlm-user.fe/docs/frontend-integration-cashout-charges.md).