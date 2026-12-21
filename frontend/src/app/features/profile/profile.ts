import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ProfileService } from '../../core/services/profile.service';
import { FileDropDirective } from '../../shared/directives/file-drop.directive';
import { STATUS_LABELS, User } from '../../models/user.model';

const PHONE_PATTERN = '^[0-9+\\s()-]{8,15}$';
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const DEFAULT_AVATAR = 'images/default-avatar.svg';

const passwordsMatchValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const newPassword = group.get('newPassword')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  return newPassword === confirmPassword ? null : { passwordsMismatch: true };
};

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, DatePipe, FileDropDirective],
  templateUrl: './profile.html',
  styleUrls: ['./profile.css', '../admin/admin-shared.css'],
})
export class Profile implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly profileService = inject(ProfileService);
  protected readonly auth = inject(AuthService);

  protected readonly statusLabels = STATUS_LABELS;
  protected readonly defaultAvatar = DEFAULT_AVATAR;
  protected readonly maxDate = new Date().toISOString().split('T')[0];

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly photoPreview = signal<string | null>(null);
  protected readonly photoName = signal('');
  protected readonly photoError = signal('');
  protected readonly removePhotoFlag = signal(false);

  protected readonly passwordSaving = signal(false);
  protected readonly passwordError = signal('');
  protected readonly passwordSuccess = signal('');
  protected readonly passwordFieldErrors = signal<Record<string, string>>({});
  protected readonly showCurrent = signal(false);
  protected readonly showNew = signal(false);
  protected readonly showConfirm = signal(false);

  private selectedPhoto: File | null = null;

  protected readonly profileForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    dateOfBirth: ['', Validators.required],
    gender: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.pattern(PHONE_PATTERN)]],
    parentPhone: ['', [Validators.required, Validators.pattern(PHONE_PATTERN)]],
    healthNotes: ['', Validators.maxLength(500)],
  });

  protected readonly passwordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatchValidator }
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.profileService.getProfile().subscribe({
      next: ({ user }) => {
        this.applyUser(user);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(
          error.status === 0
            ? 'Cannot reach the server. Please check that the backend is running.'
            : error.error?.message || 'Unable to load your profile.'
        );
      },
    });
  }

  private applyUser(user: User): void {
    this.auth.setUser(user);
    this.applyForm(user);
  }

  private applyForm(user: User): void {
    this.profileForm.patchValue({
      firstName: user.firstName,
      lastName: user.lastName,
      dateOfBirth: this.toDateInput(user.dateOfBirth),
      gender: user.gender ?? '',
      email: user.email,
      phone: user.phone ?? '',
      parentPhone: user.parentPhone ?? '',
      healthNotes: user.healthNotes ?? '',
    });
    this.profileForm.markAsPristine();
  }

  private toDateInput(value: string | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
  }

  protected isInvalid(name: string): boolean {
    if (this.fieldErrors()[name]) return true;
    const control = this.profileForm.get(name);
    return Boolean(control && control.touched && control.invalid);
  }

  protected fieldError(name: string): string {
    const serverError = this.fieldErrors()[name];
    if (serverError) return serverError;

    const control = this.profileForm.get(name);
    if (!control || !control.touched || control.valid) return '';

    if (control.hasError('required')) return 'This field is required.';
    if (control.hasError('email')) return 'Please enter a valid email address.';
    if (control.hasError('pattern')) return 'Please enter a valid phone number (8 to 15 digits).';
    if (control.hasError('minlength')) {
      return `Must be at least ${control.getError('minlength').requiredLength} characters.`;
    }
    if (control.hasError('maxlength')) {
      return `Must not exceed ${control.getError('maxlength').requiredLength} characters.`;
    }
    return 'Invalid value.';
  }

  protected currentPhoto(): string {
    const preview = this.photoPreview();
    if (preview) return preview;
    if (this.removePhotoFlag()) return this.defaultAvatar;
    return this.auth.photoUrl(this.auth.user()?.photo);
  }

  protected hasCustomPhoto(): boolean {
    const photo = this.auth.user()?.photo;
    return Boolean(photo && !photo.includes('default-avatar'));
  }

  protected hasPendingPreview(): boolean {
    return this.photoPreview() !== null;
  }

  protected onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.photoError.set('');
    this.selectedPhoto = null;
    this.photoPreview.set(null);
    this.photoName.set('');

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.photoError.set('Profile photo must be an image (JPG, PNG, WEBP or GIF).');
      input.value = '';
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      this.photoError.set('Profile photo is too large (maximum 5 MB).');
      input.value = '';
      return;
    }

    this.selectedPhoto = file;
    this.removePhotoFlag.set(false);
    this.photoName.set(file.name);

    const reader = new FileReader();
    reader.onload = () => this.photoPreview.set(reader.result as string);
    reader.readAsDataURL(file);
  }

  protected removePhoto(): void {
    this.selectedPhoto = null;
    this.photoName.set('');
    this.photoError.set('');
    this.photoPreview.set(null);
    this.removePhotoFlag.set(true);
    const input = document.getElementById('profile-photo-input') as HTMLInputElement | null;
    if (input) input.value = '';
  }

  protected resetForm(): void {
    const user = this.auth.user();
    if (!user) return;

    this.selectedPhoto = null;
    this.photoPreview.set(null);
    this.photoName.set('');
    this.photoError.set('');
    this.removePhotoFlag.set(false);
    this.fieldErrors.set({});
    this.errorMessage.set('');
    this.successMessage.set('');
    const input = document.getElementById('profile-photo-input') as HTMLInputElement | null;
    if (input) input.value = '';
    this.applyForm(user);
  }

  protected onSubmit(): void {
    this.errorMessage.set('');
    this.successMessage.set('');
    this.fieldErrors.set({});

    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    const value = this.profileForm.getRawValue();
    const formData = new FormData();
    formData.append('firstName', value.firstName.trim());
    formData.append('lastName', value.lastName.trim());
    formData.append('email', value.email.trim());
    formData.append('dateOfBirth', value.dateOfBirth);
    formData.append('gender', value.gender);
    formData.append('phone', value.phone.trim());
    formData.append('parentPhone', value.parentPhone.trim());
    formData.append('healthNotes', value.healthNotes.trim());

    if (this.selectedPhoto) {
      formData.append('photo', this.selectedPhoto);
    } else if (this.removePhotoFlag()) {
      formData.append('removePhoto', 'true');
    }

    this.saving.set(true);
    this.profileService.updateProfile(formData).subscribe({
      next: (response) => {
        this.saving.set(false);
        this.selectedPhoto = null;
        this.photoPreview.set(null);
        this.photoName.set('');
        this.removePhotoFlag.set(false);
        this.applyUser(response.user);
        this.successMessage.set(response.message);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.errorMessage.set(
          error.status === 0
            ? 'Cannot reach the server. Please check that the backend is running.'
            : error.error?.message || 'Unable to update your profile. Please try again.'
        );
        if (error.error?.errors) {
          this.fieldErrors.set(error.error.errors);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    });
  }

  protected togglePassword(field: 'current' | 'new' | 'confirm'): void {
    if (field === 'current') this.showCurrent.update((value) => !value);
    else if (field === 'new') this.showNew.update((value) => !value);
    else this.showConfirm.update((value) => !value);
  }

  protected isPasswordInvalid(name: 'currentPassword' | 'newPassword' | 'confirmPassword'): boolean {
    if (this.passwordFieldErrors()[name]) return true;
    const control = this.passwordForm.get(name);
    if (!control || !control.touched) return false;
    if (name === 'confirmPassword' && control.value && this.passwordForm.hasError('passwordsMismatch')) {
      return true;
    }
    return control.invalid;
  }

  protected passwordFieldError(name: 'currentPassword' | 'newPassword' | 'confirmPassword'): string {
    const serverError = this.passwordFieldErrors()[name];
    if (serverError) return serverError;

    const control = this.passwordForm.get(name);
    if (!control || !control.touched) return '';

    if (name === 'confirmPassword' && control.value && this.passwordForm.hasError('passwordsMismatch')) {
      return 'Passwords do not match.';
    }
    if (control.valid) return '';

    if (control.hasError('required')) return 'This field is required.';
    if (control.hasError('minlength')) {
      return `Must be at least ${control.getError('minlength').requiredLength} characters.`;
    }
    return 'Invalid value.';
  }

  protected onChangePassword(): void {
    this.passwordError.set('');
    this.passwordSuccess.set('');
    this.passwordFieldErrors.set({});

    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.passwordSaving.set(true);
    this.profileService.changePassword(this.passwordForm.getRawValue()).subscribe({
      next: (response) => {
        this.passwordSaving.set(false);
        this.passwordForm.reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
        this.passwordSuccess.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.passwordSaving.set(false);
        this.passwordError.set(
          error.status === 0
            ? 'Cannot reach the server. Please check that the backend is running.'
            : error.error?.message || 'Unable to update your password.'
        );
        if (error.error?.errors) {
          this.passwordFieldErrors.set(error.error.errors);
        }
      },
    });
  }
}
