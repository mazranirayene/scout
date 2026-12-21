import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { FileDropDirective } from '../../../shared/directives/file-drop.directive';

const PHONE_PATTERN = '^[0-9+\\s()-]{8,15}$';
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const MAX_CERTIFICATE_SIZE = 10 * 1024 * 1024;

const passwordsMatchValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  return password === confirmPassword ? null : { passwordsMismatch: true };
};

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, FileDropDirective],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly maxDate = new Date().toISOString().split('T')[0];
  protected readonly defaultAvatar = 'images/default-avatar.svg';

  protected readonly showPassword = signal(false);
  protected readonly showConfirmPassword = signal(false);
  protected readonly loading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly photoPreview = signal<string | null>(null);
  protected readonly photoName = signal('');
  protected readonly photoError = signal('');
  protected readonly certificateName = signal('');
  protected readonly certificateSize = signal('');
  protected readonly certificateError = signal('');

  private selectedPhoto: File | null = null;
  private selectedCertificate: File | null = null;

  protected readonly registerForm = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
      lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
      dateOfBirth: ['', Validators.required],
      gender: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required, Validators.pattern(PHONE_PATTERN)]],
      parentPhone: ['', [Validators.required, Validators.pattern(PHONE_PATTERN)]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
      healthNotes: ['', Validators.maxLength(500)],
    },
    { validators: passwordsMatchValidator }
  );

  protected togglePassword(field: 'password' | 'confirmPassword'): void {
    if (field === 'password') {
      this.showPassword.update((value) => !value);
    } else {
      this.showConfirmPassword.update((value) => !value);
    }
  }

  protected isInvalid(name: string): boolean {
    if (this.fieldErrors()[name]) return true;
    const control = this.registerForm.get(name);
    if (!control || !control.touched) return false;
    if (name === 'confirmPassword' && control.value && this.registerForm.hasError('passwordsMismatch')) {
      return true;
    }
    return control.invalid;
  }

  protected fieldError(name: string): string {
    const serverError = this.fieldErrors()[name];
    if (serverError) return serverError;

    const control = this.registerForm.get(name);
    if (!control || !control.touched) return '';

    if (name === 'confirmPassword' && control.value && this.registerForm.hasError('passwordsMismatch')) {
      return 'Passwords do not match.';
    }
    if (control.valid) return '';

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
    this.photoName.set(file.name);

    const reader = new FileReader();
    reader.onload = () => this.photoPreview.set(reader.result as string);
    reader.readAsDataURL(file);
  }

  protected removePhoto(input: HTMLInputElement): void {
    this.selectedPhoto = null;
    this.photoPreview.set(null);
    this.photoName.set('');
    this.photoError.set('');
    input.value = '';
  }

  protected onCertificateSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.certificateError.set('');
    this.selectedCertificate = null;
    this.certificateName.set('');
    this.certificateSize.set('');

    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      this.certificateError.set('Birth certificate must be a PDF file.');
      input.value = '';
      return;
    }
    if (file.size > MAX_CERTIFICATE_SIZE) {
      this.certificateError.set('Birth certificate is too large (maximum 10 MB).');
      input.value = '';
      return;
    }

    this.selectedCertificate = file;
    this.certificateName.set(file.name);
    this.certificateSize.set(this.formatSize(file.size));
  }

  protected removeCertificate(input: HTMLInputElement): void {
    this.selectedCertificate = null;
    this.certificateName.set('');
    this.certificateSize.set('');
    this.certificateError.set('');
    input.value = '';
  }

  protected onSubmit(): void {
    this.errorMessage.set('');
    this.fieldErrors.set({});

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    if (!this.selectedCertificate) {
      this.certificateError.set('Birth certificate (PDF) is required.');
      return;
    }

    const value = this.registerForm.getRawValue();
    const formData = new FormData();

    formData.append('firstName', value.firstName.trim());
    formData.append('lastName', value.lastName.trim());
    formData.append('email', value.email.trim());
    formData.append('password', value.password);
    formData.append('confirmPassword', value.confirmPassword);
    formData.append('dateOfBirth', value.dateOfBirth);
    formData.append('gender', value.gender);
    formData.append('phone', value.phone.trim());
    formData.append('parentPhone', value.parentPhone.trim());
    formData.append('healthNotes', value.healthNotes.trim());

    if (this.selectedPhoto) {
      formData.append('photo', this.selectedPhoto);
    }
    formData.append('birthCertificate', this.selectedCertificate);

    this.loading.set(true);
    this.auth.register(formData).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/login'], {
          state: { registered: true, email: value.email.trim().toLowerCase() },
        });
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(
          error.status === 0
            ? 'Cannot reach the server. Please check that the backend is running.'
            : error.error?.message || 'Registration failed. Please try again.'
        );
        if (error.error?.errors) {
          this.fieldErrors.set(error.error.errors);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    });
  }

  private formatSize(bytes: number): string {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}
