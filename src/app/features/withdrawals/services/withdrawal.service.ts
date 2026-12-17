import { Injectable, signal } from '@angular/core';
import { inject } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { walletTypeLabel } from '../../wallets/wallet-type-display.util';
import { Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';

export type WithdrawalStatus = 'Pending' | 'Approved' | 'Rejected' | 'Processing' | 'Paid';
export type Currency = 'USD' | 'NGN';

export interface WithdrawalRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  currency: Currency;
  destination: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  destinationType: 'Bank Account' | 'Crypto Wallet' | 'Mobile Money';
  status: WithdrawalStatus;
  requestDate: Date;
  processedDate?: Date;
  rejectionReason?: string;
  fees: number;
  /** null = pre-charge withdrawal (no fee row in UI) */
  feeAmount: number | null;
  netPayout: number;
  notes?: string;
  payoutReference?: string;
  walletBalance: number;
  walletType: string;
}

export interface WithdrawalListQuery {
  status?: 'PENDING' | 'APPROVED' | 'PROCESSING' | 'REJECTED' | 'PAID';
  userId?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
  offset?: number;
  search?: string;
  walletType?: string;
}

export interface StatusHistory {
  status: WithdrawalStatus;
  timestamp: Date;
  admin: string;
  reason?: string;
}

interface AdminWithdrawalItem {
  id: string;
  userId: string;
  userName?: string;
  walletId?: string;
  amount: number;
  baseAmount?: number;
  currency: string;
  status: 'PENDING' | 'APPROVED' | 'PROCESSING' | 'REJECTED' | 'PAID';
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  createdAt: string;
  processedAt?: string;
  rejectionReason?: string;
  payoutReference?: string;
  walletType?: string;
  feeAmount?: number | null;
  netAmount?: number | null;
  metadata?: Record<string, unknown>;
}

export interface WithdrawalCurrencyTotals {
  NGN: number;
  USD: number;
}

export interface WithdrawalListSummary {
  pendingByCurrency: WithdrawalCurrencyTotals;
  paidByCurrency: WithdrawalCurrencyTotals;
}

interface AdminWithdrawalListResponse {
  data: AdminWithdrawalItem[];
  total: number;
  summary?: {
    pendingByCurrency?: Partial<WithdrawalCurrencyTotals>;
    paidByCurrency?: Partial<WithdrawalCurrencyTotals>;
  };
}

@Injectable({
  providedIn: 'root'
})
export class WithdrawalService {
  private readonly api = inject(ApiService);
  private static readonly DEFAULT_LIMIT = 20;

  private withdrawalsSignal = signal<WithdrawalRequest[]>([]);
  readonly withdrawals = this.withdrawalsSignal.asReadonly();
  private totalSignal = signal(0);
  readonly total = this.totalSignal.asReadonly();
  private limitSignal = signal(WithdrawalService.DEFAULT_LIMIT);
  readonly limit = this.limitSignal.asReadonly();
  private offsetSignal = signal(0);
  readonly offset = this.offsetSignal.asReadonly();

  private summarySignal = signal<WithdrawalListSummary | null>(null);
  readonly listSummary = this.summarySignal.asReadonly();

  private statusHistoryMap = new Map<string, StatusHistory[]>();

  loadFromApi(query: WithdrawalListQuery = {}): Observable<WithdrawalRequest[]> {
    const limit = query.limit ?? this.limitSignal();
    const offset = query.offset ?? 0;

    return this.api.get<AdminWithdrawalListResponse>('admin/withdrawals', {
      status: query.status,
      userId: query.userId,
      fromDate: query.fromDate,
      toDate: query.toDate,
      search: query.search,
      walletType: query.walletType,
      limit,
      offset
    }).pipe(
      map(response => {
        const items = response?.data ?? [];
        const mapped = items.map(item => this.mapAdminWithdrawal(item));
        this.withdrawalsSignal.set(mapped);
        this.limitSignal.set(limit);
        this.offsetSignal.set(offset);

        // The endpoint now returns { data, total }.
        this.totalSignal.set(response?.total ?? items.length);
        this.summarySignal.set(this.mapListSummary(response?.summary));

        this.statusHistoryMap.clear();
        mapped.forEach(w => {
          this.statusHistoryMap.set(w.id, [{
            status: w.status,
            timestamp: w.requestDate,
            admin: 'System',
            reason: 'Initial request'
          }]);
        });
        return mapped;
      })
    );
  }

  getWithdrawalById(id: string | null): WithdrawalRequest | undefined {
    if (!id) return undefined;
    return this.withdrawalsSignal().find(w => w.id === id);
  }

  approveWithdrawal(id: string): Observable<WithdrawalRequest> {
    return this.api.post<AdminWithdrawalItem>(`admin/withdrawals/${id}/approve`, {}).pipe(
      tap(item => {
        if (item?.id) {
          this.replaceOrMergeWithdrawal(this.mapAdminWithdrawal(item));
        } else {
          this.patchWithdrawalStatus(id, 'Approved', undefined, undefined);
        }
      }),
      map(item => this.mapAdminWithdrawal(item))
    );
  }

  rejectWithdrawal(id: string, reason: string): Observable<WithdrawalRequest> {
    return this.api.post<AdminWithdrawalItem>(`admin/withdrawals/${id}/reject`, { reason }).pipe(
      tap(item => {
        if (item?.id) {
          this.replaceOrMergeWithdrawal(this.mapAdminWithdrawal(item));
        } else {
          this.patchWithdrawalStatus(id, 'Rejected', reason, undefined);
        }
      }),
      map(item => this.mapAdminWithdrawal(item))
    );
  }

