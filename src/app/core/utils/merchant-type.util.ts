import type { MerchantCategoryType } from '../models/merchant-category-config.model';

export const MERCHANT_CATEGORY_TYPES: readonly MerchantCategoryType[] = [
  'REGIONAL',
  'NATIONAL',
  'GLOBAL',
] as const;

export const LEGACY_MERCHANT_CATEGORY_OLD_REGIONAL = 'OLD_REGIONAL';

/** Admin UI labels (match member FE integration docs). */
export const MERCHANT_CATEGORY_TYPE_LABELS: Record<MerchantCategoryType, string> = {
  REGIONAL: 'Regional Merchant',
  NATIONAL: 'National Merchant',
  GLOBAL: 'Global Merchant',
};

export function normalizeMerchantCategoryType(
  value: string | null | undefined,
): MerchantCategoryType | null {
  if (!value) return null;
  if (value === LEGACY_MERCHANT_CATEGORY_OLD_REGIONAL) return 'REGIONAL';
  return isMerchantCategoryType(value) ? value : null;
}

export function isMerchantCategoryType(
  value: string | null | undefined,
): value is MerchantCategoryType {
  return value === 'REGIONAL' || value === 'NATIONAL' || value === 'GLOBAL';
}

export function getMerchantCategoryTypeLabel(type: MerchantCategoryType): string {
  return MERCHANT_CATEGORY_TYPE_LABELS[type] ?? type;
}

/** Merchant record `type` from API (includes legacy pickup types). */
export type AdminMerchantRecordType =
  | 'PICKUP_POINT'
  | 'DELIVERY_PARTNER'
  | MerchantCategoryType;

export function getAdminMerchantTypeLabel(type: string | null | undefined): string {
  if (!type) return '—';
  const normalized = normalizeMerchantCategoryType(type);
  if (normalized) {
    return getMerchantCategoryTypeLabel(normalized);
  }
  const legacy: Record<string, string> = {
    PICKUP_POINT: 'Pickup Point',
    DELIVERY_PARTNER: 'Delivery Partner',
  };
  return legacy[type] ?? type;
}