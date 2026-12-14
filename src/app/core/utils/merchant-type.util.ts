import type { MerchantCategoryType } from '../models/merchant-category-config.model';

export const MERCHANT_CATEGORY_TYPES: readonly MerchantCategoryType[] = [
  'OLD_REGIONAL',
  'REGIONAL',
  'NATIONAL',
  'GLOBAL',
] as const;

/** Admin UI labels (match member FE integration doc). */
export const MERCHANT_CATEGORY_TYPE_LABELS: Record<MerchantCategoryType, string> = {
  OLD_REGIONAL: 'Old Regional Merchant',
  REGIONAL: 'New Regional Merchant',
  NATIONAL: 'National Merchant',
  GLOBAL: 'Global Merchant',
};

export function isMerchantCategoryType(value: string | null | undefined): value is MerchantCategoryType {
  return (
    value === 'OLD_REGIONAL' ||
    value === 'REGIONAL' ||
    value === 'NATIONAL' ||
    value === 'GLOBAL'
  );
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
  if (isMerchantCategoryType(type)) {
    return getMerchantCategoryTypeLabel(type);
  }
  const legacy: Record<string, string> = {
    PICKUP_POINT: 'Pickup Point',
    DELIVERY_PARTNER: 'Delivery Partner',
  };
  return legacy[type] ?? type;
}