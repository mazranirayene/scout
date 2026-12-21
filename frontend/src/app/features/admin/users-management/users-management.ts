import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { UserCounts, UserService } from '../../../core/services/user.service';
import { ROLE_OPTIONS, STATUS_LABELS, User } from '../../../models/user.model';

@Component({
  selector: 'app-users-management',
  imports: [RouterLink, ReactiveFormsModule, DatePipe],
  templateUrl: './users-management.html',
  styleUrls: ['./users-management.css', '../admin-shared.css'],
})
export class UsersManagement implements OnInit {
  private readonly userService = inject(UserService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly roleOptions = ROLE_OPTIONS;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly limit = 8;

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly users = signal<User[]>([]);
  protected readonly counts = signal<UserCounts>({ total: 0, active: 0, pending: 0, rejected: 0, disabled: 0 });
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');
  protected readonly roleFilter = signal('');
  protected readonly statusFilter = signal('');
  protected readonly page = signal(1);
  protected readonly pages = signal(1);
  protected readonly total = signal(0);
  protected readonly busyId = signal<string | null>(null);

  constructor() {
    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.page.set(1);
        this.load(value.trim());
      });
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(search = this.searchControl.value.trim()): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.userService
      .list({
        search,
        role: this.roleFilter(),
        status: this.statusFilter(),
        page: this.page(),
        limit: this.limit,
      })
      .subscribe({
        next: (response) => {
          if (response.page > response.pages) {
            this.page.set(response.pages);
            this.load(search);
            return;
          }
          this.users.set(response.users);
          this.counts.set(response.counts);
          this.page.set(response.page);
          this.pages.set(response.pages);
          this.total.set(response.total);
          this.loading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.loading.set(false);
          this.errorMessage.set(error.error?.message || 'Unable to load users. Please try again.');
        },
      });
  }

  protected onRoleFilter(event: Event): void {
    this.roleFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.load();
  }

  protected onStatusFilter(event: Event): void {
    this.statusFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
    this.load();
  }

  protected resetFilters(): void {
    this.searchControl.setValue('', { emitEvent: false });
    this.roleFilter.set('');
    this.statusFilter.set('');
    this.page.set(1);
    this.load('');
  }

  protected goToPage(page: number): void {
    if (page < 1 || page > this.pages() || page === this.page()) return;
    this.page.set(page);
    this.load();
  }

  protected isSelf(user: User): boolean {
    return user.id === this.auth.user()?.id;
  }

  protected toggleStatus(user: User): void {
    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    this.successMessage.set('');
    this.errorMessage.set('');
    this.busyId.set(user.id);
    this.userService.updateStatus(user.id, nextStatus).subscribe({
      next: (response) => {
        this.busyId.set(null);
        this.successMessage.set(response.message);
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.busyId.set(null);
        this.errorMessage.set(error.error?.message || 'Unable to update this account status.');
      },
    });
  }

  protected rangeStart(): number {
    return this.total() === 0 ? 0 : (this.page() - 1) * this.limit + 1;
  }

  protected rangeEnd(): number {
    return Math.min(this.page() * this.limit, this.total());
  }
}
