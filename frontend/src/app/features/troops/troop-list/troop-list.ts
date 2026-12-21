import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { TroopService } from '../../../core/services/troop.service';
import { TroopFormModal } from '../troop-form-modal/troop-form-modal';
import {
  TroopActionResponse,
  TroopFormValue,
  TroopMember,
  TroopSummary,
  TroopTotals,
} from '../../../models/troop.model';

@Component({
  selector: 'app-troop-list',
  imports: [DatePipe, RouterLink, TroopFormModal],
  templateUrl: './troop-list.html',
  styleUrls: ['./troop-list.css', '../troop-shared.css', '../../admin/admin-shared.css'],
})
export class TroopList implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly troopService = inject(TroopService);

  protected readonly troops = signal<TroopSummary[]>([]);
  protected readonly totals = signal<TroopTotals>({ troops: 0, leaders: 0, assigned: 0, slots: 0 });
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');
  protected readonly search = signal('');

  protected readonly leaderOptions = signal<TroopMember[]>([]);
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<TroopFormValue | null>(null);

  protected readonly deleting = signal<TroopSummary | null>(null);
  protected readonly deleteBusy = signal(false);
  protected readonly deleteError = signal('');

  protected readonly filtered = computed(() => {
    const query = this.search().trim().toLowerCase();
    if (!query) return this.troops();
    return this.troops().filter((troop) => {
      const haystack =
        `${troop.name} ${troop.troopLeader.firstName} ${troop.troopLeader.lastName} ${troop.troopLeader.email}`.toLowerCase();
      return haystack.includes(query);
    });
  });

  ngOnInit(): void {
    this.load();
    this.loadOptions();
  }

  protected load(silent = false): void {
    if (!silent) this.loading.set(true);
    this.errorMessage.set('');
    this.troopService.list().subscribe({
      next: (response) => {
        this.troops.set(response.troops);
        this.totals.set(response.totals);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(error.error?.message || 'Unable to load troops. Please try again.');
      },
    });
  }

  private loadOptions(): void {
    this.troopService.options().subscribe({
      next: (response) => this.leaderOptions.set(response.troopLeaders),
      error: () => this.leaderOptions.set([]),
    });
  }

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected clearSearch(): void {
    this.search.set('');
  }

  protected progressWidth(troop: TroopSummary): number {
    if (!troop.totalPlaces) return 0;
    return Math.round((troop.assignedPlaces / troop.totalPlaces) * 100);
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.formOpen.set(true);
    this.loadOptions();
  }

  protected openEdit(troop: TroopSummary): void {
    this.editing.set({
      id: troop.id,
      name: troop.name,
      logo: troop.logo,
      foundedAt: troop.foundedAt,
      maxMembers: troop.maxMembers,
      troopLeader: troop.troopLeader,
    });
    this.formOpen.set(true);
    this.loadOptions();
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    this.editing.set(null);
  }

  protected onSaved(response: TroopActionResponse): void {
    this.formOpen.set(false);
    this.editing.set(null);
    this.errorMessage.set('');
    this.successMessage.set(response.message);
    this.load(true);
  }

  protected openDelete(troop: TroopSummary): void {
    this.deleteError.set('');
    this.deleting.set(troop);
  }

  protected closeDelete(): void {
    if (this.deleteBusy()) return;
    this.deleting.set(null);
  }

  protected confirmDelete(): void {
    const target = this.deleting();
    if (!target || this.deleteBusy()) return;
    this.deleteBusy.set(true);
    this.deleteError.set('');
    this.successMessage.set('');
    this.troopService.delete(target.id).subscribe({
      next: (response) => {
        this.deleteBusy.set(false);
        this.deleting.set(null);
        this.successMessage.set(response.message);
        this.load(true);
      },
      error: (error: HttpErrorResponse) => {
        this.deleteBusy.set(false);
        this.deleteError.set(error.error?.message || 'Unable to delete this troop. Please try again.');
      },
    });
  }
}
