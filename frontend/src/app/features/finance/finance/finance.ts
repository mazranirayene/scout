import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { FinanceService } from '../../../core/services/finance.service';
import { FileDropDirective } from '../../../shared/directives/file-drop.directive';
import {
  FINANCE_CURRENCY,
  FinancialReportSummary,
  MONTH_SHORT,
  RECEIPT_ACCEPT,
  RECEIPT_MAX_BYTES,
  RECEIPT_MIME_TYPES,
  Transaction,
  TransactionType,
  compactAmount,
  formatAmount,
  formatDateOnly,
  isPdfPath,
  round3,
  toDateOnly,
  todayDateOnly,
} from '../../../models/finance.model';
import { BarDatum, FinanceBarChart } from '../charts/bar-chart';
import { DonutDatum, FinanceDonutChart } from '../charts/donut-chart';

type ReportPreset = 'thisMonth' | 'lastMonth' | 'thisYear' | 'last30';

@Component({
  selector: 'app-finance-page',
  imports: [RouterLink, DecimalPipe, DatePipe, FileDropDirective, FinanceBarChart, FinanceDonutChart],
  templateUrl: './finance.html',
  styleUrls: ['./finance.css', '../../admin/admin-shared.css'],
})
export class FinancePage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly finance = inject(FinanceService);

  protected readonly currency = FINANCE_CURRENCY;
  protected readonly receiptAccept = RECEIPT_ACCEPT;
  protected readonly formatDate = formatDateOnly;
  protected readonly formatAmount = formatAmount;

  protected readonly transactions = signal<Transaction[]>([]);
  protected readonly reports = signal<FinancialReportSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly reportsLoading = signal(true);
  protected readonly loadError = signal('');
  protected readonly successMessage = signal('');

  protected readonly activeTab = signal<TransactionType>('income');

  // ---------- Computed statistics ----------
  protected readonly summary = computed(() => {
    const totals = { income: 0, expenses: 0, balance: 0, incomeCount: 0, expenseCount: 0, transactionCount: 0 };
    for (const tx of this.transactions()) {
      if (tx.type === 'income') {
        totals.income += tx.amount;
        totals.incomeCount += 1;
      } else {
        totals.expenses += tx.amount;
        totals.expenseCount += 1;
      }
    }
    totals.transactionCount = totals.incomeCount + totals.expenseCount;
    totals.income = round3(totals.income);
    totals.expenses = round3(totals.expenses);
    totals.balance = round3(totals.income - totals.expenses);
    return totals;
  });

  protected readonly incomeTransactions = computed(() =>
    this.transactions().filter((tx) => tx.type === 'income')
  );

  protected readonly expenseTransactions = computed(() =>
    this.transactions().filter((tx) => tx.type === 'expense')
  );

  protected readonly monthlyChart = computed<BarDatum[]>(() => {
    const now = new Date();
    const months: { key: string; label: string; income: number; expenses: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: MONTH_SHORT[d.getMonth()],
        income: 0,
        expenses: 0,
      });
    }
    const index = new Map(months.map((month) => [month.key, month]));
    for (const tx of this.transactions()) {
      const month = index.get(tx.date.slice(0, 7));
      if (!month) continue;
      if (tx.type === 'income') month.income = round3(month.income + tx.amount);
      else month.expenses = round3(month.expenses + tx.amount);
    }
    return months.map(({ label, income, expenses }) => ({ label, income, expenses }));
  });

  protected readonly sourceDonut = computed<DonutDatum[]>(() => {
    const map = new Map<string, { label: string; value: number }>();
    for (const tx of this.incomeTransactions()) {
      const label = tx.source.trim() || 'Unspecified';
      const key = label.toLowerCase();
      const entry = map.get(key) || { label, value: 0 };
      entry.value = round3(entry.value + tx.amount);
      map.set(key, entry);
    }
    const sorted = [...map.values()].sort((a, b) => b.value - a.value);
    if (sorted.length <= 5) return sorted;
    const top = sorted.slice(0, 4);
    const rest = sorted.slice(4).reduce((sum, entry) => round3(sum + entry.value), 0);
    return [...top, { label: 'Other sources', value: rest }];
  });

  protected readonly hasIncomeData = computed(() => this.sourceDonut().length > 0);

  protected readonly currentMonth = computed(() => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    let income = 0;
    let expenses = 0;
    for (const tx of this.transactions()) {
      if (!tx.date.startsWith(key)) continue;
      if (tx.type === 'income') income += tx.amount;
      else expenses += tx.amount;
    }
    income = round3(income);
    expenses = round3(expenses);
    return { income, expenses, net: round3(income - expenses) };
  });

  protected readonly sourceSuggestions = computed(() => {
    const seen = new Map<string, string>();
    for (const tx of this.incomeTransactions()) {
      const source = tx.source.trim();
      if (source && !seen.has(source.toLowerCase())) seen.set(source.toLowerCase(), source);
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b));
  });

  // ---------- Transaction modal ----------
  protected readonly formOpen = signal(false);
  protected readonly editingTx = signal<Transaction | null>(null);
  protected readonly formType = signal<TransactionType>('income');
  protected readonly formSource = signal('');
  protected readonly formDescription = signal('');
  protected readonly formAmount = signal('');
  protected readonly formDate = signal(todayDateOnly());
  protected readonly formErrors = signal<Record<string, string>>({});
  protected readonly formError = signal('');
  protected readonly saving = signal(false);
  protected readonly receiptFile = signal<File | null>(null);
  protected readonly receiptPreview = signal<string | null>(null);
  protected readonly receiptKind = signal<'image' | 'pdf' | null>(null);
  protected readonly receiptError = signal('');
  protected readonly removeReceipt = signal(false);

  protected readonly existingReceiptUrl = computed(() => {
    const tx = this.editingTx();
    return tx && tx.hasReceipt && tx.receipt ? this.auth.fileUrl(tx.receipt) : null;
  });

  // ---------- Delete transaction modal ----------
  protected readonly deleting = signal<Transaction | null>(null);
  protected readonly deleteSaving = signal(false);
  protected readonly deleteError = signal('');

  // ---------- Report modal ----------
  protected readonly reportModalOpen = signal(false);
  protected readonly editingReport = signal<FinancialReportSummary | null>(null);
  protected readonly reportName = signal('');
  protected readonly reportStart = signal('');
  protected readonly reportEnd = signal('');
  protected readonly reportErrors = signal<Record<string, string>>({});
  protected readonly reportError = signal('');
  protected readonly reportSaving = signal(false);

  // ---------- Delete report modal ----------
  protected readonly deletingReport = signal<FinancialReportSummary | null>(null);
  protected readonly reportDeleteSaving = signal(false);
  protected readonly reportDeleteError = signal('');

  ngOnInit(): void {
    const flash = (history.state as { flash?: string } | null)?.flash;
    if (flash) this.successMessage.set(flash);
    this.loadTransactions();
    this.loadReports();
  }

  protected loadTransactions(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.finance.listTransactions().subscribe({
      next: (res) => {
        this.transactions.set(res.transactions);
        this.loading.set(false);
      },
      error: (err) => {
        this.loadError.set(err?.error?.message || 'Unable to load transactions. Please try again.');
        this.loading.set(false);
      },
    });
  }

  protected loadReports(): void {
    this.reportsLoading.set(true);
    this.finance.listReports().subscribe({
      next: (res) => {
        this.reports.set(res.reports);
        this.reportsLoading.set(false);
      },
      error: () => {
        this.reportsLoading.set(false);
      },
    });
  }

  protected refreshAfterChange(): void {
    this.finance.listTransactions().subscribe({
      next: (res) => this.transactions.set(res.transactions),
    });
  }

  protected compact(value: number): string {
    return compactAmount(value);
  }

  protected isPdf(path: string | null): boolean {
    return isPdfPath(path);
  }

  protected recorderName(tx: Transaction): string {
    return tx.recordedBy ? `${tx.recordedBy.firstName} ${tx.recordedBy.lastName}` : '—';
  }

  protected reportAuthor(report: FinancialReportSummary): string {
    return report.createdBy ? `${report.createdBy.firstName} ${report.createdBy.lastName}` : 'Unknown';
  }

  // ---------- Transaction form ----------
  protected openAdd(type: TransactionType = this.activeTab()): void {
    this.editingTx.set(null);
    this.formType.set(type);
    this.formSource.set('');
    this.formDescription.set('');
    this.formAmount.set('');
    this.formDate.set(todayDateOnly());
    this.formErrors.set({});
    this.formError.set('');
    this.clearReceiptSelection();
    this.formOpen.set(true);
  }

  protected openEdit(tx: Transaction): void {
    this.editingTx.set(tx);
    this.formType.set(tx.type);
    this.formSource.set(tx.source);
    this.formDescription.set(tx.description);
    this.formAmount.set(String(tx.amount));
    this.formDate.set(tx.date);
    this.formErrors.set({});
    this.formError.set('');
    this.clearReceiptSelection();
    this.formOpen.set(true);
  }

  protected clearFieldError(field: string): void {
    if (!this.formErrors()[field]) return;
    const errors = { ...this.formErrors() };
    delete errors[field];
    this.formErrors.set(errors);
  }

  protected clearReportError(field: string): void {
    if (!this.reportErrors()[field]) return;
    const errors = { ...this.reportErrors() };
    delete errors[field];
    this.reportErrors.set(errors);
  }

  protected closeForm(): void {
    if (this.saving()) return;
    this.formOpen.set(false);
    this.clearReceiptSelection();
  }

  protected setFormType(type: TransactionType): void {
    if (this.formType() === type || this.editingTx()) return;
    this.formType.set(type);
    this.formErrors.set({});
    this.formError.set('');
    this.clearReceiptSelection();
  }

  protected clearReceiptSelection(input?: HTMLInputElement): void {
    if (input) input.value = '';
    const preview = this.receiptPreview();
    if (preview) URL.revokeObjectURL(preview);
    this.receiptFile.set(null);
    this.receiptPreview.set(null);
    this.receiptKind.set(null);
    this.receiptError.set('');
    this.removeReceipt.set(false);
  }

  protected removeExistingReceipt(): void {
    const preview = this.receiptPreview();
    if (preview) URL.revokeObjectURL(preview);
    this.receiptFile.set(null);
    this.receiptPreview.set(null);
    this.receiptKind.set(null);
    this.receiptError.set('');
    this.removeReceipt.set(true);
  }

  protected onReceiptPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (!file) return;
    this.receiptError.set('');
    const mimeOk = file.type
      ? RECEIPT_MIME_TYPES.includes(file.type)
      : /\.(jpe?g|png|webp|gif|pdf)$/i.test(file.name);
    if (!mimeOk) {
      this.receiptError.set('Receipt must be an image or a PDF file (JPG, PNG, WEBP, GIF or PDF).');
      input.value = '';
      return;
    }
    if (file.size > RECEIPT_MAX_BYTES) {
      this.receiptError.set('Receipt is too large (maximum 10 MB).');
      input.value = '';
      return;
    }
    const preview = this.receiptPreview();
    if (preview) URL.revokeObjectURL(preview);
    this.receiptFile.set(file);
    this.removeReceipt.set(false);
    if (isPdfPath(file.name) || file.type === 'application/pdf') {
      this.receiptKind.set('pdf');
      this.receiptPreview.set(null);
    } else {
      this.receiptKind.set('image');
      this.receiptPreview.set(URL.createObjectURL(file));
    }
  }

  protected saveTransaction(): void {
    if (this.saving()) return;
    const type = this.formType();
    const errors: Record<string, string> = {};
    const amountRaw = this.formAmount().trim();

    if (!amountRaw) errors['amount'] = 'Amount is required';
    else if (!/^\d+(\.\d{1,3})?$/.test(amountRaw)) errors['amount'] = 'Please enter a valid amount (up to 3 decimals)';
    else if (Number(amountRaw) <= 0) errors['amount'] = 'Amount must be greater than zero';

    if (!this.formDate()) errors['date'] = 'Please select a valid date';

    if (type === 'income') {
      const source = this.formSource().trim();
      if (!source) errors['source'] = 'Money source is required';
      else if (source.length < 2) errors['source'] = 'Money source must be at least 2 characters';
      else if (source.length > 120) errors['source'] = 'Money source must not exceed 120 characters';
    } else {
      const description = this.formDescription().trim();
      if (!description) errors['description'] = 'Description is required';
      else if (description.length < 2) errors['description'] = 'Description must be at least 2 characters';
      else if (description.length > 300) errors['description'] = 'Description must not exceed 300 characters';
    }

    this.formErrors.set(errors);
    if (Object.keys(errors).length > 0) return;

    const formData = new FormData();
    formData.append('type', type);
    formData.append('amount', amountRaw);
    formData.append('date', this.formDate());
    if (type === 'income') {
      formData.append('source', this.formSource().trim());
    } else {
      formData.append('description', this.formDescription().trim());
      const file = this.receiptFile();
      if (file) formData.append('receipt', file, file.name);
      else if (this.removeReceipt() && this.editingTx()?.hasReceipt) formData.append('removeReceipt', 'true');
    }

    this.saving.set(true);
    this.formError.set('');
    const editing = this.editingTx();
    const request = editing
      ? this.finance.updateTransaction(editing.id, formData)
      : this.finance.createTransaction(formData);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.clearReceiptSelection();
        this.activeTab.set(res.transaction.type);
        this.successMessage.set(res.message);
        this.refreshAfterChange();
      },
      error: (err) => {
        this.saving.set(false);
        const apiError = err?.error;
        if (apiError?.errors) {
          this.formErrors.set(apiError.errors);
          this.formError.set('');
        } else {
          this.formError.set(apiError?.message || 'Unable to save the transaction. Please try again.');
        }
      },
    });
  }

  // ---------- Delete transaction ----------
  protected askDeleteTransaction(tx: Transaction): void {
    this.deleteError.set('');
    this.deleting.set(tx);
  }

  protected closeDeleteTransaction(): void {
    if (this.deleteSaving()) return;
    this.deleting.set(null);
    this.deleteError.set('');
  }

  protected confirmDeleteTransaction(): void {
    const tx = this.deleting();
    if (!tx || this.deleteSaving()) return;
    this.deleteSaving.set(true);
    this.deleteError.set('');
    this.finance.deleteTransaction(tx.id).subscribe({
      next: (res) => {
        this.deleteSaving.set(false);
        this.deleting.set(null);
        this.successMessage.set(res.message);
        this.refreshAfterChange();
      },
      error: (err) => {
        this.deleteSaving.set(false);
        this.deleteError.set(err?.error?.message || 'Unable to delete the transaction. Please try again.');
      },
    });
  }

  // ---------- Report form ----------
  protected openCreateReport(): void {
    const now = new Date();
    this.editingReport.set(null);
    this.reportName.set('');
    this.reportStart.set(toDateOnly(new Date(now.getFullYear(), now.getMonth(), 1)));
    this.reportEnd.set(toDateOnly(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    this.reportErrors.set({});
    this.reportError.set('');
    this.reportModalOpen.set(true);
  }

  protected openEditReport(report: FinancialReportSummary): void {
    this.editingReport.set(report);
    this.reportName.set(report.name);
    this.reportStart.set(report.periodStart);
    this.reportEnd.set(report.periodEnd);
    this.reportErrors.set({});
    this.reportError.set('');
    this.reportModalOpen.set(true);
  }

  protected closeReportModal(): void {
    if (this.reportSaving()) return;
    this.reportModalOpen.set(false);
  }

  protected applyPreset(preset: ReportPreset): void {
    const now = new Date();
    let start: Date;
    let end: Date;
    if (preset === 'thisMonth') {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else if (preset === 'lastMonth') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      end = new Date(now.getFullYear(), now.getMonth(), 0);
    } else if (preset === 'thisYear') {
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear(), 11, 31);
    } else {
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29);
    }
    this.reportStart.set(toDateOnly(start));
    this.reportEnd.set(toDateOnly(end));
    const errors = { ...this.reportErrors() };
    delete errors['periodStart'];
    delete errors['periodEnd'];
    this.reportErrors.set(errors);
  }

  protected saveReport(): void {
    if (this.reportSaving()) return;
    const errors: Record<string, string> = {};
    const name = this.reportName().trim();
    if (name && name.length < 2) errors['name'] = 'Report name must be at least 2 characters';
    else if (name.length > 120) errors['name'] = 'Report name must not exceed 120 characters';

    const start = this.reportStart();
    const end = this.reportEnd();
    if (!start) errors['periodStart'] = 'Please select a valid start date';
    if (!end) errors['periodEnd'] = 'Please select a valid end date';
    if (start && end && end < start) errors['periodEnd'] = 'Period end must be on or after the start date';

    this.reportErrors.set(errors);
    if (Object.keys(errors).length > 0) return;

    this.reportSaving.set(true);
    this.reportError.set('');
    const payload = { name, periodStart: start, periodEnd: end };
    const editing = this.editingReport();
    const request = editing
      ? this.finance.updateReport(editing.id, payload)
      : this.finance.createReport(payload);

    request.subscribe({
      next: (res) => {
        this.reportSaving.set(false);
        this.reportModalOpen.set(false);
        this.successMessage.set(res.message);
        this.loadReports();
      },
      error: (err) => {
        this.reportSaving.set(false);
        const apiError = err?.error;
        if (apiError?.errors) this.reportErrors.set(apiError.errors);
        else this.reportError.set(apiError?.message || 'Unable to save the report. Please try again.');
      },
    });
  }

  // ---------- Delete report ----------
  protected askDeleteReport(report: FinancialReportSummary): void {
    this.reportDeleteError.set('');
    this.deletingReport.set(report);
  }

  protected closeDeleteReport(): void {
    if (this.reportDeleteSaving()) return;
    this.deletingReport.set(null);
    this.reportDeleteError.set('');
  }

  protected confirmDeleteReport(): void {
    const report = this.deletingReport();
    if (!report || this.reportDeleteSaving()) return;
    this.reportDeleteSaving.set(true);
    this.reportDeleteError.set('');
    this.finance.deleteReport(report.id).subscribe({
      next: (res) => {
        this.reportDeleteSaving.set(false);
        this.deletingReport.set(null);
        this.successMessage.set(res.message);
        this.loadReports();
      },
      error: (err) => {
        this.reportDeleteSaving.set(false);
        this.reportDeleteError.set(err?.error?.message || 'Unable to delete the report. Please try again.');
      },
    });
  }
}
