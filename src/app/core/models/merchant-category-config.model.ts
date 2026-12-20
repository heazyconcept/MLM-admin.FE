export type MerchantCategoryType = 'REGIONAL' | 'NATIONAL' | 'GLOBAL';

export interface OnboardingItem {
  productId: string;
  quantity: number;
  productName?: string;
}

export interface UnpaidSellableProduct {
  productId: string;
  productName: string;
  quantity?: number | null;
}

export interface UnpaidSellableItem {
  productId: string;
  quantity: number | null;
  productName?: string;
}

export interface UnpaidSellableItemWrite {
  productId: string;
  quantity: number;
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
  unpaidSellableItems?: UnpaidSellableItem[] | null;
  /** Older GET payloads only. Prefer `unpaidSellableItems`. */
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
  unpaidSellableItems?: UnpaidSellableItemWrite[] | null;
}

export interface UpdateMerchantCategoryConfigResult {
  message: string;
  merchantsUpdated?: number;
  allocationsCreated?: number;
  catalogueDeactivated?: number;
  catalogueReactivated?: number;
}

type MerchantCategoryConfigPayload = MerchantCategoryConfig & {
  type?: MerchantCategoryType;
};

function productNameById(
  products: UnpaidSellableProduct[] | null | undefined,
): Map<string, UnpaidSellableProduct> {
  return new Map((products ?? []).map((product) => [product.productId, product]));
}

function normalizeQuantity(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const quantity = Number(value);
  return Number.isFinite(quantity) ? quantity : null;
}

function normalizeUnpaidSellableItem(
  item: Partial<UnpaidSellableItem> | null | undefined,
  products: Map<string, UnpaidSellableProduct>,
): UnpaidSellableItem | null {
  const productId = item?.productId?.trim();
  if (!productId) {
    return null;
  }
  const saved = products.get(productId);
  return {
    productId,
    quantity: normalizeQuantity(item?.quantity ?? saved?.quantity),
    productName: item?.productName ?? saved?.productName,
  };
}

/** Prefer `unpaidSellableItems`. Fall back to older `unpaidSellableProductIds` payloads. */
export function resolveUnpaidSellableItems(
  config: Pick<
    MerchantCategoryConfig,
    'unpaidSellableItems' | 'unpaidSellableProductIds' | 'unpaidSellableProducts'
  >,
): UnpaidSellableItem[] | null {
  const products = productNameById(config.unpaidSellableProducts);

  if (config.unpaidSellableItems !== undefined) {
    if (config.unpaidSellableItems === null) {
      return null;
    }
    const seen = new Set<string>();
    const items: UnpaidSellableItem[] = [];
    for (const raw of config.unpaidSellableItems) {
      const item = normalizeUnpaidSellableItem(raw, products);
      if (!item || seen.has(item.productId)) {
        continue;
      }
      seen.add(item.productId);
      items.push(item);
    }
    return items;
  }

  const ids = config.unpaidSellableProductIds;
  if (ids === null || ids === undefined) {
    return null;
  }

  const seen = new Set<string>();
  const items: UnpaidSellableItem[] = [];
  for (const id of ids) {
    const productId = id?.trim();
    if (!productId || seen.has(productId)) {
      continue;
    }
    seen.add(productId);
    const saved = products.get(productId);
    items.push({
      productId,
      quantity: normalizeQuantity(saved?.quantity),
      productName: saved?.productName,
    });
  }
  return items;
}

export function normalizeMerchantCategoryConfig(
  raw: MerchantCategoryConfigPayload,
): MerchantCategoryConfig {
  const merchantType = raw.merchantType ?? raw.type;
  return {
    ...raw,
    merchantType: merchantType as MerchantCategoryType,
    unpaidSellableItems: resolveUnpaidSellableItems(raw),
  };
}

export function isPositiveIntegerQuantity(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}
