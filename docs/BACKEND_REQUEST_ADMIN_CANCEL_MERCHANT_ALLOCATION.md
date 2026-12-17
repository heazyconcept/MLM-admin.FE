# Backend request: cancel pending merchant allocation (admin)

## Context

On **Admin → Merchant detail → Stock Allocations**, operations need to **cancel PENDING** rows (onboarding `CATEGORY`, `ADMIN_REFILL`, etc.) without dispatching. This clears clutter when many pending allocations were created by mistake or refill tests.

Member FE is unchanged; admin UI calls the endpoint below.

## Endpoint

| | |
|--|--|
| **Method** | `POST` |
| **Path** | `/admin/merchants/{merchantId}/allocations/{allocationId}/cancel` |
| **Auth** | Admin bearer; permission aligned with `merchants.dispatch_stock` (or dedicated `merchants.cancel_allocation`) |

### Request body (optional)

```json
{
  "reason": "Duplicate onboarding row — not shipping"
}
```

Stored on the allocation as `cancelReason`; set `cancelledByAdminId`, `cancelledAt`.

### Response (200)

```json
{
  "message": "Allocation cancelled."
}
```

## Business rules

1. Allocation must belong to `merchantId`.
2. **`status` must be `PENDING` only** — reject if already `DISPATCHED`, `IN_TRANSIT`, `DELIVERED`, `RECEIVED`, `ACCEPTED`, or `CANCELLED`.
3. **Handover:** reject if `handoverStatus` is in the same blocking set used for dispatch: `REQUESTED`, `SUPPLIER_APPROVED`, `ADMIN_APPROVED`, `READY_FOR_PICKUP`.
4. **Admin pool:** do **not** decrement `adminPoolQuantity` (nothing was dispatched).
5. Set `status: CANCELLED`.
6. Applies to allocations listed on `GET /admin/merchants/{merchantId}/allocations` regardless of `source` (`CATEGORY`, `ADMIN_REFILL`, `MERCHANT_REQUEST`, `DISPUTE_REMAINDER`).

Optional consolidation: implement the same logic behind existing `POST /admin/merchants/stock-requests/{id}/reject` for `MERCHANT_REQUEST` rows.

## List API

`GET /admin/merchants/{merchantId}/allocations` continues to return cancelled rows. Admin FE hides `CANCELLED` by default with a “Show cancelled” toggle.

## Member visibility

After cancel, the merchant should not treat the row as an open allocation on `GET /merchants/me/allocations` (filter server-side or return `CANCELLED` with no actions — match existing member behaviour for rejected top-ups).

## Errors

| Status | When |
|--------|------|
| 400 | Not pending, handover blocking, wrong merchant |
| 404 | Unknown `allocationId` |

## Acceptance criteria

- [ ] Cancel PENDING onboarding allocation → `CANCELLED`, admin pool unchanged.
- [ ] Dispatch after cancel → 400 on cancelled id.
- [ ] Cancel while handover blocking → 400.
- [ ] `GET` list includes cancelled row with `cancelReason` when provided.

## Admin FE

[`merchant-allocation.service.ts`](../src/app/features/merchants/services/merchant-allocation.service.ts) — `cancelAllocation()`; merchant detail **Cancel** button next to **Dispatch**.