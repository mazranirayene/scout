import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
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
import { TroopReportsHeader } from '../../../models/troop.model';
import { ReportFormModal } from '../../reports/report-modals/report-form';
import { ReportDeleteModal } from '../../reports/report-modals/report-delete';
import { TroopNav } from '../troop-nav/troop-nav';

type CategoryFilter = ReportCategory | 'all';

const emptySummary = (): ReportSummaryStats => ({
  total: 0,
  published: 0,
  drafts: 0,
  byCategory: { Camp_Report: 0, Annual_Report: 0, Decision: 0, Rule: 0, Objective: 0 },
  years: [],
});

@Component({
  selector: 'app-troop-reports',
  imports: [DatePipe, RouterLink, TroopNav, ReportFormModal, ReportDeleteModal],
  templateUrl: './troop-reports.html',
  styleUrls: ['./troop-reports.css', '../troop-shared.css', '../../admin/admin-shared.css'],
})
export class TroopReportsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly reportsService = inject(ReportService);
  private readonly route = inject(ActivatedRoute);

  protected troopId = '';
  protected readonly categories = REPORT_CATEGORIES;

  protected readonly troop = signal<TroopReportsHeader | null>(null);
  protected readonly reports = signal<AssociationReport[]>([]);
  protected readonly summary = signal<ReportSummaryStats>(emptySummary());
  protected readonly canManageTroop = signal(false);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');

  protected readonly activeCategory = signal<CategoryFilter>('all');
  protected readonly search = signal('');

  protected readonly formOpen = signal(false);
  protected readonly editingReport = signal<AssociationReport | null>(null);
  protected readonly viewing = signal<AssociationReport | null>(null);
  protected readonly deleting = signal<AssociationReport | null>(null);

  protected readonly backLink = computed(() =>
    this.canManageTroop() ? ['/troops', this.troopId] : ['/dashboard']
  );

  protected readonly filteredReports = computed(() => {
    const category = this.activeCategory();
    const query = this.search().trim().toLowerCase();
    return this.reports().filter((report) => {
      if (category !== 'all' && report.category !== category) return false;
      if (query) {
        const haystack = `${report.title} ${report.summary} ${report.content} ${this.authorName(report)}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  });

  protected readonly hasActiveFilters = computed(
    () => this.activeCategory() !== 'all' || this.search().trim() !== ''
  );

  protected readonly latestYear = computed(() => {
    const years = this.summary().years;
    return years.length > 0 ? String(years[0]) : '—';
  });

  ngOnInit(): void {
    this.troopId = this.route.snapshot.paramMap.get('troopId') || '';
    this.loadReports();
  }

  protected loadReports(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.reportsService.listTroopReports(this.troopId).subscribe({
      next: (res) => {
        this.troop.set(res.troop);
        this.reports.set(res.reports);
        this.summary.set(res.summary);
        this.canManageTroop.set(!!res.access?.canManageTroop);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.troop.set(null);
        this.errorMessage.set(error.error?.message || 'Unable to load the troop reports. Please try again.');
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

  protected initials(report: AssociationReport): string {
    if (!report.createdBy) return '?';
    return `${report.createdBy.firstName.charAt(0)}${report.createdBy.lastName.charAt(0)}`.toUpperCase();
  }

  protected paragraphs(content: string): string[] {
    return content
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean);
  }

  protected clearFilters(): void {
    this.activeCategory.set('all');
    this.search.set('');
  }

  // ---------- Read ----------
  protected openView(report: AssociationReport): void {
    this.viewing.set(report);
  }

  protected closeView(): void {
    this.viewing.set(null);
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
