import {
  Component,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy,
  OnInit,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import {
  ReactiveFormsModule,
  FormsModule,
  FormBuilder,
  FormGroup,
  FormArray,
  AbstractControl,
  Validators,
} from '@angular/forms';
import { MerchantCategoryConfigService } from '../services/merchant-category-config.service';
import { AdminProductsService } from '../../products/services/admin-products.service';
import {
  MerchantCategoryConfig,
  MerchantCategoryType,
  OnboardingItem,
  UnpaidSellableItemWrite,
  UpdateMerchantCategoryConfigBody,
  UpdateMerchantCategoryConfigResult,
  isPositiveIntegerQuantity,
} from '../../../core/models/merchant-category-config.model';
import {
  getMerchantCategoryTypeLabel,
  isMerchantCategoryType,
  normalizeMerchantCategoryType,
  LEGACY_MERCHANT_CATEGORY_OLD_REGIONAL,
} from '../../../core/utils/merchant-type.util';
import { PermissionService } from '../../../core/services/permission.service';
import { Feature } from '../../../core/models/admin-permission.model';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';

interface SellListEditorRow {
  productId: string;
  productName: string;
  quantity: number | null;
  outsideCatalogue: boolean;
}

@Component({
  selector: 'app-merchant-category-config-edit',
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    FormsModule,
    ButtonModule,
    ToastModule,
    TooltipModule,
  ],
  templateUrl: './merchant-category-config-edit.component.html',
  providers: [MessageService],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MerchantCategoryConfigEditComponent implements OnInit {
  private configService = inject(MerchantCategoryConfigService);
  private productService = inject(AdminProductsService);
  private permission = inject(PermissionService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);

  merchantType = signal<MerchantCategoryType | null>(null);
  config = signal<MerchantCategoryConfig | null>(null);
  loading = signal(true);
  saving = this.configService.saving;
  isNewConfig = signal(false);

  isViewOnly = computed(() => !this.permission.canEdit(Feature.Merchants));
  activeProducts = computed(() =>
    this.productService.products().filter((p) => p.status === 'ACTIVE')
  );
  catalogueProductIds = computed(() => {
    const cfg = this.config();
    const ids = new Set<string>();
    for (const item of cfg?.onboardingItems ?? []) {
      if (item.productId) {
        ids.add(item.productId);
      }
    }
    return ids;
  });
  sellListRows = signal<SellListEditorRow[]>([]);
  addableCatalogueProducts = computed(() => {
    const rowIds = new Set(this.sellListRows().map((row) => row.productId));
    const catalogueIds = this.catalogueProductIds();
    return this.activeProducts().filter(
      (product) => catalogueIds.has(product.id) && !rowIds.has(product.id),
    );
  });
  sellListQuantitiesValid = computed(() =>
    this.sellListRows().every((row) => isPositiveIntegerQuantity(row.quantity)),
  );
  loadingProducts = this.productService.loadingProducts;

  sellListDirty = signal(false);
  sellListUnset = signal(true);
  sellListProductToAdd = signal('');
  sellListAttemptedSave = signal(false);

  form!: FormGroup;

  ngOnInit() {
    this.initForm();

    const rawType = this.route.snapshot.paramMap.get('type');
    if (rawType === LEGACY_MERCHANT_CATEGORY_OLD_REGIONAL) {
      void this.router.navigate(['/admin/merchants/category-config', 'REGIONAL'], {
        replaceUrl: true,
      });
      return;
    }
    const type = normalizeMerchantCategoryType(rawType);
    if (!type || !isMerchantCategoryType(type)) {
      void this.router.navigate(['/admin/merchants/category-config']);
      return;
    }
    this.merchantType.set(type);

    if (this.isViewOnly()) {
      this.messageService.add({
        severity: 'info',
        summary: 'View-Only Mode',
        detail: 'You have view-only access. Contact an administrator to make changes.'
      });
    }

    this.productService.loadProducts({ status: 'ACTIVE', limit: 500 }).subscribe();

    this.configService.loadConfigs().subscribe((configs) => {
      const cfg = configs.find((c) => c.merchantType === type);
      this.loading.set(false);
      if (cfg) {
        this.config.set(cfg);
        this.populateForm(cfg);
      } else {
        this.isNewConfig.set(true);
        if (!this.isViewOnly()) {
          this.messageService.add({
            severity: 'info',
            summary: 'New Configuration',
            detail: `No config yet for ${this.getTypeLabel(type)} merchants. Set values below and click Save to create it.`
          });
        }
      }
    });
  }

  private initForm() {
    this.form = this.fb.group({
      deliveryCommissionPct: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
      productCommissionPct: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
      registrationFeeNGN: [null as number | null],
      registrationPV: [null as number | null, [Validators.min(0)]],
      onboardingItems: this.fb.array([]),
    });
  }

  formatRegistrationFeeInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/[^0-9]/g, '');
    if (!digits) {
      input.value = '';
      this.form.get('registrationFeeNGN')!.setValue('', { emitEvent: false });
      return;
    }
    const formatted = Number(digits).toLocaleString('en-US');
    input.value = formatted;
    this.form.get('registrationFeeNGN')!.setValue(formatted, { emitEvent: false });
  }

  private populateForm(cfg: MerchantCategoryConfig) {
    this.form.patchValue({
      deliveryCommissionPct: cfg.deliveryCommissionPct,
      productCommissionPct: cfg.productCommissionPct,
      registrationFeeNGN: cfg.registrationFeeNGN != null
        ? Number(cfg.registrationFeeNGN).toLocaleString('en-US')
        : null,
      registrationPV: cfg.registrationPV,
    });

    this.onboardingItems.clear();
    if (cfg.onboardingItems?.length) {
      cfg.onboardingItems.forEach((item) => this.addOnboardingItem(item));
    }
    this.populateSellList(cfg);
  }

  private populateSellList(cfg: MerchantCategoryConfig) {
    const items = cfg.unpaidSellableItems;
    const catalogueIds = new Set(cfg.onboardingItems?.map((item) => item.productId) ?? []);
    if (items === null || items === undefined) {
      this.sellListUnset.set(true);
      this.sellListRows.set([]);
    } else {
      this.sellListUnset.set(false);
      this.sellListRows.set(
        items.map((item) => ({
          productId: item.productId,
          productName: item.productName ?? this.getSavedProductName(cfg, item.productId),
          quantity: item.quantity,
          outsideCatalogue: !catalogueIds.has(item.productId),
        })),
      );
    }
    this.sellListDirty.set(false);
    this.sellListAttemptedSave.set(false);
    this.sellListProductToAdd.set('');
  }

  private refreshConfigFromService() {
    const type = this.merchantType();
    if (!type) return;
    const cfg = this.configService.getConfigByType(type);
    if (cfg) {
      this.config.set(cfg);
      this.populateSellList(cfg);
    }
  }

  onAddSellListProduct() {
    const id = this.sellListProductToAdd();
    if (!id || !this.catalogueProductIds().has(id)) return;
    if (this.sellListRows().some((row) => row.productId === id)) {
      this.sellListProductToAdd.set('');
      return;
    }
    this.sellListRows.set([
      ...this.sellListRows(),
      {
        productId: id,
        productName: this.getProductName(id),
        quantity: null,
        outsideCatalogue: false,
      },
    ]);
    this.sellListProductToAdd.set('');
    this.markSellListChanged();
    this.cdr.markForCheck();
  }

  onRemoveSellListProduct(productId: string) {
    if (this.isViewOnly()) return;
    this.sellListRows.set(this.sellListRows().filter((row) => row.productId !== productId));
    this.markSellListChanged();
  }

  onSellListQuantityInput(productId: string, raw: string) {
    const trimmed = raw.trim();
    const quantity = trimmed === '' ? null : Number(trimmed);
    this.sellListRows.set(
      this.sellListRows().map((row) =>
        row.productId === productId
          ? { ...row, quantity: Number.isFinite(quantity) ? quantity : null }
          : row,
      ),
    );
    this.markSellListChanged();
  }

  isSellListQuantityInvalid(row: SellListEditorRow): boolean {
    return this.sellListAttemptedSave() && !isPositiveIntegerQuantity(row.quantity);
  }

  catalogueQuantityFor(productId: string): number | null {
    const item = this.config()?.onboardingItems?.find((entry) => entry.productId === productId);
    const quantity = item?.quantity;
    return isPositiveIntegerQuantity(quantity) ? quantity : null;
  }

  onUseCatalogueQuantity(productId: string) {
    const quantity = this.catalogueQuantityFor(productId);
    if (quantity == null || this.isViewOnly()) return;
    this.sellListRows.set(
      this.sellListRows().map((row) =>
        row.productId === productId ? { ...row, quantity } : row,
      ),
    );
    this.markSellListChanged();
  }

  private markSellListChanged() {
    this.sellListDirty.set(true);
    this.sellListUnset.set(false);
  }

  private buildCommissionBody(): UpdateMerchantCategoryConfigBody | null {
    if (this.form.invalid) return null;
    const value = this.form.value;
    const rawFee = value.registrationFeeNGN;
    const parsedFee = rawFee ? parseFloat(rawFee.toString().replace(/,/g, '')) : null;
    return {
      deliveryCommissionPct: value.deliveryCommissionPct,
      productCommissionPct: value.productCommissionPct,
      registrationFeeNGN: parsedFee != null && !isNaN(parsedFee) ? parsedFee : null,
      registrationPV:
        value.registrationPV != null && value.registrationPV !== ''
          ? Number(value.registrationPV)
          : null,
      onboardingItems:
        value.onboardingItems?.map((item: OnboardingItem) => ({
          productId: item.productId,
          quantity: item.quantity,
        })) ?? [],
    };
  }

  private buildSellListItems(): UnpaidSellableItemWrite[] | null {
    this.sellListAttemptedSave.set(true);
    const items: UnpaidSellableItemWrite[] = [];
    const seen = new Set<string>();
    for (const row of this.sellListRows()) {
      if (!row.productId || seen.has(row.productId)) {
        continue;
      }
      if (!isPositiveIntegerQuantity(row.quantity)) {
        this.messageService.add({
          severity: 'error',
          summary: 'Quantity required',
          detail: 'Enter a positive integer quantity for every old-price product before saving.',
        });
        return null;
      }
      seen.add(row.productId);
      items.push({ productId: row.productId, quantity: row.quantity });
    }
    return items;
  }

  private appendConfigResultToasts(result: UpdateMerchantCategoryConfigResult) {
    const parts: string[] = [];
    if (result.merchantsUpdated != null && result.merchantsUpdated > 0) {
      parts.push(
        `${result.merchantsUpdated} merchant${result.merchantsUpdated === 1 ? '' : 's'} updated`,
      );
    }
    if (result.allocationsCreated != null && result.allocationsCreated > 0) {
      parts.push(
        `${result.allocationsCreated} allocation${result.allocationsCreated === 1 ? '' : 's'} created`,
      );
    }
    if (result.catalogueDeactivated != null && result.catalogueDeactivated > 0) {
      parts.push(
        `${result.catalogueDeactivated} catalogue item${result.catalogueDeactivated === 1 ? '' : 's'} deactivated`,
      );
    }
    if (result.catalogueReactivated != null && result.catalogueReactivated > 0) {
      parts.push(
        `${result.catalogueReactivated} catalogue item${result.catalogueReactivated === 1 ? '' : 's'} reactivated`,
      );
    }
    return parts;
  }

  get onboardingItems(): FormArray {
    return this.form.get('onboardingItems') as FormArray;
  }

  addOnboardingItem(item?: OnboardingItem) {
    const group = this.fb.group({
      productId: [item?.productId ?? '', Validators.required],
      quantity: [item?.quantity ?? 1, [Validators.required, Validators.min(1)]],
    });
    this.onboardingItems.push(group);
    this.onboardingItems.markAsDirty();
    this.form.updateValueAndValidity();
    this.cdr.markForCheck();
  }

  removeOnboardingItem(index: number) {
    if (index < 0 || index >= this.onboardingItems.length) return;
    this.onboardingItems.removeAt(index);
    this.onboardingItems.markAsDirty();
    this.form.updateValueAndValidity();
    this.cdr.markForCheck();
  }

  asFormGroup(control: AbstractControl): FormGroup {
    return control as FormGroup;
  }

  getProductName(productId: string): string {
    const product = this.productService.products().find((p) => p.id === productId);
    return product ? `${product.name} (${product.sku})` : productId;
  }

  private getSavedProductName(cfg: MerchantCategoryConfig, productId: string): string {
    const saved = cfg.unpaidSellableProducts?.find((product) => product.productId === productId);
    return saved?.productName ?? this.getProductName(productId);
  }

  onSave() {
    if (this.form.invalid || !this.merchantType()) return;

    this.form.markAllAsTouched();

    const body = this.buildCommissionBody();
    if (!body) return;

    if (this.sellListDirty()) {
      const items = this.buildSellListItems();
      if (!items) return;
      body.unpaidSellableItems = items;
    }

    this.configService.updateConfig(this.merchantType()!, body).subscribe({
      next: (result) => {
        this.refreshConfigFromService();
        this.showConfigSaveSuccess(result, 'Config Updated');
      },
      error: (err) => this.showConfigSaveError(err),
    });
  }

  onSaveSellList() {
    if (this.form.invalid || !this.merchantType()) return;

    const body = this.buildCommissionBody();
    if (!body) return;

    const items = this.buildSellListItems();
    if (!items) return;
    body.unpaidSellableItems = items;

    this.configService.updateConfig(this.merchantType()!, body).subscribe({
      next: (result) => {
        this.refreshConfigFromService();
        this.showConfigSaveSuccess(result, 'Sell list saved');
      },
      error: (err) => this.showConfigSaveError(err),
    });
  }

  onClearSellList() {
    if (!this.merchantType() || this.isViewOnly()) return;
    const label = this.getTypeLabel(this.merchantType()!);
    const ok = window.confirm(
      `Clear the unpaid-merchant sell list for ${label}? Unpaid merchants will not be restricted until you save a new list.`,
    );
    if (!ok) return;

    const body = this.buildCommissionBody();
    if (!body) return;

    body.unpaidSellableItems = null;

    this.configService.updateConfig(this.merchantType()!, body).subscribe({
      next: (result) => {
        this.refreshConfigFromService();
        this.showConfigSaveSuccess(result, 'Sell list cleared');
      },
      error: (err) => this.showConfigSaveError(err),
    });
  }

  private showConfigSaveSuccess(result: UpdateMerchantCategoryConfigResult, summary: string) {
    let detail =
      result.message ??
      `${this.getTypeLabel(this.merchantType()!)} merchant category config updated successfully`;
    const parts = this.appendConfigResultToasts(result);
    if (parts.length > 0) {
      detail = `${detail} (${parts.join(', ')}).`;
    }
    this.sellListDirty.set(false);
    this.messageService.add({
      severity: 'success',
      summary,
      detail,
    });
  }

  private showConfigSaveError(err: { error?: { message?: string } }) {
    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail: err?.error?.message ?? 'Failed to update config',
    });
  }

  onCancel() {
    this.router.navigate(['/admin/merchants/category-config']);
  }

  getTypeLabel = getMerchantCategoryTypeLabel;

  getTypeIcon(type: MerchantCategoryType): string {
    const map: Record<MerchantCategoryType, string> = {
      REGIONAL: 'pi pi-map-marker',
      NATIONAL: 'pi pi-flag',
      GLOBAL: 'pi pi-globe',
    };
    return map[type] ?? 'pi pi-cog';
  }

  isFieldInvalid(fieldName: string): boolean {
    const control = this.form.get(fieldName);
    return !!control && control.invalid && control.touched;
  }
}
