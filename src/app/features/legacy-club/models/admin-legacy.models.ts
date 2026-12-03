export type LegacyPackageCode = 'VIP' | 'EXECUTIVE' | 'SUPREME';

export const LEGACY_PACKAGE_ORDER: readonly LegacyPackageCode[] = [
  'VIP',
  'EXECUTIVE',
  'SUPREME',
] as const;

export function higherLegacyPackages(
  current: LegacyPackageCode,
): LegacyPackageCode[] {
  const idx = LEGACY_PACKAGE_ORDER.indexOf(current);
  if (idx < 0) return [];
  return LEGACY_PACKAGE_ORDER.slice(idx + 1);
}

export function resolveMemberLegacyPackage(
  detail: Pick<AdminLegacyMemberDetail, 'legacyPackage' | 'package' | 'events'> | null | undefined,
): LegacyPackageCode | null {
  if (!detail) return null;
  const direct = detail.legacyPackage ?? detail.package;
  if (direct && LEGACY_PACKAGE_ORDER.includes(direct)) {
    return direct;
  }
  const events = detail.events ?? [];
  for (let i = events.length - 1; i >= 0; i--) {
    const pkg = events[i]?.package;
    if (pkg && LEGACY_PACKAGE_ORDER.includes(pkg)) {
      return pkg;
    }
  }
  return null;
}

export function legacyPackageLabel(code: LegacyPackageCode | string | null | undefined): string {
  if (!code) return '—';
  const labels: Record<string, string> = {
    VIP: 'VIP',
    EXECUTIVE: 'Executive',
    SUPREME: 'Supreme',
  };
  return labels[code] ?? code;
}
export type LegacyCommissionSchedule = 'LEGACY' | 'NOV_2026';
export type LegacySponsorSource = 'AUTO' | 'CHOSEN' | 'SEED';
export type LegacyRateTier = 'BASE' | 'INCREASED';
export type LegacyMonthStatus = 'SCHEDULED' | 'PENDING' | 'DROPPED';
export type LegacyHistoryKind =
  | 'JOIN'
  | 'UPGRADE'
  | 'REACTIVATE'
  | 'SEED'
  | 'JOIN_CANCELLED'
  | 'JOIN_WAIVED';
export type LegacyWalletStatus = 'ACTIVE' | 'LOCKED';
export type LegacyCurrency = 'NGN' | 'USD';

export interface AdminLegacyNov2026PackageRates {
  instantCommissionNgn: number;
  monthlyCommissionBaseNgn: number;
  monthlyCommissionIncreasedNgn: number;
  weeklyCommissionBaseNgn: number;
  weeklyCommissionIncreasedNgn: number;
  weeklyAutoshipNgn: number;
  cycleMonths: number;
}

export interface AdminLegacyRateUnlock {
  required: number;
  sponsored: number;
  deadline: string;
  unlocked: boolean;
  closed: boolean;
}

export interface AdminLegacyPackage {
  package: LegacyPackageCode;
  purchaseAmountNgn: number;
  purchaseAmountUsd: number;
  instantCommissionNgn: number;
  instantCommissionUsd: number;
  monthlyCommissionBaseNgn: number;
  monthlyCommissionBaseUsd: number;
  monthlyCommissionIncreasedNgn: number;
  monthlyCommissionIncreasedUsd: number;
  successlineBonusPercent: number;
  autoshipAmountNgn: number;
  autoshipAmountUsd: number;
  cycleMonths: number;
  minDirectsToIncreaseMonthly: number;
  isActive: boolean;
  updatedById?: string | null;
  updatedAt?: string;
  /** Read-only new-account card from 9 Nov 2026 */
  nov2026?: AdminLegacyNov2026PackageRates;
}

export interface AdminLegacyUpgradeDifference {
  fromPackage: LegacyPackageCode;
  toPackage: LegacyPackageCode;
  payAmountNgn: number;
  payAmountUsd: number;
  instantCommissionNgn: number;
  instantCommissionUsd: number;
}

export interface AdminLegacyPackagesResponse {
  packages: AdminLegacyPackage[];
  upgradeDifferences: AdminLegacyUpgradeDifference[];
}

export type AdminLegacyPackageUpdatePayload = Pick<
  AdminLegacyPackage,
  | 'purchaseAmountNgn'
  | 'instantCommissionNgn'
  | 'monthlyCommissionBaseNgn'
  | 'monthlyCommissionIncreasedNgn'
  | 'successlineBonusPercent'
  | 'autoshipAmountNgn'
  | 'cycleMonths'
  | 'minDirectsToIncreaseMonthly'
  | 'isActive'
