import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { EquipmentService } from '../../../core/services/equipment.service';
import { FileDropDirective } from '../../../shared/directives/file-drop.directive';
import {
  Assignee,
  DEFAULT_EQUIPMENT_PHOTO,
  EQUIPMENT_STATUS_LABELS,
  EQUIPMENT_STATUS_OPTIONS,
  EquipmentCounts,
  EquipmentItem,
  EquipmentStatus,
  EquipmentType,
} from '../../../models/equipment.model';

const MAX_PHOTO_SIZE = 10 * 1024 * 1024;

@Component({
  selector: 'app-equipment-detail',
  imports: [RouterLink, FileDropDirective],
  templateUrl: './equipment-detail.html',
  styleUrls: ['./equipment-detail.css', '../admin-shared.css'],
})
export class EquipmentDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly equipmentService = inject(EquipmentService);
  protected readonly auth = inject(AuthService);

  protected readonly statusOptions = EQUIPMENT_STATUS_OPTIONS;
  protected readonly statusLabels = EQUIPMENT_STATUS_LABELS;
  protected readonly defaultPhotoUrl = this.auth.fileUrl(DEFAULT_EQUIPMENT_PHOTO);

  protected readonly typeId = signal('');
  protected readonly type = signal<EquipmentType | null>(null);
  protected readonly items = signal<EquipmentItem[]>([]);
  protected readonly users = signal<Assignee[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');

  protected readonly counts = computed<EquipmentCounts>(() => {
    const counts: EquipmentCounts = { total: 0, available: 0, broken: 0, maintenance: 0, inUse: 0 };
    for (const item of this.items()) {
      counts.total += 1;
      if (item.status === 'available') counts.available += 1;
      else if (item.status === 'broken') counts.broken += 1;
      else if (item.status === 'maintenance') counts.maintenance += 1;
      else counts.inUse += 1;
    }
    return counts;
  });

  protected readonly formOpen = signal(false);
  protected readonly editingItem = signal<EquipmentItem | null>(null);
  protected readonly formName = signal('');
  protected readonly formStatus = signal<EquipmentStatus>('available');
  protected readonly formAssignedTo = signal('');
  protected readonly formErrors = signal<Record<string, string>>({});
  protected readonly formError = signal('');
  protected readonly saving = signal(false);
  protected readonly photoPreview = signal<string | null>(null);
  protected readonly photoName = signal('');
  protected readonly photoError = signal('');
  protected readonly removePhotoFlag = signal(false);

  protected readonly deletingItem = signal<EquipmentItem | null>(null);
  protected readonly deleting = signal(false);

  private selectedPhoto: File | null = null;

  ngOnInit(): void {
    this.typeId.set(this.route.snapshot.paramMap.get('typeId') ?? '');
    this.load();
    this.equipmentService.assignableUsers().subscribe({
      next: (response) => this.users.set(response.users),
      error: () => this.users.set([]),
    });
  }

  protected load(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.equipmentService.getById(this.typeId()).subscribe({
      next: (response) => {
        this.type.set(response.type);
        this.items.set(response.items);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(error.error?.message || 'Unable to load this equipment.');
      },
    });
  }

  private refresh(): void {
    this.equipmentService.getById(this.typeId()).subscribe({
      next: (response) => {
        this.type.set(response.type);
        this.items.set(response.items);
      },
      error: () => {},
    });
  }

  protected openAdd(): void {
    this.resetFormState();
    this.editingItem.set(null);
    this.formName.set(`${this.type()?.name ?? 'Equipment'} ${this.items().length + 1}`);
    this.formStatus.set('available');
    this.formAssignedTo.set('');
    this.formOpen.set(true);
  }

  protected openEdit(item: EquipmentItem): void {
    this.resetFormState();
    this.editingItem.set(item);
    this.formName.set(item.name);
    this.formStatus.set(item.status);
    this.formAssignedTo.set(item.assignedTo?.id ?? '');
    this.formOpen.set(true);
  }

  private resetFormState(): void {
    this.selectedPhoto = null;
    this.formErrors.set({});
    this.formError.set('');
    this.photoPreview.set(null);
    this.photoName.set('');
    this.photoError.set('');
    this.removePhotoFlag.set(false);
  }

  protected closeForm(): void {
    if (this.saving()) return;
    this.formOpen.set(false);
    this.editingItem.set(null);
  }

  protected onNameInput(event: Event): void {
    this.formName.set((event.target as HTMLInputElement).value);
    if (this.formErrors()['name']) this.clearFieldError('name');
  }

  protected onStatusChange(event: Event): void {
    const status = (event.target as HTMLSelectElement).value as EquipmentStatus;
    this.formStatus.set(status);
    if (status !== 'in_use') this.formAssignedTo.set('');
    if (this.formErrors()['status']) this.clearFieldError('status');
    if (this.formErrors()['assignedTo']) this.clearFieldError('assignedTo');
  }

  protected onUserChange(event: Event): void {
    this.formAssignedTo.set((event.target as HTMLSelectElement).value);
    if (this.formErrors()['assignedTo']) this.clearFieldError('assignedTo');
  }

  private clearFieldError(field: string): void {
    this.formErrors.update((errors) => {
      const next = { ...errors };
      delete next[field];
      return next;
    });
    if (Object.keys(this.formErrors()).length === 0) this.formError.set('');
  }

  protected formPhoto(): string {
    const preview = this.photoPreview();
    if (preview) return preview;
    if (this.removePhotoFlag()) return this.defaultPhotoUrl;
    const editing = this.editingItem();
    return this.auth.fileUrl(editing ? editing.photo : DEFAULT_EQUIPMENT_PHOTO);
  }

  protected hasCustomPhoto(): boolean {
    const photo = this.editingItem()?.photo;
    return Boolean(photo && !photo.includes('default-equipment'));
  }

  protected canRemovePhoto(): boolean {
    return this.photoPreview() !== null || (this.hasCustomPhoto() && !this.removePhotoFlag());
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
      this.photoError.set('Equipment photo must be an image (JPG, PNG, WEBP or GIF).');
      input.value = '';
      return;
    }
    if (file.size > MAX_PHOTO_SIZE) {
      this.photoError.set('Equipment photo is too large (maximum 10 MB).');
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
    const input = document.getElementById('eq-photo-input') as HTMLInputElement | null;
    if (input) input.value = '';
  }

  protected onFormSubmit(event: Event): void {
    event.preventDefault();
    this.submitForm();
  }

  protected submitForm(): void {
    if (this.saving()) return;
    const name = this.formName().trim();
    const status = this.formStatus();
    const assignedTo = status === 'in_use' ? this.formAssignedTo() : '';

    const errors: Record<string, string> = {};
    if (!name) errors['name'] = 'Equipment name is required.';
    else if (name.length < 2) errors['name'] = 'Equipment name must be at least 2 characters.';
    else if (name.length > 80) errors['name'] = 'Equipment name must not exceed 80 characters.';
    if (status === 'in_use' && !assignedTo) {
      errors['assignedTo'] = 'Please select the user using this equipment.';
    }
    if (Object.keys(errors).length > 0) {
      this.formErrors.set(errors);
      this.formError.set('Please check the form fields.');
      return;
    }

    const formData = new FormData();
    formData.append('name', name);
    formData.append('status', status);
    if (status === 'in_use') formData.append('assignedTo', assignedTo);
    if (this.selectedPhoto) formData.append('photo', this.selectedPhoto);
    else if (this.removePhotoFlag()) formData.append('removePhoto', 'true');

    const editing = this.editingItem();
    this.saving.set(true);
    this.formError.set('');
    this.formErrors.set({});
    this.successMessage.set('');
    this.errorMessage.set('');

    const request = editing
      ? this.equipmentService.updateItem(editing.id, formData)
      : this.equipmentService.createItem(this.typeId(), formData);

    request.subscribe({
      next: (response) => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.editingItem.set(null);
        this.selectedPhoto = null;
        this.photoPreview.set(null);
        this.successMessage.set(response.message);
        this.refresh();
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);
        this.formError.set(error.error?.message || 'Unable to save this equipment.');
        if (error.error?.errors) this.formErrors.set(error.error.errors);
      },
    });
  }

  protected openDelete(item: EquipmentItem): void {
    this.deletingItem.set(item);
  }

  protected closeDelete(): void {
    if (this.deleting()) return;
    this.deletingItem.set(null);
  }

  protected confirmDelete(): void {
    const item = this.deletingItem();
    if (!item || this.deleting()) return;
    this.deleting.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');
    this.equipmentService.deleteItem(item.id).subscribe({
      next: (response) => {
        this.deleting.set(false);
        this.deletingItem.set(null);
        this.items.update((list) => list.filter((current) => current.id !== item.id));
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.deleting.set(false);
        this.deletingItem.set(null);
        this.errorMessage.set(error.error?.message || 'Unable to delete this equipment.');
      },
    });
  }
}
