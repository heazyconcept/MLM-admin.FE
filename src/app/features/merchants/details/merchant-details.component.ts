import { Component, inject, signal, computed, ChangeDetectionStrategy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  MerchantService,
  Merchant,
  MerchantStatus,
  MerchantRefillItem,
  MerchantRestockProduct,
} from '../services/merchant.service';
import {
  MerchantAllocationService,
  MerchantAllocation,
  AllocationStatus,
  HandoverStatus,
  AllocationSource,
} from '../services/merchant-allocation.service';
import { AdminProductsService } from '../../products/services/admin-products.service';
import { Product } from '../../../core/models/product.model';
import { MerchantCategoryConfigService } from '../services/merchant-category-config.service';
import { MerchantCategoryType } from '../../../core/models/merchant-category-config.model';
import { normalizeMerchantCategoryType } from '../../../core/utils/merchant-type.util';
import {
  MerchantStockBalanceDetail,
  MerchantStockBalanceService,
} from '../services/merchant-stock-balance.service';
import { PermissionService } from '../../../core/services/permission.service';
import { Feature, Action } from '../../../core/models/admin-permission.model';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ConfirmationModalComponent } from '../../../shared/components/confirmation-modal/confirmation-modal.component';
import { HasPermissionDirective } from '../../../shared/directives/has-permission.directive';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-merchant-details',
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    StatusBadgeComponent,
    ConfirmationModalComponent,
    HasPermissionDirective,
    ButtonModule,
    ToastModule,
    TooltipModule,
    DialogModule
  ],
  templateUrl: './merchant-details.component.html',
  providers: [MessageService],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MerchantDetailsComponent implements OnInit {
  private merchantService = inject(MerchantService);
  private allocationService = inject(MerchantAllocationService);
  private stockBalanceService = inject(MerchantStockBalanceService);
  private productService = inject(AdminProductsService);
  private categoryConfigService = inject(MerchantCategoryConfigService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private messageService = inject(MessageService);
  protected permission = inject(PermissionService);

  canApproveMerchant = computed(
    () => this.permission.canEdit(Feature.Merchants) && this.permission.canPerform(Action.ApproveMerchant)
  );
  isViewOnly = computed(() => !this.permission.canEdit(Feature.Merchants));

  merchant = signal<Merchant | null>(null);
  loading = signal(true);

  // Modal states
  showApproveModal = signal(false);
  showRejectModal = signal(false);
  showSuspendModal = signal(false);
  showReactivateModal = signal(false);
  showRefillModal = signal(false);
  showAssignProductModal = signal(false);
  showRemoveProductModal = signal(false);
  showDispatchModal = signal(false);
  showInTransitModal = signal(false);
  showDeliveredModal = signal(false);
  showCancelAllocationModal = signal(false);

  /** Rows shown in the adjustable restock dialog */
  refillRows = signal<Array<{
    productId: string;
    productName: string;
    quantity: number;
    configDefaultQuantity: number;
    available: number;
    selected: boolean;
  }>>([]);

  // Action loading states
  approveLoading = signal(false);
  rejectLoading = signal(false);
  suspendLoading = signal(false);
  reactivateLoading = signal(false);
  refillLoading = signal(false);
  assignProductLoading = signal(false);
  removeProductLoading = signal(false);
  dispatchLoading = signal(false);
  statusUpdateLoading = signal(false);
  cancelAllocationLoading = signal(false);

  // Allocations
  allocations = signal<MerchantAllocation[]>([]);
  allocationsLoading = signal(false);
  showCancelledAllocations = signal(false);
  selectedAllocation = signal<MerchantAllocation | null>(null);
  dispatchNotes = signal('');
  trackingReference = signal('');

  cancelledAllocationsCount = computed(
    () => this.allocations().filter((a) => a.status === 'CANCELLED').length,
  );

  visibleAllocations = computed(() => {
    const rows = this.allocations();
    if (this.showCancelledAllocations()) return rows;
    return rows.filter((a) => a.status !== 'CANCELLED');
  });

  activeAllocationsCount = computed(
    () => this.allocations().filter((a) => a.status !== 'CANCELLED').length,
  );

  stockBalance = signal<MerchantStockBalanceDetail | null>(null);
  stockBalanceLoading = signal(false);

  // Product management state
  selectedProduct = signal<Product | null>(null);
  restockCatalogProducts = signal<MerchantRestockProduct[]>([]);
  restockCatalogLoading = signal(false);
  assignableProducts = computed(() => {
    const assignedIds = new Set(this.merchant()?.products.map((p) => p.productId) ?? []);
    return this.restockCatalogProducts().filter((p) => !assignedIds.has(p.id));
  });
  loadingProducts = this.productService.loadingProducts;
  productToRemove = signal<{ id: string; name: string } | null>(null);
  categoryConfigs = this.categoryConfigService.configs;
  loadingCategoryConfigs = this.categoryConfigService.loading;

  private merchantCategoryType = computed<MerchantCategoryType | null>(() => {
    const type = this.merchant()?.type;
    return normalizeMerchantCategoryType(type);
  });

  /** Resolved category config for this merchant's tier. */
  merchantCategoryConfig = computed(() => {
    const type = this.merchantCategoryType();
    if (!type) return null;
    return this.categoryConfigs().find((c) => c.merchantType === type) ?? null;
  });

  poolShortages = computed(() => {
    const categoryType = this.merchantCategoryType();
    if (!categoryType) return [] as Array<{ productId: string; productName: string; required: number; available: number; shortBy: number }>;

    const config = this.categoryConfigs().find((c) => c.merchantType === categoryType);
    if (!config || !Array.isArray(config.onboardingItems) || config.onboardingItems.length === 0) {
      return [] as Array<{ productId: string; productName: string; required: number; available: number; shortBy: number }>;
    }

    const products = this.productService.products();
    return config.onboardingItems
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        const available = Math.max(0, Number(product?.adminPoolQuantity ?? 0));
        const required = Math.max(0, Number(item.quantity ?? 0));
        const shortBy = required - available;
        return {
          productId: item.productId,
          productName: product?.name ?? item.productId,
          required,
          available,
          shortBy,
        };
      })
      .filter((row) => row.shortBy > 0);
  });

  hasPoolShortage = computed(() => this.poolShortages().length > 0);
  canPrecheckPool = computed(() => !!this.merchantCategoryType());

  selectedRefillItems = computed(() =>
    this.refillRows().filter((row) => row.selected && Number(row.quantity) >= 1)
  );

  selectedRefillShortages = computed(() =>
    this.refillRows()
      .filter((row) => row.selected)
      .map((row) => {
        const required = Math.max(0, Number(row.quantity) || 0);
        const available = Math.max(0, Number(row.available) || 0);
        return {
          productId: row.productId,
          productName: row.productName,
          required,
          available,
          shortBy: required - available,
        };
      })
      .filter((row) => row.shortBy > 0)
  );

  canConfirmRefill = computed(() => {
    const selected = this.selectedRefillItems();
    if (selected.length === 0) return false;
    if (this.selectedRefillShortages().length > 0) return false;
    return selected.every((row) => Number.isInteger(row.quantity) && row.quantity >= 1);
  });

  allRefillSelected = computed(() => {
    const rows = this.refillRows();
    return rows.length > 0 && rows.every((row) => row.selected);
  });

  hasCustomRefillQuantities = computed(() =>
    this.refillRows().some((row) => row.quantity !== row.configDefaultQuantity)
  );

  // Computed
  canApprove = computed(() => this.merchant()?.status === 'PENDING');
  canReject = computed(() => this.merchant()?.status === 'PENDING');
  canSuspend = computed(() => this.merchant()?.status === 'ACTIVE');
  canReactivate = computed(() => this.merchant()?.status === 'SUSPENDED');
  canRefill = computed(() => this.merchant()?.status === 'ACTIVE');
  isSuspended = computed(() => this.merchant()?.status === 'SUSPENDED');

  ngOnInit() {
    // Show view-only toast if applicable
    if (this.isViewOnly()) {
      this.messageService.add({
        severity: 'info',
        summary: 'View-Only Mode',
        detail: 'You have view-only access. Contact an administrator for changes.'
      });
    }

    // Load products and category config for pool sufficiency checks and assignment actions
    this.productService.loadProducts({ limit: 500, offset: 0 }).subscribe();
    this.categoryConfigService.loadConfigs().subscribe();

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loading.set(true);
      this.merchantService.loadMerchant(id).subscribe(m => {
        this.loading.set(false);
        if (m) {
          this.merchant.set(m);
          this.loadAllocations(id);
          if (m.status === 'ACTIVE') {
            this.loadStockBalance(id);
          }
        } else {
          this.messageService.add({
            severity: 'error',
            summary: 'Not Found',
            detail: 'Merchant not found'
          });
          this.router.navigate(['/admin/merchants']);
        }
      });
    } else {
      this.loading.set(false);
    }
  }

  private refreshMerchant(id: string): void {
    this.merchantService.loadMerchant(id).subscribe(m => {
      if (m) {
        this.merchant.set(m);
      }
    });
    this.loadAllocations(id);
  }

  private loadAllocations(merchantId: string): void {
    this.allocationsLoading.set(true);
    this.allocationService.getAllocations(merchantId).subscribe({
      next: (rows) => {
        this.allocations.set(rows);
        this.allocationsLoading.set(false);
        this.tryOpenDispatchFromQuery(rows);
      },
      error: () => {
        this.allocations.set([]);
        this.allocationsLoading.set(false);
      },
    });
  }

  private tryOpenDispatchFromQuery(rows: MerchantAllocation[]): void {
    const allocationId = this.route.snapshot.queryParamMap.get('dispatchAllocation');
    if (!allocationId) return;

    const allocation = rows.find((row) => row.id === allocationId);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { dispatchAllocation: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });

    if (!allocation) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Allocation Not Found',
        detail: 'The stock request allocation was not found on this merchant.',
      });
      return;
    }

    if (!this.canDispatch(allocation)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Cannot Dispatch',
        detail: this.isHandoverBlocking(allocation)
          ? 'Handover is in progress for this allocation.'
          : 'Only PENDING allocations can be dispatched.',
      });
      return;
    }

    this.onDispatch(allocation);
  }

  private loadStockBalance(merchantId: string): void {
    this.stockBalanceLoading.set(true);
    this.stockBalanceService.getMerchantStockBalance(merchantId).subscribe({
      next: (detail) => {
        this.stockBalance.set(detail);
        this.stockBalanceLoading.set(false);
      },
      error: () => {
        this.stockBalance.set(null);
        this.stockBalanceLoading.set(false);
      },
    });
  }

  // Allocation actions
  onDispatch(allocation: MerchantAllocation): void {
    this.selectedAllocation.set(allocation);
    this.dispatchNotes.set('');
    this.trackingReference.set('');
    this.showDispatchModal.set(true);
  }

  onMarkInTransit(allocation: MerchantAllocation): void {
    this.selectedAllocation.set(allocation);
    this.showInTransitModal.set(true);
  }

  onMarkDelivered(allocation: MerchantAllocation): void {
    this.selectedAllocation.set(allocation);
    this.showDeliveredModal.set(true);
  }

  handleDispatchConfirm(): void {
    const merchantId = this.merchant()?.id;
    const allocation = this.selectedAllocation();
    if (!merchantId || !allocation) return;

    this.dispatchLoading.set(true);
    this.allocationService
      .dispatchAllocation(merchantId, allocation.id, {
        dispatchNotes: this.dispatchNotes().trim() || undefined,
        trackingReference: this.trackingReference().trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.dispatchLoading.set(false);
          this.showDispatchModal.set(false);
          this.selectedAllocation.set(null);
          this.loadAllocations(merchantId);
          this.messageService.add({
            severity: 'success',
            summary: 'Stock Dispatched',
            detail: `${allocation.productName} has been dispatched to the merchant.`,
          });
        },
        error: (err) => {
          this.dispatchLoading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Dispatch Failed',
            detail: err?.error?.message ?? 'Failed to dispatch allocation',
          });
        },
      });
  }

  handleInTransitConfirm(event: { confirmed: boolean }): void {
    if (event.confirmed) {
      this.updateAllocationStatus('IN_TRANSIT');
    }
    this.showInTransitModal.set(false);
  }

  handleDeliveredConfirm(event: { confirmed: boolean }): void {
    if (event.confirmed) {
      this.updateAllocationStatus('DELIVERED');
    }
    this.showDeliveredModal.set(false);
  }

  private updateAllocationStatus(status: 'IN_TRANSIT' | 'DELIVERED'): void {
    const merchantId = this.merchant()?.id;
    const allocation = this.selectedAllocation();
    if (!merchantId || !allocation) return;

    this.statusUpdateLoading.set(true);
    this.allocationService.updateAllocationStatus(merchantId, allocation.id, status).subscribe({
      next: () => {
        this.statusUpdateLoading.set(false);
        this.selectedAllocation.set(null);
        this.loadAllocations(merchantId);
        const label = status === 'IN_TRANSIT' ? 'In Transit' : 'Delivered';
        this.messageService.add({
          severity: 'success',
          summary: 'Status Updated',
          detail: `Allocation marked as ${label}.`,
        });
      },
      error: (err) => {
        this.statusUpdateLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Update Failed',
          detail: err?.error?.message ?? 'Failed to update allocation status',
        });
      },
    });
  }

  handleDispatchCancel(): void {
    this.showDispatchModal.set(false);
    this.selectedAllocation.set(null);
    this.dispatchNotes.set('');
    this.trackingReference.set('');
  }

  canDispatch(allocation: MerchantAllocation): boolean {
    if (allocation.status !== 'PENDING') return false;
    return !this.allocationService.isHandoverBlockingDispatch(allocation.handoverStatus);
  }

  canCancel(allocation: MerchantAllocation): boolean {
    return this.canDispatch(allocation);
  }

  onCancelAllocation(allocation: MerchantAllocation): void {
    this.selectedAllocation.set(allocation);
    this.showCancelAllocationModal.set(true);
  }

  handleCancelAllocationConfirm(event: { confirmed: boolean; reason?: string }): void {
    if (!event.confirmed) {
      this.showCancelAllocationModal.set(false);
      this.selectedAllocation.set(null);
      return;
    }

    const merchantId = this.merchant()?.id;
    const allocation = this.selectedAllocation();
    if (!merchantId || !allocation) return;

    this.cancelAllocationLoading.set(true);
    this.allocationService
      .cancelAllocation(merchantId, allocation.id, {
        reason: (event.reason ?? '').trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.cancelAllocationLoading.set(false);
          this.showCancelAllocationModal.set(false);
          this.selectedAllocation.set(null);
          this.loadAllocations(merchantId);
          this.messageService.add({
            severity: 'success',
            summary: 'Allocation Cancelled',
            detail: `${allocation.productName} was cancelled.`,
          });
        },
        error: (err) => {
          this.cancelAllocationLoading.set(false);
          this.messageService.add({
            severity: 'error',
            summary: 'Cancel Failed',
            detail: err?.error?.message ?? 'Failed to cancel allocation',
          });
        },
      });
  }

  isHandoverBlocking(allocation: MerchantAllocation): boolean {
    return (
      allocation.status === 'PENDING' &&
      this.allocationService.isHandoverBlockingDispatch(allocation.handoverStatus)
    );
  }

  hasActiveHandover(allocation: MerchantAllocation): boolean {
    const status = allocation.handoverStatus;
    return !!status && status !== 'NONE';
  }

  canMarkInTransit(allocation: MerchantAllocation): boolean {
    return allocation.status === 'DISPATCHED';
  }

  canMarkDelivered(allocation: MerchantAllocation): boolean {
    return allocation.status === 'IN_TRANSIT';
  }

  getAllocationStatusLabel(status: AllocationStatus): string {
    return this.allocationService.getAllocationStatusLabel(status);
  }

  getHandoverStatusLabel(status: HandoverStatus): string {
    return this.allocationService.getHandoverStatusLabel(status);
  }

  getAllocationSourceLabel(source: AllocationSource | string): string {
    return this.allocationService.getAllocationSourceLabel(source);
  }

  getAllocationSourceClass(source: AllocationSource | string): string {
    const map: Record<AllocationSource, string> = {
      CATEGORY: 'bg-slate-50 text-slate-600 border-slate-200',
      MERCHANT_REQUEST: 'bg-amber-50 text-amber-700 border-amber-200',
      DISPUTE_REMAINDER: 'bg-purple-50 text-purple-700 border-purple-200',
      ADMIN_REFILL: 'bg-teal-50 text-teal-700 border-teal-200',
    };
    return map[source as AllocationSource] ?? 'bg-gray-50 text-gray-500 border-gray-200';
  }

  getHandoverStatusClass(status: HandoverStatus): string {
    const map: Record<HandoverStatus, string> = {
      NONE: 'bg-gray-50 text-gray-500 border-gray-200',
      REQUESTED: 'bg-amber-50 text-amber-700 border-amber-200',
      SUPPLIER_APPROVED: 'bg-blue-50 text-blue-700 border-blue-200',
      ADMIN_APPROVED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      READY_FOR_PICKUP: 'bg-purple-50 text-purple-700 border-purple-200',
      COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      REJECTED: 'bg-red-50 text-red-700 border-red-200',
    };
    return map[status] ?? 'bg-gray-50 text-gray-500 border-gray-200';
  }

  getAllocationStatusClass(status: AllocationStatus): string {
    const map: Record<AllocationStatus, string> = {
      PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
      DISPATCHED: 'bg-blue-50 text-blue-700 border-blue-200',
      IN_TRANSIT: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      DELIVERED: 'bg-purple-50 text-purple-700 border-purple-200',
      RECEIVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      ACCEPTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      CANCELLED: 'bg-gray-50 text-gray-500 border-gray-200',
    };
    return map[status] ?? 'bg-gray-50 text-gray-500 border-gray-200';
  }

  formatAllocationDate(dateStr: string | null): string {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  // Action openers
  onApprove() {
    this.showApproveModal.set(true);
  }
  onReject() { this.showRejectModal.set(true); }
  onSuspend() { this.showSuspendModal.set(true); }
  onReactivate() { this.showReactivateModal.set(true); }
  onRefill() {
    const merchantId = this.merchant()?.id;
    if (!merchantId) return;

    this.categoryConfigService.loadConfigs().subscribe(() => {
      const error = this.categoryConfigService.error();
      if (error) {
        this.messageService.add({ severity: 'error', summary: 'Could not load catalogue', detail: error });
        return;
      }

      this.loadRestockCatalog(merchantId, () => {
        this.buildRefillRowsFromCatalog();
        if (this.refillRows().length === 0) {
          this.messageService.add({
            severity: 'warn',
            summary: 'No restock products',
            detail: 'No active catalog products are available for this merchant.',
          });
          return;
        }
        this.showRefillModal.set(true);
      });
    });
  }

  private loadRestockCatalog(merchantId: string, onSuccess?: () => void): void {
    this.restockCatalogLoading.set(true);
    this.merchantService.getRestockProducts(merchantId).subscribe({
      next: (items) => {
        this.restockCatalogLoading.set(false);
        this.restockCatalogProducts.set(items);
        onSuccess?.();
      },
      error: (err) => {
        this.restockCatalogLoading.set(false);
        this.restockCatalogProducts.set([]);
        this.messageService.add({
          severity: 'error',
          summary: 'Could not load restock products',
          detail: err?.error?.message ?? 'Failed to load merchant catalog products.',
        });
      },
    });
  }

  private buildRefillRowsFromCatalog(): void {
    const config = this.merchantCategoryConfig();
    const products = this.productService.products();
    const onboarding = Array.isArray(config?.onboardingItems) ? config!.onboardingItems : [];

    this.refillRows.set(
      this.restockCatalogProducts().map((item) => {
        const configItem = onboarding.find((entry) => entry.productId === item.id);
        const adminProduct = products.find((p) => p.id === item.id);
        const configDefaultQuantity = Math.max(1, Number(configItem?.quantity) || 1);
        return {
          productId: item.id,
          productName: item.name,
          quantity: configDefaultQuantity,
          configDefaultQuantity,
          available: Math.max(0, Number(adminProduct?.adminPoolQuantity ?? 0)),
          selected: false,
        };
      }),
    );
  }

  selectAllRefillProducts(): void {
    this.refillRows.update((rows) => rows.map((row) => ({ ...row, selected: true })));
  }

  deselectAllRefillProducts(): void {
    this.refillRows.update((rows) => rows.map((row) => ({ ...row, selected: false })));
  }

  resetRefillQuantitiesToConfig(): void {
    this.refillRows.update((rows) =>
      rows.map((row) => ({ ...row, quantity: row.configDefaultQuantity }))
    );
  }

  useConfigQuantitiesForRefill(): void {
    this.refillRows.update((rows) =>
      rows.map((row) => ({
        ...row,
        selected: true,
        quantity: row.configDefaultQuantity,
      }))
    );
  }

  isRefillQuantityCustom(row: { quantity: number; configDefaultQuantity: number }): boolean {
    return row.quantity !== row.configDefaultQuantity;
  }

  toggleRefillProduct(productId: string, selected: boolean): void {
    this.refillRows.update((rows) =>
      rows.map((row) => (row.productId === productId ? { ...row, selected } : row))
    );
  }

  onRefillQuantityChange(productId: string, value: string | number): void {
    const qty = Math.max(1, Math.floor(Number(value) || 1));
    this.refillRows.update((rows) =>
      rows.map((row) => (row.productId === productId ? { ...row, quantity: qty } : row))
    );
  }

  onRefillSelectionChange(event: Event, productId: string): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.toggleRefillProduct(productId, checked);
  }

  onAssignProduct() {
    const merchantId = this.merchant()?.id;
    if (!merchantId) return;

    this.selectedProduct.set(null);
    this.loadRestockCatalog(merchantId, () => {
      this.showAssignProductModal.set(true);
    });
  }
  onRemoveProduct(productId: string, productName: string) {
    this.productToRemove.set({ id: productId, name: productName });
    this.showRemoveProductModal.set(true);
  }

  onAssignProductSelectionChange(event: Event): void {
    const productId = (event.target as HTMLSelectElement).value;
    const item = this.assignableProducts().find((p) => p.id === productId) ?? null;
    this.selectedProduct.set(
      item
        ? ({ id: item.id, name: item.name, sku: item.sku, status: 'ACTIVE' } as Product)
        : null,
    );
  }

  // Confirmation handlers
  handleApproveConfirm(event: { confirmed: boolean; reason?: string }) {
    if (event.confirmed) {
      const id = this.merchant()?.id;
      if (id) {
        this.approveLoading.set(true);
        this.merchantService.approveMerchant(id).subscribe({
          next: () => {
            this.approveLoading.set(false);
            this.refreshMerchant(id);
            this.messageService.add({ severity: 'success', summary: 'Merchant Approved', detail: 'The merchant has been approved successfully' });
          },
          error: (err) => {
            this.approveLoading.set(false);
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message ?? 'Failed to approve merchant' });
          }
        });
      }
    }
    this.showApproveModal.set(false);
  }

  handleRejectConfirm(event: { confirmed: boolean; reason?: string }) {
    if (event.confirmed && event.reason) {
      const id = this.merchant()?.id;
      if (id) {
        this.rejectLoading.set(true);
        this.merchantService.rejectMerchant(id, event.reason).subscribe({
          next: () => {
            this.rejectLoading.set(false);
            this.refreshMerchant(id);
            this.messageService.add({ severity: 'warn', summary: 'Merchant Rejected', detail: 'The merchant application has been rejected' });
          },
          error: (err) => {
            this.rejectLoading.set(false);
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message ?? 'Failed to reject merchant' });
          }
        });
      }
    }
    this.showRejectModal.set(false);
  }

  handleSuspendConfirm(event: { confirmed: boolean; reason?: string }) {
    if (event.confirmed) {
      const id = this.merchant()?.id;
      if (id) {
        this.suspendLoading.set(true);
        this.merchantService.suspendMerchant(id, event.reason).subscribe({
          next: () => {
            this.suspendLoading.set(false);
            this.refreshMerchant(id);
            this.messageService.add({ severity: 'warn', summary: 'Merchant Suspended', detail: 'The merchant has been suspended' });
          },
          error: (err) => {
            this.suspendLoading.set(false);
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message ?? 'Failed to suspend merchant' });
          }
        });
      }
    }
    this.showSuspendModal.set(false);
  }

  handleReactivateConfirm(event: { confirmed: boolean; reason?: string }) {
    if (event.confirmed) {
      const id = this.merchant()?.id;
      if (id) {
        this.reactivateLoading.set(true);
        this.merchantService.reactivateMerchant(id).subscribe({
          next: () => {
            this.reactivateLoading.set(false);
            this.refreshMerchant(id);
            this.messageService.add({ severity: 'success', summary: 'Merchant Reactivated', detail: 'The merchant has been reactivated successfully' });
          },
          error: (err) => {
            this.reactivateLoading.set(false);
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message ?? 'Failed to reactivate merchant' });
          }
        });
      }
    }
    this.showReactivateModal.set(false);
  }

  handleAssignProductConfirm(event: { confirmed: boolean; reason?: string }) {
    if (event.confirmed) {
      const merchantId = this.merchant()?.id;
      const productId = this.selectedProduct()?.id;
      if (merchantId && productId) {
        this.assignProductLoading.set(true);
        this.merchantService.assignProduct(merchantId, productId).subscribe({
          next: () => {
            this.assignProductLoading.set(false);
            this.showAssignProductModal.set(false);
            this.refreshMerchant(merchantId);
            this.messageService.add({ severity: 'success', summary: 'Product Assigned', detail: 'Product has been assigned to merchant' });
          },
          error: (err) => {
            this.assignProductLoading.set(false);
            const merchantId = this.merchant()?.id;
            if (merchantId) {
              this.loadRestockCatalog(merchantId);
            }
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message ?? 'Failed to assign product' });
          }
        });
      } else {
        this.showAssignProductModal.set(false);
      }
    } else {
      this.showAssignProductModal.set(false);
    }
  }

  handleRefillConfirm(): void {
    const id = this.merchant()?.id;
    if (!id || !this.canConfirmRefill()) return;

    const items: MerchantRefillItem[] = this.selectedRefillItems().map((row) => ({
      productId: row.productId,
      quantity: row.quantity,
    }));

    this.refillLoading.set(true);
    this.merchantService.refillMerchant(id, { items }).subscribe({
      next: (res) => {
        this.refillLoading.set(false);
        this.showRefillModal.set(false);
        this.refillRows.set([]);
        this.refreshMerchant(id);
        const allocationsCount = Array.isArray(res?.allocationIds) ? res.allocationIds.length : 0;
        this.messageService.add({
          severity: 'success',
          summary: 'Restock Created',
          detail: allocationsCount > 0
            ? `Created ${allocationsCount} allocation(s). Dispatch each from Stock Allocations below.`
            : (res?.message ?? 'Merchant restock completed successfully')
        });
        this.loadAllocations(id);
      },
      error: (err) => {
        this.refillLoading.set(false);
        const merchantId = this.merchant()?.id;
        if (merchantId) {
          this.loadRestockCatalog(merchantId, () => this.buildRefillRowsFromCatalog());
        }
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message ?? 'Failed to restock merchant',
        });
      }
    });
  }

  handleRemoveProductConfirm(event: { confirmed: boolean; reason?: string }) {
    if (event.confirmed) {
      const merchantId = this.merchant()?.id;
      const product = this.productToRemove();
      if (merchantId && product) {
        this.removeProductLoading.set(true);
        this.merchantService.removeProduct(merchantId, product.id).subscribe({
          next: () => {
            this.removeProductLoading.set(false);
            this.showRemoveProductModal.set(false);
            this.productToRemove.set(null);
            this.refreshMerchant(merchantId);
            this.messageService.add({ severity: 'success', summary: 'Product Removed', detail: 'Product has been removed from merchant' });
          },
          error: (err) => {
            this.removeProductLoading.set(false);
            this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.message ?? 'Failed to remove product' });
          }
        });
      }
    } else {
      this.showRemoveProductModal.set(false);
      this.productToRemove.set(null);
    }
  }

  handleModalCancel(modalName: 'approve' | 'reject' | 'suspend' | 'reactivate' | 'refill' | 'assignProduct' | 'removeProduct') {
    switch (modalName) {
      case 'approve': this.showApproveModal.set(false); break;
      case 'reject': this.showRejectModal.set(false); break;
      case 'suspend': this.showSuspendModal.set(false); break;
      case 'reactivate': this.showReactivateModal.set(false); break;
      case 'refill':
        this.showRefillModal.set(false);
        this.refillRows.set([]);
        break;
      case 'assignProduct': this.showAssignProductModal.set(false); break;
      case 'removeProduct': 
        this.showRemoveProductModal.set(false);
        this.productToRemove.set(null);
        break;
    }
  }

  // Utility methods
  getDisplayName(merchant: Merchant): string {
    return this.merchantService.getMerchantDisplayName(merchant);
  }

  getDisplayStatus(status: MerchantStatus): 'Pending' | 'Active' | 'Suspended' {
    return this.merchantService.getDisplayStatus(status);
  }

  getDisplayType(type: string): string {
    return this.merchantService.getDisplayType(type as any);
  }

  getTypeIcon(type: string): string {
    return type === 'PICKUP_POINT' ? 'pi pi-map-marker' : 'pi pi-truck';
  }

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}