>;

export interface AdminLegacyWalletSnapshot {
  walletId?: string;
  balance: number;
  status?: LegacyWalletStatus;
  currency?: LegacyCurrency;
}

export type LegacyMemberStatus = 'NONE' | 'PENDING_JOIN' | 'ACTIVE' | 'EXPIRED';

export interface AdminLegacyMemberListItem {
  userId: string;
  username: string;
  registrationPackage?: string;
  package: LegacyPackageCode;
  status: LegacyMemberStatus | string;
  sponsorUsername?: string | null;
  sponsorSource: LegacySponsorSource;
  successlineCount: number;
  issuedCount?: number;
  cycleMonths?: number;
  cycleWeeks?: number;
  pendingAmount?: number | null;
  nextDueRateTier?: LegacyRateTier | null;
  lastAutoshipAt?: string | null;
  legacyCashoutBalance?: number | null;
  legacyVoucherBalance?: number | null;
  currency?: LegacyCurrency;
  joinedAt?: string | null;
}

export interface AdminLegacyMembersListResponse {
  members: AdminLegacyMemberListItem[];
  total: number;
  page?: number;
  limit?: number;
  /** Alternate pagination shapes */
  pagination?: {
    totalRecords: number;
    currentPage: number;
    totalPages: number;
  };
}

export interface AdminLegacyMembersQuery {
  page?: number;
  limit?: number;
  search?: string;
  package?: LegacyPackageCode | '';
  sponsorSource?: LegacySponsorSource | '';
}

export interface AdminLegacySponsorReferralItem {
  userId: string;
  username: string;
  fullName: string | null;
  legacyPackage: LegacyPackageCode | string | null;
  referralCount: number;
}