  markProcessing(id: string): Observable<WithdrawalRequest> {
    return this.api.post<AdminWithdrawalItem>(`admin/withdrawals/${id}/mark-processing`, {}).pipe(
      tap(item => {
        if (item?.id) {
          this.replaceOrMergeWithdrawal(this.mapAdminWithdrawal(item));
        } else {
          this.patchWithdrawalStatus(id, 'Processing', undefined, undefined);
        }
      }),
      map(item => this.mapAdminWithdrawal(item))
    );
  }

  markPaid(id: string, payoutReference?: string): Observable<WithdrawalRequest> {
    return this.api.post<AdminWithdrawalItem>(`admin/withdrawals/${id}/mark-paid`, { payoutReference }).pipe(
      tap(item => {
        if (item?.id) {
          this.replaceOrMergeWithdrawal(this.mapAdminWithdrawal(item));
        } else {
          this.patchWithdrawalStatus(id, 'Paid', undefined, payoutReference);
        }
      }),
      map(item => this.mapAdminWithdrawal(item))
    );
  }

  getStatusHistory(id: string): StatusHistory[] {
    return this.statusHistoryMap.get(id) || [];
  }

  private addStatusHistory(id: string, status: WithdrawalStatus, admin: string, reason?: string): void {
    const history = this.statusHistoryMap.get(id) || [];
    history.push({
      status,
      timestamp: new Date(),
      admin,
      reason
    });
    this.statusHistoryMap.set(id, history);
  }

  private replaceOrMergeWithdrawal(next: WithdrawalRequest): void {
    const current = this.withdrawalsSignal();
    const index = current.findIndex(w => w.id === next.id);
    if (index === -1) {
      return;
    }

    const updated = [...current];
    updated[index] = {
      ...updated[index],
      ...next,
      requestDate: next.requestDate || updated[index].requestDate
    };
    this.withdrawalsSignal.set(updated);

    const reason = next.status === 'Rejected' ? next.rejectionReason : undefined;
    this.addStatusHistory(next.id, next.status, 'Admin', reason);
  }

  private patchWithdrawalStatus(
    id: string,
    status: WithdrawalStatus,
    reason?: string,
    payoutReference?: string
  ): void {
    const current = this.withdrawalsSignal();
    const index = current.findIndex(w => w.id === id);
    if (index === -1) {
      return;
    }

    const updated = [...current];
    updated[index] = {
      ...updated[index],
      status,
      processedDate: new Date(),
      rejectionReason: status === 'Rejected' ? reason : updated[index].rejectionReason,
      payoutReference: status === 'Paid' ? payoutReference : updated[index].payoutReference
    };
    this.withdrawalsSignal.set(updated);
    this.addStatusHistory(id, status, 'Admin', reason);
  }

  private mapListSummary(
    raw?: AdminWithdrawalListResponse['summary'],
  ): WithdrawalListSummary | null {
    if (raw == null) return null;
    return {
      pendingByCurrency: this.mapCurrencyTotals(raw.pendingByCurrency),
      paidByCurrency: this.mapCurrencyTotals(raw.paidByCurrency),
    };
  }

  private mapCurrencyTotals(
    partial?: Partial<WithdrawalCurrencyTotals>,
  ): WithdrawalCurrencyTotals {
    return {
      NGN: Number(partial?.NGN ?? 0) || 0,
      USD: Number(partial?.USD ?? 0) || 0,
    };
  }

  private mapAdminWithdrawal(item: AdminWithdrawalItem): WithdrawalRequest {
    const statusMap: Record<AdminWithdrawalItem['status'], WithdrawalStatus> = {
      PENDING: 'Pending',
      APPROVED: 'Approved',
      PROCESSING: 'Processing',
      REJECTED: 'Rejected',
      PAID: 'Paid'
    };

    const status = statusMap[item.status] ?? 'Pending';
    const feeAmount =
      item.feeAmount === undefined && item.metadata?.['feeAmount'] != null
        ? Number(item.metadata['feeAmount'])
        : item.feeAmount ?? null;
    const netAmountRaw =
      item.netAmount === undefined && item.metadata?.['netAmount'] != null
        ? Number(item.metadata['netAmount'])
        : item.netAmount;
    const netPayout =
      netAmountRaw != null && Number.isFinite(Number(netAmountRaw))
        ? Number(netAmountRaw)
        : item.amount;
    const fees = feeAmount ?? 0;

    return {
      id: item.id,
      userId: item.userId,
      userName: item.userName || (item.metadata?.['userName'] as string) || item.userId,
      userEmail: (item.metadata?.['userEmail'] as string) || '',
      amount: item.amount,
      currency: (item.currency as Currency) ?? 'NGN',
      bankName: item.bankName,
      accountNumber: item.accountNumber,
      accountName: item.accountName,
      destination: item.accountNumber && item.bankName
        ? `${item.accountNumber} • ${item.bankName}`
        : item.accountNumber || item.bankName || '',
      destinationType: 'Bank Account',
      status,
      requestDate: new Date(item.createdAt),
      processedDate: item.processedAt ? new Date(item.processedAt) : undefined,
      rejectionReason: item.rejectionReason,
      payoutReference: item.payoutReference,
      fees,
      feeAmount,
      netPayout,
      notes: undefined,
      walletBalance: 0,
      walletType: walletTypeLabel(item.walletType ?? 'CASH')
    };
  }
}
