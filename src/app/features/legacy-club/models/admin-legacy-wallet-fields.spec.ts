import { describe, expect, it } from 'vitest';
import { extractLegacyWalletFields } from './admin-legacy.models';

describe('extractLegacyWalletFields', () => {
  it('reads walletId from nested wallets.legacyCashout (HerbApi detail shape)', () => {
    const result = extractLegacyWalletFields({
      currency: 'NGN',
      wallets: {
        legacyCashout: {
          walletId: 'w-cashout-1',
          status: 'ACTIVE',
          balance: 624500,
        },
        legacyVoucher: {
          walletId: 'w-voucher-1',
          status: 'ACTIVE',
          balance: 16851565.27,
        },
      },
    });

    expect(result.legacyCashout?.walletId).toBe('w-cashout-1');
    expect(result.legacyCashout?.balance).toBe(624500);
    expect(result.legacyVoucher?.walletId).toBe('w-voucher-1');
  });

  it('still supports flat legacyCashout on the response', () => {
    const result = extractLegacyWalletFields({
      legacyCashout: {
        walletId: 'flat-id',
        balance: 100,
        status: 'LOCKED',
      },
    });
    expect(result.legacyCashout?.walletId).toBe('flat-id');
    expect(result.legacyCashout?.status).toBe('LOCKED');
  });
});