export interface AdminLegacySponsorReferralsResponse {
  minCount: number;
  from: string;
  to: string;
  items: AdminLegacySponsorReferralItem[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminLegacySponsorReferralsQuery {
  minCount: number;
  from: string;
  to: string;
  page?: number;
  limit?: number;
}

export interface AdminLegacySponsorReferralJoinItem {
  userId: string;
  username: string;
  fullName: string | null;
  legacyPackage: LegacyPackageCode | string;
  activatedAt: string;
}

export interface AdminLegacySponsorReferralJoinsResponse {
  sponsorUserId: string;
  from: string;
  to: string;
  items: AdminLegacySponsorReferralJoinItem[];
  total: number;
}

export interface AdminLegacySponsorReferralJoinsQuery {
  from: string;
  to: string;
}

export function mapAdminLegacySponsorReferralJoinItem(
  raw: Record<string, unknown>,
): AdminLegacySponsorReferralJoinItem {
  const fullNameRaw = raw['fullName'] ?? raw['full_name'];
  const fullName =
    fullNameRaw == null || String(fullNameRaw).trim() === ''
      ? null
      : String(fullNameRaw);
  const legacyPackage = String(
    raw['legacyPackage'] ?? raw['legacy_package'] ?? '',
  );
  const activatedAt = String(raw['activatedAt'] ?? raw['activated_at'] ?? '');
  return {
    userId: String(raw['userId'] ?? raw['user_id'] ?? ''),
    username: String(raw['username'] ?? ''),
    fullName,
    legacyPackage,
    activatedAt,
  };
}

export function mapAdminLegacySponsorReferralItem(
  raw: Record<string, unknown>,
): AdminLegacySponsorReferralItem {
  const fullNameRaw = raw['fullName'] ?? raw['full_name'];
  const fullName =
    fullNameRaw == null || String(fullNameRaw).trim() === ''
      ? null
      : String(fullNameRaw);
  const countRaw = raw['referralCount'] ?? raw['referral_count'];
  const referralCount = Number(countRaw);
  const packageRaw = raw['legacyPackage'] ?? raw['legacy_package'];
  const legacyPackage =
    packageRaw == null || String(packageRaw).trim() === ''
      ? null
      : String(packageRaw);
  return {
    userId: String(raw['userId'] ?? raw['user_id'] ?? ''),
    username: String(raw['username'] ?? ''),
    fullName,
    legacyPackage,
    referralCount: Number.isFinite(referralCount) ? referralCount : 0,
  };
}

export interface AdminLegacySuccessline {
  username: string;
  package: LegacyPackageCode;
  joinedAt: string;
  sponsorSource?: LegacySponsorSource;
}

export interface AdminLegacyPeriod {
  periodIndex: number;
  dueAt: string;
  amount: number;
  cashoutAmount?: number | null;
  voucherGross?: number | null;
  voucherFee?: number | null;
  voucherNet?: number | null;
  rateTier: LegacyRateTier;
  status: LegacyMonthStatus;
  droppedAt?: string | null;
  autoshipOrderId?: string | null;
}

export interface AdminLegacyPriorPending {
  cyclePackage?: LegacyPackageCode;
  periodIndex: number;
  amount: number;
  cashoutAmount?: number | null;
  voucherGross?: number | null;
  voucherFee?: number | null;
  voucherNet?: number | null;
  rateTier: LegacyRateTier;
  dueAt: string;
  status: LegacyMonthStatus;
}

export interface AdminLegacyEvent {
  id?: string;
  kind: LegacyHistoryKind;
  package: LegacyPackageCode;
  fromPackage?: LegacyPackageCode | null;
  instantAmount?: number;
  currency?: LegacyCurrency;
  at: string;
  orderId?: string | null;
}

export interface AdminLegacyMemberDetail {
  userId: string;
  username: string;
  fullName?: string;
  segulahPackage?: string;
  /** Preferred detail field; list API uses `package`. */
  legacyPackage?: LegacyPackageCode;
  /** Present on some API responses instead of legacyPackage. */
  package?: LegacyPackageCode;
  status?: string;
  sponsorUsername?: string | null;
  sponsorSource: LegacySponsorSource;
  joinedAt: string;
  cycleStartedAt?: string | null;
  joinOrderId?: string | null;
  instantEarningRef?: string | null;
  seedWaivedPurchase?: boolean;
  directSuccesslineCount: number;
  monthlyQualifiedAt?: string | null;
  lastAutoshipAt?: string | null;
  lastAutoshipOrderId?: string | null;
  currency?: LegacyCurrency;
  /** Flat balance fields returned by list/detail APIs. */
  legacyCashoutBalance?: number | null;
  legacyVoucherBalance?: number | null;
  legacyCashout?: AdminLegacyWalletSnapshot | null;
  legacyVoucher?: AdminLegacyWalletSnapshot | null;
  successlines?: AdminLegacySuccessline[];
  periods?: AdminLegacyPeriod[];
  priorPending?: AdminLegacyPriorPending[];
  events?: AdminLegacyEvent[];
  cycleMonths?: number;
  cycleWeeks?: number;
  issuedCount?: number;
  pendingAmount?: number | null;
  nextDueRateTier?: LegacyRateTier | null;
  commissionSchedule?: LegacyCommissionSchedule | null;
  rateUnlock?: AdminLegacyRateUnlock | null;
}

export function readLegacyBalance(value: unknown): number | null {
  if (value == null || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function readLegacyWalletSnapshot(
  raw: Record<string, unknown>,
  key: 'legacyCashout' | 'legacyVoucher',
): Record<string, unknown> | null | undefined {
  const nested = raw['wallets'];
  if (nested && typeof nested === 'object') {
    const fromWallets = (nested as Record<string, unknown>)[key];
    if (fromWallets && typeof fromWallets === 'object') {
      return fromWallets as Record<string, unknown>;
    }
  }
  const top = raw[key];
  if (top && typeof top === 'object') {
    return top as Record<string, unknown>;
  }
  return undefined;
}

function readLegacyWalletId(snap: Record<string, unknown> | null | undefined): string | undefined {
  if (!snap) return undefined;
  if (typeof snap['walletId'] === 'string') return snap['walletId'];
  if (typeof snap['wallet_id'] === 'string') return snap['wallet_id'];
  if (typeof snap['id'] === 'string') return snap['id'];
  return undefined;
}

export function extractLegacyWalletFields(
  raw: Record<string, unknown>,
): Pick<
  AdminLegacyMemberDetail,
  'legacyCashoutBalance' | 'legacyVoucherBalance' | 'legacyCashout' | 'legacyVoucher' | 'currency'
> {
  const currency = (raw['currency'] as LegacyCurrency | undefined) ?? undefined;
  const cashoutSnap = readLegacyWalletSnapshot(raw, 'legacyCashout');
  const voucherSnap = readLegacyWalletSnapshot(raw, 'legacyVoucher');

  const legacyCashoutBalance =
    readLegacyBalance(raw['legacyCashoutBalance']) ??
    readLegacyBalance(raw['legacy_cashout_balance']) ??
    readLegacyBalance(cashoutSnap?.['balance']);

  const legacyVoucherBalance =
    readLegacyBalance(raw['legacyVoucherBalance']) ??
    readLegacyBalance(raw['legacy_voucher_balance']) ??
    readLegacyBalance(voucherSnap?.['balance']);

  const legacyCashout =
    cashoutSnap
      ? {
          walletId: readLegacyWalletId(cashoutSnap),
          balance: readLegacyBalance(cashoutSnap['balance']) ?? legacyCashoutBalance ?? 0,
          status: cashoutSnap['status'] as LegacyWalletStatus | undefined,
          currency: (cashoutSnap['currency'] as LegacyCurrency | undefined) ?? currency,
        }
      : legacyCashoutBalance != null
        ? { balance: legacyCashoutBalance, currency }
        : null;

  const legacyVoucher =
    voucherSnap
      ? {
          walletId: readLegacyWalletId(voucherSnap),
          balance: readLegacyBalance(voucherSnap['balance']) ?? legacyVoucherBalance ?? 0,
          status: voucherSnap['status'] as LegacyWalletStatus | undefined,
          currency: (voucherSnap['currency'] as LegacyCurrency | undefined) ?? currency,
        }
      : legacyVoucherBalance != null
        ? { balance: legacyVoucherBalance, currency }
        : null;

  return {
    currency,
    legacyCashoutBalance,
    legacyVoucherBalance,
    legacyCashout,
    legacyVoucher,
  };
}

export function legacyMemberCashoutBalance(
  detail: Pick<
    AdminLegacyMemberDetail,
    'legacyCashout' | 'legacyCashoutBalance'
  > | null | undefined,
): number | null {
  if (!detail) return null;
  if (detail.legacyCashout?.balance != null) return detail.legacyCashout.balance;
  if (detail.legacyCashoutBalance != null) return detail.legacyCashoutBalance;
  return null;
}

export function legacyMemberVoucherBalance(
  detail: Pick<
    AdminLegacyMemberDetail,
    'legacyVoucher' | 'legacyVoucherBalance'
  > | null | undefined,
): number | null {
  if (!detail) return null;
  if (detail.legacyVoucher?.balance != null) return detail.legacyVoucher.balance;
  if (detail.legacyVoucherBalance != null) return detail.legacyVoucherBalance;
  return null;
}

export interface AdminLegacyCancelJoinRequest {
  reason: string;
}

export interface AdminLegacyCancelJoinResponse {
  userId: string;
  username?: string;
  previousStatus: 'PENDING_JOIN';
  status: 'NONE';
  package?: LegacyPackageCode;
  cancelledAt: string;
  cancelledByAdminId?: string;
  reason: string;
}

export interface AdminLegacyWaiveJoinRequest {
  reason: string;
}

export interface AdminLegacyWaiveJoinResponse {
  userId: string;
  username?: string;
  previousStatus: 'PENDING_JOIN';
  status: 'ACTIVE';
  package?: LegacyPackageCode;
  joinedAt: string;
  waivedAt: string;
  waivedByAdminId?: string;
  reason: string;
}

export interface AdminLegacyEnrollRequest {
  username: string;
  package: LegacyPackageCode;
  sponsorUsername?: string;
  waivePurchase: boolean;
}

export interface AdminLegacyEnrollResponse {
  userId: string;
  username?: string;
  package?: LegacyPackageCode;
  membershipId?: string;
  sponsorUsername?: string | null;
  sponsorSource?: LegacySponsorSource;
}

export type LegacyPaymentPurpose = 'JOIN' | 'UPGRADE' | 'REACTIVATE';
export type LegacyPaymentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type LegacyPaymentMethod =
  | 'REGISTRATION_WALLET'
  | 'MANUAL_BANK'
  | 'ADMIN_WAIVED';

export interface AdminLegacyUpgradeQuote {
  userId: string;
  username: string;
  fromPackage: LegacyPackageCode;
  toPackage: LegacyPackageCode;
  currency: LegacyCurrency;
  payAmount: number;
  instantCommission: number;
  registrationWalletBalance: number;
  registrationWalletStatus: LegacyWalletStatus | null;
  canDebit: boolean;
}

export interface AdminLegacyUpgradeRequest {
  package: LegacyPackageCode;
  debitCustomer: boolean;
  reason: string;
  requestKey: string;
}

export interface AdminLegacyUpgradeResponse {
  userId: string;
  username: string;
  fromPackage: LegacyPackageCode;
  toPackage: LegacyPackageCode;
  debitCustomer: boolean;
  paymentMethod: LegacyPaymentMethod;
  upgradeAmount: number;
  amountCharged: number;
  instantCommission: number;
  currency: LegacyCurrency;
  paymentId: string;
  cycleId: string;
  upgradedAt: string;
  upgradedByAdminId: string;
  reason: string;
}

export interface AdminLegacyPaymentMembership {
  userId: string;
  user?: {
    username?: string;
    email?: string;
  };
}

export interface AdminLegacyPayment {
  id: string;
  membershipId?: string;
  requestKey?: string;
  purpose: LegacyPaymentPurpose;
  method?: LegacyPaymentMethod;
  status: LegacyPaymentStatus;
  package?: LegacyPackageCode;
  amountNgn?: number | string;
  amountBaseUsd?: number | string;
  instantNgn?: number | string;
  configSnapshot?: {
    autoship?: number;
    monthlyBase?: number;
    monthlyIncreased?: number;
  };
  depositorName?: string;
  evidenceUrl?: string;
  rejectionReason?: string | null;
  reviewedById?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  membership?: AdminLegacyPaymentMembership;
  /** Flat legacy shapes */
  userId?: string;
  username?: string;
  userEmail?: string;
  amount?: number;
  currency?: LegacyCurrency;
}

export function legacyPaymentUsername(p: AdminLegacyPayment): string | undefined {
  return p.membership?.user?.username ?? p.username;
}

export function legacyPaymentUserId(p: AdminLegacyPayment): string | undefined {
  return p.membership?.userId ?? p.userId;
}

export function legacyPaymentAmountNgn(p: AdminLegacyPayment): number {
  const raw = p.amountNgn ?? p.amount ?? 0;
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

export interface AdminLegacyPaymentsListResponse {
  items?: AdminLegacyPayment[];
  payments?: AdminLegacyPayment[];
  total?: number;
  page?: number;
  limit?: number;
  pagination?: {
    totalRecords: number;
    currentPage: number;
    totalPages: number;
  };
}

export interface AdminLegacyPaymentsQuery {
  status?: LegacyPaymentStatus | '';
  search?: string;
  offset?: number;
  limit?: number;
}

/** Monthly flyer amount → weekly (backend ÷ 4). */
export function weeklyFromMonthly(monthlyNgn: number): number {
  return Number(monthlyNgn || 0) / 4;
}

export interface WeeklyCommissionPreview {
  weeklyCommission: number;
  weeklyAutoship: number;
  cashout: number;
  voucherNet: number;
}

/**
 * Read-only weekly breakdown from monthly config.
 * Cashout = weekly commission − weekly Autoship; voucher net = weekly Autoship × 0.9.
 */
export function weeklyCommissionPreview(
  monthlyCommissionNgn: number,
  autoshipMonthlyNgn: number
): WeeklyCommissionPreview {
  const weeklyCommission = weeklyFromMonthly(monthlyCommissionNgn);
  const weeklyAutoship = weeklyFromMonthly(autoshipMonthlyNgn);
  const cashout = Math.max(0, weeklyCommission - weeklyAutoship);
  const voucherNet = weeklyAutoship * 0.9;
  return { weeklyCommission, weeklyAutoship, cashout, voucherNet };
}

/** Weekly split when API sends explicit weekly commission + autoship (Nov 2026 block). */
export function weeklyCommissionPreviewFromWeekly(
  weeklyCommissionNgn: number,
  weeklyAutoshipNgn: number
): WeeklyCommissionPreview {
  const weeklyCommission = Number(weeklyCommissionNgn || 0);
  const weeklyAutoship = Number(weeklyAutoshipNgn || 0);
  const cashout = Math.max(0, weeklyCommission - weeklyAutoship);
  const voucherNet = weeklyAutoship * 0.9;
  return { weeklyCommission, weeklyAutoship, cashout, voucherNet };
}

export function ngnToUsdPreview(amountNgn: number, fxRate = 1000): number {
  if (!fxRate || fxRate <= 0) return 0;
  return amountNgn / fxRate;
}

