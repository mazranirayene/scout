import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { ReportService } from '../../../core/services/report.service';
import {
  AssociationReport,
  REPORT_CATEGORIES,
  REPORT_MAX_YEAR,
  REPORT_MIN_YEAR,
  ReportActionResponse,
  ReportCategory,
  ReportStatus,
  reportCategoryMeta,
} from '../../../models/report.model';

@Component({
  selector: 'app-report-form',
  templateUrl: './report-form.html',
  styleUrls: ['./report-modal.css'],
})
export class ReportFormModal implements OnInit {
  private readonly reports = inject(ReportService);

  readonly report = input<AssociationReport | null>(null);
  readonly troopId = input<string | null>(null);
  readonly saved = output<ReportActionResponse>();
  readonly closed = output<void>();

  protected readonly categories = REPORT_CATEGORIES;
  protected readonly minYear = REPORT_MIN_YEAR;
  protected readonly maxYear = REPORT_MAX_YEAR;
  protected readonly isEdit = computed(() => this.report() !== null);

  protected readonly category = signal<ReportCategory>('Camp_Report');
  protected readonly year = signal(String(new Date().getFullYear()));
  protected readonly status = signal<ReportStatus>('published');
  protected readonly title = signal('');
  protected readonly summary = signal('');
  protected readonly content = signal('');
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly formError = signal('');
  protected readonly saving = signal(false);

  protected readonly categoryMeta = computed(() => reportCategoryMeta(this.category()));

  ngOnInit(): void {
    const report = this.report();
    if (report) {
      this.category.set(report.category);
      this.year.set(String(report.year));
      this.status.set(report.status);
      this.title.set(report.title);
      this.summary.set(report.summary);
      this.content.set(report.content);
    }
  }

  protected clearError(field: string): void {
    if (!this.errors()[field]) return;
    const errors = { ...this.errors() };
    delete errors[field];
    this.errors.set(errors);
  }

  protected close(): void {
    if (this.saving()) return;
    this.closed.emit();
  }

  protected save(): void {
    if (this.saving()) return;
    const errors: Record<string, string> = {};

    const title = this.title().trim();
    if (!title) errors['title'] = 'Title is required';
    else if (title.length < 2) errors['title'] = 'Title must be at least 2 characters';

    const rawYear = this.year().trim();
    if (!rawYear) errors['year'] = 'Year is required';
    else if (
      !/^\d{4}$/.test(rawYear) ||
      Number(rawYear) < REPORT_MIN_YEAR ||
      Number(rawYear) > REPORT_MAX_YEAR
    ) {
      errors['year'] = `Year must be a whole number between ${REPORT_MIN_YEAR} and ${REPORT_MAX_YEAR}`;
    }

    const summary = this.summary().trim();
    if (!summary) errors['summary'] = 'Summary is required';
    else if (summary.length < 2) errors['summary'] = 'Summary must be at least 2 characters';

    const content = this.content().trim();
    if (!content) errors['content'] = 'Content is required';
    else if (content.length < 10) errors['content'] = 'Content must be at least 10 characters';

    this.errors.set(errors);
    if (Object.keys(errors).length > 0) return;

    const payload = {
      title,
      category: this.category(),
      year: Number(rawYear),
      summary,
      content,
      status: this.status(),
    };

    this.saving.set(true);
    this.formError.set('');
    const editing = this.report();
    const troopId = this.troopId();
    const request = troopId
      ? editing
        ? this.reports.updateTroopReport(troopId, editing.id, payload)
        : this.reports.createTroopReport(troopId, payload)
      : editing
        ? this.reports.updateReport(editing.id, payload)
        : this.reports.createReport(payload);

    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.saved.emit(res);
      },
      error: (err) => {
        this.saving.set(false);
        const apiError = err?.error;
        if (apiError?.errors) {
          this.errors.set(apiError.errors);
          this.formError.set('');
        } else {
          this.formError.set(apiError?.message || 'Unable to save the entry. Please try again.');
        }
      },
    });
  }
}
