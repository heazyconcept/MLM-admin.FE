export type MerchantCategoryType = 'REGIONAL' | 'NATIONAL' | 'GLOBAL';

export interface OnboardingItem {
  productId: string;
  quantity: number;
  productName?: string;
}

export interface UnpaidSellableProduct {
  productId: string;
  productName: string;
}

export interface MerchantCategoryConfig {
  id: string;
  merchantType: MerchantCategoryType;
  deliveryCommissionPct: number;
  productCommissionPct: number;
  registrationFeeUsd: number | null;
  registrationFeeNGN: number | null;
  registrationPV: number | null;
  onboardingProductId: string | null;
  onboardingQuantity: number | null;
  onboardingItems: OnboardingItem[];
  unpaidSellableProductIds?: string[] | null;
  unpaidSellableProducts?: UnpaidSellableProduct[] | null;
}

export interface UpdateMerchantCategoryConfigBody {
  deliveryCommissionPct: number;
  productCommissionPct: number;
  registrationFeeNGN?: number | null;
  registrationPV?: number | null;
  onboardingItems?: OnboardingItem[] | null;
  onboardingProductId?: string | null;
  onboardingQuantity?: number | null;
  unpaidSellableProductIds?: string[] | null;
}

export interface UpdateMerchantCategoryConfigResult {
  message: string;
  merchantsUpdated?: number;
  allocationsCreated?: number;
  catalogueDeactivated?: number;
  catalogueReactivated?: number;
}