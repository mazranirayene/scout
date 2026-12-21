import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ReportService } from '../../../core/services/report.service';
import {
  AssociationReport,
  REPORT_CATEGORIES,
  REPORT_STATUS_LABELS,
  ReportActionResponse,
  ReportCategory,
  ReportStatus,
  ReportSummaryStats,
  reportCategoryMeta,
} from '../../../models/report.model';
import { ReportFormModal } from '../report-modals/report-form';
import { ReportDeleteModal } from '../report-modals/report-delete';

type CategoryFilter = ReportCategory | 'all';
type StatusFilter = ReportStatus | 'all';

const emptySummary = (): ReportSummaryStats => ({
  total: 0,
  published: 0,
  drafts: 0,
  byCategory: { Camp_Report: 0, Annual_Report: 0, Decision: 0, Rule: 0, Objective: 0 },
  years: [],
});

@Component({
  selector: 'app-report-list',
  imports: [RouterLink, DatePipe, ReportFormModal, ReportDeleteModal],
  templateUrl: './report-list.html',
  styleUrls: ['./report-list.css', '../../admin/admin-shared.css'],
})
export class ReportList implements OnInit {
  private readonly reportsService = inject(ReportService);

  protected readonly categories = REPORT_CATEGORIES;

  protected readonly reports = signal<AssociationReport[]>([]);
  protected readonly summary = signal<ReportSummaryStats>(emptySummary());
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly successMessage = signal('');

  protected readonly activeCategory = signal<CategoryFilter>('all');
  protected readonly yearFilter = signal('all');
  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly search = signal('');

  protected readonly formOpen = signal(false);
  protected readonly editingReport = signal<AssociationReport | null>(null);
  protected readonly deleting = signal<AssociationReport | null>(null);

  protected readonly filteredReports = computed(() => {
    const category = this.activeCategory();
    const year = this.yearFilter();
    const status = this.statusFilter();
    const query = this.search().trim().toLowerCase();
    return this.reports().filter((report) => {
      if (category !== 'all' && report.category !== category) return false;
      if (year !== 'all' && String(report.year) !== year) return false;
      if (status !== 'all' && report.status !== status) return false;
      if (query) {
        const haystack = `${report.title} ${report.summary} ${report.content} ${this.authorName(report)}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  });

  protected readonly hasActiveFilters = computed(
    () =>
      this.activeCategory() !== 'all' ||
      this.yearFilter() !== 'all' ||
      this.statusFilter() !== 'all' ||
      this.search().trim() !== ''
  );

  ngOnInit(): void {
    const flash = (history.state as { flash?: string } | null)?.flash;
    if (flash) this.successMessage.set(flash);
    this.loadReports();
  }

  protected loadReports(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.reportsService.listReports().subscribe({
      next: (res) => {
        this.reports.set(res.reports);
        this.summary.set(res.summary);
        this.loading.set(false);
      },
      error: (err) => {
        this.loadError.set(err?.error?.message || 'Unable to load the reports. Please try again.');
        this.loading.set(false);
      },
    });
  }

  protected categoryCount(category: ReportCategory): number {
    return this.summary().byCategory?.[category] ?? 0;
  }

  protected categoryLabel(report: AssociationReport): string {
    return reportCategoryMeta(report.category).label;
  }

  protected categoryIcon(report: AssociationReport): string {
    return reportCategoryMeta(report.category).icon;
  }

  protected statusLabel(status: ReportStatus): string {
    return REPORT_STATUS_LABELS[status];
  }

  protected authorName(report: AssociationReport): string {
    return report.createdBy
      ? `${report.createdBy.firstName} ${report.createdBy.lastName}`
      : 'Unknown';
  }

  protected clearFilters(): void {
    this.activeCategory.set('all');
    this.yearFilter.set('all');
    this.statusFilter.set('all');
    this.search.set('');
  }

  // ---------- Create / edit ----------
  protected openCreate(): void {
    this.editingReport.set(null);
    this.formOpen.set(true);
  }

  protected openEdit(report: AssociationReport): void {
    this.editingReport.set(report);
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    this.editingReport.set(null);
  }

  protected onSaved(res: ReportActionResponse): void {
    this.closeForm();
    this.successMessage.set(res.message);
    this.loadReports();
  }

  // ---------- Delete ----------
  protected askDelete(report: AssociationReport): void {
    this.deleting.set(report);
  }

  protected closeDelete(): void {
    this.deleting.set(null);
  }

  protected onDeleted(message: string): void {
    this.deleting.set(null);
    this.successMessage.set(message);
    this.loadReports();
  }
}
