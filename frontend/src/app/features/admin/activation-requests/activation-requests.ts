import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { User } from '../../../models/user.model';

@Component({
  selector: 'app-activation-requests',
  imports: [RouterLink, DatePipe],
  templateUrl: './activation-requests.html',
  styleUrls: ['./activation-requests.css', '../admin-shared.css'],
})
export class ActivationRequests implements OnInit {
  private readonly userService = inject(UserService);
  protected readonly auth = inject(AuthService);

  protected readonly requests = signal<User[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');
  protected readonly busyId = signal<string | null>(null);

  protected readonly rejectingUser = signal<User | null>(null);
  protected readonly rejectReason = signal('');
  protected readonly rejectError = signal('');
  protected readonly rejecting = signal(false);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.userService.pendingRequests().subscribe({
      next: (response) => {
        this.requests.set(response.users);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(error.error?.message || 'Unable to load activation requests.');
      },
    });
  }

  protected approve(user: User): void {
    this.successMessage.set('');
    this.errorMessage.set('');
    this.busyId.set(user.id);
    this.userService.approve(user.id).subscribe({
      next: (response) => {
        this.busyId.set(null);
        this.requests.update((list) => list.filter((item) => item.id !== user.id));
        this.successMessage.set(`${response.message}. The account is now active.`);
      },
      error: (error: HttpErrorResponse) => {
        this.busyId.set(null);
        this.errorMessage.set(error.error?.message || 'Unable to activate this account.');
      },
    });
  }

  protected openReject(user: User): void {
    this.rejectReason.set('');
    this.rejectError.set('');
    this.rejectingUser.set(user);
  }

  protected closeReject(): void {
    if (this.rejecting()) return;
    this.rejectingUser.set(null);
    this.rejectError.set('');
  }

  protected onReasonInput(event: Event): void {
    this.rejectReason.set((event.target as HTMLTextAreaElement).value);
    if (this.rejectError()) this.rejectError.set('');
  }

  protected confirmReject(): void {
    const target = this.rejectingUser();
    if (!target) return;

    const reason = this.rejectReason().trim();
    if (!reason) {
      this.rejectError.set('Please write the reason for refusing this account.');
      return;
    }
    if (reason.length > 500) {
      this.rejectError.set('Reason must not exceed 500 characters.');
      return;
    }

    this.rejecting.set(true);
    this.rejectError.set('');
    this.userService.reject(target.id, reason).subscribe({
      next: () => {
        this.rejecting.set(false);
        this.rejectingUser.set(null);
        this.requests.update((list) => list.filter((item) => item.id !== target.id));
        this.successMessage.set(
          `${target.firstName} ${target.lastName}'s request has been refused. The reason has been sent to the user.`
        );
      },
      error: (error: HttpErrorResponse) => {
        this.rejecting.set(false);
        this.rejectError.set(
          error.error?.errors?.reason || error.error?.message || 'Unable to refuse this request.'
        );
      },
    });
  }
}
