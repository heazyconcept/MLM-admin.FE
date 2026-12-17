import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { InputTextModule } from 'primeng/inputtext';
import { WithdrawalRequest } from '../services/withdrawal.service';

export type ActionType = 'Approve' | 'Reject' | 'MarkProcessing' | 'MarkPaid';

@Component({
  selector: 'app-withdrawal-action-modal',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    TextareaModule,
    InputTextModule
  ],
  templateUrl: './withdrawal-action-modal.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WithdrawalActionModalComponent {
  visible = input<boolean>(false);
  withdrawal = input<WithdrawalRequest | null | undefined>(null);
  action = input<ActionType | null>(null);
  loading = input<boolean>(false);
  
  confirmed = output<{ action: ActionType, reason?: string, payoutReference?: string }>();
  cancelled = output<void>();

  reasonControl = new FormControl('');
  payoutReferenceControl = new FormControl('');

  get title(): string {
    switch (this.action()) {
      case 'Approve': return 'Approve Withdrawal';
      case 'Reject': return 'Reject Withdrawal';
      case 'MarkProcessing': return 'Mark as Processing';
      case 'MarkPaid': return 'Confirm Payment';
      default: return 'Confirm Action';
    }
  }

  get icon(): string {
    switch (this.action()) {
      case 'Approve': return 'pi pi-check-circle';
      case 'Reject': return 'pi pi-times-circle';
      case 'MarkProcessing': return 'pi pi-sync';
      case 'MarkPaid': return 'pi pi-money-bill';
      default: return 'pi pi-info-circle';
    }
  }

  get colorClass(): string {
    switch (this.action()) {
      case 'Approve': return 'text-green-600 bg-green-50';
      case 'Reject': return 'text-red-600 bg-red-50';
      case 'MarkProcessing': return 'text-blue-600 bg-blue-50';
      case 'MarkPaid': return 'text-green-600 bg-green-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  }

  get isIrreversible(): boolean {
    return this.action() === 'Reject' || this.action() === 'MarkPaid';
  }

  get message(): string {
    const w = this.withdrawal();
    if (!w) return '';
    
    switch (this.action()) {
      case 'Approve': {
        const wallet = `${w.currency} ${w.amount.toLocaleString()}`;
        const bank = `${w.currency} ${w.netPayout.toLocaleString()}`;
        if (w.feeAmount != null) {
          const fee = `${w.currency} ${w.feeAmount.toLocaleString()}`;
          return `Approve withdrawal for ${w.userName}? Wallet debit ${wallet}. Fee ${fee}. Bank payout ${bank}.`;
        }
        return `Approve withdrawal for ${w.userName}? Wallet debit ${wallet}. Bank payout ${bank}.`;
      }
      case 'Reject': 
        return `You are about to reject the withdrawal request for ${w.userName}. This action requires a reason.`;
      case 'MarkProcessing': 
        return `Change status to Processing for request ${w.id}? This indicates the payout is being handled.`;
      case 'MarkPaid': 
        return `Confirm that the payment of ${w.currency} ${w.netPayout.toLocaleString()} has been successfully sent.`;
      default: 
        return 'Are you sure you want to proceed?';
    }
  }

  get confirmLabel(): string {
    switch (this.action()) {
      case 'Approve': return 'Yes, Approve';
      case 'Reject': return 'Reject Request';
      case 'MarkProcessing': return 'Start Processing';
      case 'MarkPaid': return 'Confirm Paid';
      default: return 'Confirm';
    }
  }

  get confirmSeverity(): 'success' | 'danger' | 'info' | 'warn' | 'secondary' {
    switch (this.action()) {
      case 'Reject': return 'danger';
      case 'MarkProcessing': return 'info';
      default: return 'success';
    }
  }

  onConfirm() {
    if (this.loading()) {
      return;
    }
    const action = this.action();
    const reasonValue = this.reasonControl.value || '';
    const payoutReferenceValue = this.payoutReferenceControl.value || '';
    if (action === 'Reject' && !reasonValue.trim()) {
      return;
    }
    if (action === 'MarkPaid' && !payoutReferenceValue.trim()) {
      return;
    }
    
    if (action) {
      this.confirmed.emit({ 
        action: action, 
        reason: action === 'Reject' ? reasonValue.trim() : undefined,
        payoutReference: action === 'MarkPaid' ? payoutReferenceValue.trim() : undefined
      });
      this.reasonControl.reset('');
      this.payoutReferenceControl.reset('');
    }
  }

  onCancel() {
    if (this.loading()) {
      return;
    }
    this.cancelled.emit();
    this.reasonControl.reset('');
    this.payoutReferenceControl.reset('');
  }
}
