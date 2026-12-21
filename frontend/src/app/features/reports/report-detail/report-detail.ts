import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ReportService } from '../../../core/services/report.service';
import {
  AssociationReport,
  REPORT_STATUS_LABELS,
  ReportActionResponse,
  ReportCategory,
  reportCategoryMeta,
} from '../../../models/report.model';
import { ReportFormModal } from '../report-modals/report-form';
import { ReportDeleteModal } from '../report-modals/report-delete';

const REFERENCE_PREFIX: Record<ReportCategory, string> = {
  Camp_Report: 'CAMP',
  Annual_Report: 'ANN',
  Decision: 'DEC',
  Rule: 'RULE',
  Objective: 'OBJ',
};

@Component({
  selector: 'app-report-detail',
  imports: [RouterLink, DatePipe, ReportFormModal, ReportDeleteModal],
  templateUrl: './report-detail.html',
  styleUrls: ['./report-detail.css', '../../admin/admin-shared.css'],
})
export class ReportDetailPage implements OnInit {
  private readonly reportsService = inject(ReportService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly report = signal<AssociationReport | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly successMessage = signal('');
  protected readonly editOpen = signal(false);
  protected readonly deleteOpen = signal(false);

  private autoPrint = false;

  protected readonly meta = computed(() => reportCategoryMeta(this.report()?.category ?? 'Camp_Report'));

  protected readonly statusLabel = computed(() => {
    const report = this.report();
    return report ? REPORT_STATUS_LABELS[report.status] : '';
  });

  protected readonly paragraphs = computed(() => {
    const content = this.report()?.content ?? '';
    return content
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter((paragraph) => paragraph.length > 0);
  });

  protected readonly authorName = computed(() => {
    const author = this.report()?.createdBy;
    return author ? `${author.firstName} ${author.lastName}` : 'Unknown';
  });

  protected readonly reference = computed(() => {
    const report = this.report();
    if (!report) return '';
    const prefix = REFERENCE_PREFIX[report.category] ?? 'DOC';
    return `${prefix}-${report.year}-${report.id.slice(-6).toUpperCase()}`;
  });

  ngOnInit(): void {
    const reportId = this.route.snapshot.paramMap.get('reportId') || '';
    this.autoPrint = this.route.snapshot.queryParamMap.get('print') === '1';
    this.loadReport(reportId);
  }

  private loadReport(reportId: string): void {
    this.loading.set(true);
    this.loadError.set('');
    this.reportsService.getReport(reportId).subscribe({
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
        this.loadError.set(err?.error?.message || 'Unable to load this entry. It may have been deleted.');
      },
    });
  }

  protected exportPdf(): void {
    const report = this.report();
    const previousTitle = document.title;
    if (report) {
      const raw = `${this.meta().label} ${report.year} - ${report.title}`;
      document.title = raw.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    }
    window.print();
    document.title = previousTitle;
  }

  protected openEdit(): void {
    this.editOpen.set(true);
  }

  protected closeEdit(): void {
    this.editOpen.set(false);
  }

  protected onSaved(res: ReportActionResponse): void {
    this.editOpen.set(false);
    this.report.set(res.report);
    this.successMessage.set(res.message);
  }

  protected openDelete(): void {
    this.deleteOpen.set(true);
  }

  protected closeDelete(): void {
    this.deleteOpen.set(false);
  }

  protected onDeleted(message: string): void {
    this.deleteOpen.set(false);
    this.router.navigate(['/reports'], { state: { flash: message } });
  }
}
