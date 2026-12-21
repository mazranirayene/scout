import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import { TroopService } from '../../../core/services/troop.service';
import { FileDropDirective } from '../../../shared/directives/file-drop.directive';
import {
  TroopActionResponse,
  TroopFormValue,
  TroopMember,
} from '../../../models/troop.model';

type FormField = 'name' | 'foundedAt' | 'maxMembers' | 'troopLeader';

@Component({
  selector: 'app-troop-form-modal',
  imports: [FileDropDirective],
  templateUrl: './troop-form-modal.html',
  styleUrls: ['./troop-form-modal.css', '../troop-shared.css'],
})
export class TroopFormModal implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly troopService = inject(TroopService);
  private readonly destroyRef = inject(DestroyRef);

  readonly troop = input<TroopFormValue | null>(null);
  readonly leaderOptions = input<TroopMember[]>([]);
  readonly lockLeader = input(false);
  readonly saved = output<TroopActionResponse>();
  readonly closed = output<void>();

  protected readonly name = signal('');
  protected readonly foundedAt = signal('');
  protected readonly maxMembers = signal('');
  protected readonly troopLeader = signal('');
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly formError = signal('');
  protected readonly saving = signal(false);

  protected readonly existingLogo = signal<string | null>(null);
  protected readonly removeLogo = signal(false);
  protected readonly logoPreview = signal<string | null>(null);
  protected readonly logoFile = signal<File | null>(null);
  protected readonly logoName = signal('');
  protected readonly logoError = signal('');

  private readonly logoInput = viewChild<ElementRef<HTMLInputElement>>('logoInput');

  protected readonly isEdit = computed(() => this.troop() !== null);
  protected readonly maxDate = new Date().toISOString().slice(0, 10);

  protected readonly leaderChoices = computed<TroopMember[]>(() => {
    const options = [...this.leaderOptions()];
    const current = this.troop();
    if (current && !options.some((option) => option.id === current.troopLeader.id)) {
      options.unshift(current.troopLeader);
    }
    return options;
  });

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.revokePreview());
    const current = this.troop();
    if (!current) return;
    this.name.set(current.name);
    this.foundedAt.set(current.foundedAt.slice(0, 10));
    this.maxMembers.set(String(current.maxMembers));
    this.troopLeader.set(current.troopLeader.id);
    this.existingLogo.set(current.logo);
  }

  protected close(): void {
    if (this.saving()) return;
    this.closed.emit();
  }

  protected onFieldInput(field: FormField, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    if (field === 'name') this.name.set(value);
    else if (field === 'foundedAt') this.foundedAt.set(value);
    else if (field === 'maxMembers') this.maxMembers.set(value);
    else this.troopLeader.set(value);

    if (this.errors()[field]) {
      this.errors.update((current) => {
        const next = { ...current };
        delete next[field];
        return next;
      });
      if (Object.keys(this.errors()).length === 0) this.formError.set('');
    }
  }

  protected onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0] ? input.files[0] : null;
    this.logoError.set('');
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      this.logoError.set('Troop logo must be an image (JPG, PNG, WEBP or GIF)');
      input.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.logoError.set('File is too large (maximum 10 MB)');
      input.value = '';
      return;
    }

    this.revokePreview();
    this.logoFile.set(file);
    this.logoName.set(file.name);
    this.removeLogo.set(false);
    this.logoPreview.set(URL.createObjectURL(file));
  }

  protected clearLogo(): void {
    this.revokePreview();
    this.logoFile.set(null);
    this.logoName.set('');
    this.logoError.set('');
    if (this.existingLogo()) this.removeLogo.set(true);
    const input = this.logoInput()?.nativeElement;
    if (input) input.value = '';
  }

  protected showDefaultEmblem(): boolean {
    if (this.logoPreview()) return false;
    if (this.existingLogo() && !this.removeLogo()) return false;
    return true;
  }

  private revokePreview(): void {
    const preview = this.logoPreview();
    if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview);
    this.logoPreview.set(null);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;

    const errors: Record<string, string> = {};
    const name = this.name().trim();
    if (!name) errors['name'] = 'Troop name is required.';
    else if (name.length < 2) errors['name'] = 'Troop name must be at least 2 characters.';
    else if (name.length > 80) errors['name'] = 'Troop name must not exceed 80 characters.';

    const foundedAt = this.foundedAt().trim();
    if (!foundedAt) errors['foundedAt'] = 'Creation date is required.';
    else if (foundedAt > this.maxDate) errors['foundedAt'] = 'Creation date cannot be in the future.';

    const maxRaw = this.maxMembers().trim();
    if (!maxRaw) errors['maxMembers'] = 'Maximum number of members is required.';
    else if (!/^\d+$/.test(maxRaw) || Number(maxRaw) < 1 || Number(maxRaw) > 500) {
      errors['maxMembers'] = 'Maximum number of members must be between 1 and 500.';
    }

    if (!this.troopLeader()) errors['troopLeader'] = 'Please select a Troop Leader.';

    if (Object.keys(errors).length > 0) {
      this.errors.set(errors);
      this.formError.set('Please check the form fields.');
      return;
    }

    const formData = new FormData();
    formData.append('name', name);
    formData.append('foundedAt', foundedAt);
    formData.append('maxMembers', maxRaw);
    formData.append('troopLeader', this.troopLeader());
    const file = this.logoFile();
    if (file) formData.append('logo', file, file.name);
    if (!file && this.removeLogo() && this.existingLogo()) formData.append('removeLogo', 'true');

    this.saving.set(true);
    this.errors.set({});
    this.formError.set('');
    this.logoError.set('');

    const current = this.troop();
    const request = current
      ? this.troopService.update(current.id, formData)
      : this.troopService.create(formData);

    request.subscribe({
      next: (response) => {
        this.saving.set(false);
        this.saved.emit(response);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.formError.set(error.error?.message || 'Unable to save this troop. Please try again.');
        if (error.error?.errors) this.errors.set(error.error.errors);
      },
    });
  }
}
