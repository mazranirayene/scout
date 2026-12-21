import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FinanceService } from '../../../core/services/finance.service';
import {
  FinancialReportDetail,
  MONTH_SHORT,
  compactAmount,
  formatAmount,
  formatDateOnly,
  toDateOnly,
} from '../../../models/finance.model';
import { BarDatum, FinanceBarChart } from '../charts/bar-chart';
import { DonutDatum, FinanceDonutChart } from '../charts/donut-chart';

type ReportPreset = 'thisMonth' | 'lastMonth' | 'thisYear' | 'last30';

@Component({
  selector: 'app-financial-report-page',
  imports: [RouterLink, DecimalPipe, FinanceBarChart, FinanceDonutChart],
  templateUrl: './report.html',
  styleUrls: ['./report.css', '../../admin/admin-shared.css'],
})
export class FinancialReportPage implements OnInit {
  private readonly finance = inject(FinanceService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly formatDate = formatDateOnly;

  protected readonly report = signal<FinancialReportDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly successMessage = signal('');

  // ---------- Edit period modal ----------
  protected readonly editOpen = signal(false);
  protected readonly editName = signal('');
  protected readonly editStart = signal('');
  protected readonly editEnd = signal('');
  protected readonly editErrors = signal<Record<string, string>>({});
  protected readonly editError = signal('');
  protected readonly editSaving = signal(false);

  // ---------- Delete modal ----------
  protected readonly deleteOpen = signal(false);
  protected readonly deleteSaving = signal(false);
  protected readonly deleteError = signal('');

  private autoPrint = false;

  protected readonly generatedLabel = computed(() => {
    const value = this.report()?.snapshot?.generatedAt;
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return `${String(d.getDate()).padStart(2, '0')} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()} at ${String(
      d.getHours()
    ).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  protected readonly authorName = computed(() => {
    const user = this.report()?.createdBy;
    return user ? `${user.firstName} ${user.lastName}` : 'Scout team';
  });

  protected readonly barData = computed<BarDatum[]>(() => {
    const months = this.report()?.snapshot?.monthly || [];
    const shortLabels = months.length > 6;
    return months.map((month) => ({
      label: shortLabels ? month.label.slice(0, 3) : month.label,
      income: month.income,
      expenses: month.expenses,
    }));
  });

  protected readonly donutData = computed<DonutDatum[]>(() => {
    const rows = this.report()?.snapshot?.incomeBySource || [];
    return rows.map((row) => ({ label: row.source, value: row.amount }));
  });

  protected readonly sourceRows = computed(() => {
    const report = this.report();
    if (!report) return [];
    const total = report.snapshot.totals.income;
    return (report.snapshot.incomeBySource || []).map((row) => {
      const percent = total > 0 ? Math.round((row.amount / total) * 1000) / 10 : 0;
      return {
        ...row,
        amountText: formatAmount(row.amount),
        percent,
        barWidth: rateWidth(percent),
      };
    });
  });

  ngOnInit(): void {
    const reportId = this.route.snapshot.paramMap.get('reportId') || '';
    this.autoPrint = this.route.snapshot.queryParamMap.get('print') === '1';
    this.loadReport(reportId);
  }

  protected compact(value: number): string {
    return compactAmount(value);
  }

  private loadReport(reportId: string): void {
    this.loading.set(true);
    this.loadError.set('');
    this.finance.getReport(reportId).subscribe({
      next: (res) => {
        this.report.set(res.report);
        this.loading.set(false);
        if (this.autoPrint) {
          this.autoPrint = false;
          setTimeout(() => this.exportPdf(), 700);
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(
          err?.error?.message || 'Unable to load this report. It may have been deleted.'
        );
      },
    });
  }

  protected exportPdf(): void {
    const report = this.report();
    const previousTitle = document.title;
    if (report) {
      document.title = report.name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    }
    window.print();
    document.title = previousTitle;
  }

  // ---------- Edit period ----------
  protected openEdit(): void {
    const report = this.report();
    if (!report) return;
    this.editName.set(report.name);
    this.editStart.set(report.periodStart);
    this.editEnd.set(report.periodEnd);
    this.editErrors.set({});
    this.editError.set('');
    this.editOpen.set(true);
  }

  protected clearEditError(field: string): void {
    if (!this.editErrors()[field]) return;
    const errors = { ...this.editErrors() };
    delete errors[field];
    this.editErrors.set(errors);
  }

  protected closeEdit(): void {
    if (this.editSaving()) return;
    this.editOpen.set(false);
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
    this.editStart.set(toDateOnly(start));
    this.editEnd.set(toDateOnly(end));
    const errors = { ...this.editErrors() };
    delete errors['periodStart'];
    delete errors['periodEnd'];
    this.editErrors.set(errors);
  }

  protected saveEdit(): void {
    const report = this.report();
    if (!report || this.editSaving()) return;
    const errors: Record<string, string> = {};
    const name = this.editName().trim();
    if (name && name.length < 2) errors['name'] = 'Report name must be at least 2 characters';
    else if (name.length > 120) errors['name'] = 'Report name must not exceed 120 characters';

    const start = this.editStart();
    const end = this.editEnd();
    if (!start) errors['periodStart'] = 'Please select a valid start date';
    if (!end) errors['periodEnd'] = 'Please select a valid end date';
    if (start && end && end < start) errors['periodEnd'] = 'Period end must be on or after the start date';

    this.editErrors.set(errors);
    if (Object.keys(errors).length > 0) return;

    this.editSaving.set(true);
    this.editError.set('');
    this.finance.updateReport(report.id, { name, periodStart: start, periodEnd: end }).subscribe({
      next: (res) => {
        this.editSaving.set(false);
        this.editOpen.set(false);
        this.report.set(res.report);
        this.successMessage.set(res.message);
      },
      error: (err) => {
        this.editSaving.set(false);
        const apiError = err?.error;
        if (apiError?.errors) this.editErrors.set(apiError.errors);
        else this.editError.set(apiError?.message || 'Unable to update the report. Please try again.');
      },
    });
  }

  // ---------- Delete ----------
  protected openDelete(): void {
    this.deleteError.set('');
    this.deleteOpen.set(true);
  }

  protected closeDelete(): void {
    if (this.deleteSaving()) return;
    this.deleteOpen.set(false);
    this.deleteError.set('');
  }

  protected confirmDelete(): void {
    const report = this.report();
    if (!report || this.deleteSaving()) return;
    this.deleteSaving.set(true);
    this.deleteError.set('');
    this.finance.deleteReport(report.id).subscribe({
      next: (res) => {
        this.deleteSaving.set(false);
        this.deleteOpen.set(false);
        this.router.navigate(['/finance'], { state: { flash: res.message } });
      },
      error: (err) => {
        this.deleteSaving.set(false);
        this.deleteError.set(err?.error?.message || 'Unable to delete the report. Please try again.');
      },
    });
  }
}

function rateWidth(percent: number): number {
  if (percent <= 0) return 0;
  return Math.min(100, Math.max(percent, 2));
}
