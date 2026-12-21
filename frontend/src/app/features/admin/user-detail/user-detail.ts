import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { ROLE_OPTIONS, STATUS_LABELS, User, UserRole } from '../../../models/user.model';

@Component({
  selector: 'app-user-detail',
  imports: [RouterLink, DatePipe],
  templateUrl: './user-detail.html',
  styleUrls: ['./user-detail.css', '../admin-shared.css'],
})
export class UserDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly userService = inject(UserService);
  protected readonly auth = inject(AuthService);

  protected readonly roleOptions = ROLE_OPTIONS;
  protected readonly statusLabels = STATUS_LABELS;

  protected readonly user = signal<User | null>(null);
  protected readonly selectedRoles = signal<UserRole[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');

  protected readonly rolesChanged = computed(() => {
    const user = this.user();
    if (!user) return false;
    const selected = this.selectedRoles();
    return selected.length !== user.roles.length || selected.some((role) => !user.roles.includes(role));
  });

  ngOnInit(): void {
    this.load(this.route.snapshot.paramMap.get('id') ?? '');
  }

  private load(id: string): void {
    this.loading.set(true);
    this.userService.getById(id).subscribe({
      next: (response) => {
        this.user.set(response.user);
        this.selectedRoles.set([...response.user.roles]);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(error.error?.message || 'Unable to load this user.');
      },
    });
  }

  protected isSelf(): boolean {
    return this.user()?.id === this.auth.user()?.id;
  }

  protected isRoleChecked(role: UserRole): boolean {
    return this.selectedRoles().includes(role);
  }

  protected toggleRole(role: UserRole, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const next = checked
      ? [...this.selectedRoles(), role]
      : this.selectedRoles().filter((item) => item !== role);
    this.selectedRoles.set(ROLE_OPTIONS.map((option) => option.value).filter((value) => next.includes(value)));
    this.successMessage.set('');
  }

  protected saveRoles(): void {
    const user = this.user();
    if (!user || !this.rolesChanged()) return;
    if (this.selectedRoles().length === 0) {
      this.successMessage.set('');
      this.errorMessage.set('Please select at least one role.');
      return;
    }

    this.saving.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.userService.updateRoles(user.id, this.selectedRoles()).subscribe({
      next: (response) => {
        this.saving.set(false);
        this.user.set(response.user);
        this.selectedRoles.set([...response.user.roles]);
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.errorMessage.set(error.error?.message || 'Unable to update the roles.');
      },
    });
  }

  protected toggleStatus(): void {
    const user = this.user();
    if (!user) return;

    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    this.saving.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    this.userService.updateStatus(user.id, nextStatus).subscribe({
      next: (response) => {
        this.saving.set(false);
        this.user.set(response.user);
        this.selectedRoles.set([...response.user.roles]);
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.errorMessage.set(error.error?.message || 'Unable to update the account status.');
      },
    });
  }
}
