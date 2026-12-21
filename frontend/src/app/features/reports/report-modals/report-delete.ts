import { Component, inject, input, output, signal } from '@angular/core';
import { ReportService } from '../../../core/services/report.service';
import { AssociationReport, reportCategoryMeta } from '../../../models/report.model';

@Component({
  selector: 'app-report-delete',
  templateUrl: './report-delete.html',
  styleUrls: ['./report-modal.css'],
})
export class ReportDeleteModal {
  private readonly reports = inject(ReportService);

  readonly report = input.required<AssociationReport>();
  readonly troopId = input<string | null>(null);
  readonly deleted = output<string>();
  readonly closed = output<void>();

  protected readonly saving = signal(false);
  protected readonly error = signal('');

  protected categoryLabel(report: AssociationReport): string {
    return reportCategoryMeta(report.category).label.toLowerCase();
  }

  protected close(): void {
    if (this.saving()) return;
    this.closed.emit();
  }

  protected confirm(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const troopId = this.troopId();
    const request = troopId
      ? this.reports.deleteTroopReport(troopId, this.report().id)
      : this.reports.deleteReport(this.report().id);
    request.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.deleted.emit(res.message);
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(err?.error?.message || 'Unable to delete the entry. Please try again.');
      },
    });
  }
}
