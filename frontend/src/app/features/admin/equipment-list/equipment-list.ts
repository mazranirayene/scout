import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { EquipmentService } from '../../../core/services/equipment.service';
import { EquipmentTotals, EquipmentTypeSummary } from '../../../models/equipment.model';

@Component({
  selector: 'app-equipment-list',
  imports: [RouterLink],
  templateUrl: './equipment-list.html',
  styleUrls: ['./equipment-list.css', '../admin-shared.css'],
})
export class EquipmentList implements OnInit {
  private readonly equipmentService = inject(EquipmentService);

  protected readonly types = signal<EquipmentTypeSummary[]>([]);
  protected readonly totals = signal<EquipmentTotals>({
    types: 0,
    total: 0,
    available: 0,
    broken: 0,
    maintenance: 0,
    inUse: 0,
  });
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');

  protected readonly typeFormOpen = signal(false);
  protected readonly editingType = signal<EquipmentTypeSummary | null>(null);
  protected readonly typeName = signal('');
  protected readonly typeErrors = signal<Record<string, string>>({});
  protected readonly typeFormError = signal('');
  protected readonly savingType = signal(false);

  protected readonly deletingType = signal<EquipmentTypeSummary | null>(null);
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal('');

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.equipmentService.list().subscribe({
      next: (response) => {
        this.types.set(response.types);
        this.totals.set(response.totals);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.errorMessage.set(error.error?.message || 'Unable to load equipment. Please try again.');
      },
    });
  }

  protected openAddType(): void {
    this.resetTypeForm();
    this.editingType.set(null);
    this.typeFormOpen.set(true);
  }

  protected openEditType(type: EquipmentTypeSummary): void {
    this.resetTypeForm();
    this.editingType.set(type);
    this.typeName.set(type.name);
    this.typeFormOpen.set(true);
  }

  private resetTypeForm(): void {
    this.typeName.set('');
    this.typeErrors.set({});
    this.typeFormError.set('');
  }

  protected closeTypeForm(): void {
    if (this.savingType()) return;
    this.typeFormOpen.set(false);
    this.editingType.set(null);
  }

  protected onTypeNameInput(event: Event): void {
    this.typeName.set((event.target as HTMLInputElement).value);
    if (this.typeErrors()['name']) {
      this.typeErrors.update((errors) => {
        const next = { ...errors };
        delete next['name'];
        return next;
      });
      if (Object.keys(this.typeErrors()).length === 0) this.typeFormError.set('');
    }
  }

  protected onTypeFormSubmit(event: Event): void {
    event.preventDefault();
    this.submitTypeForm();
  }

  protected submitTypeForm(): void {
    if (this.savingType()) return;
    const name = this.typeName().trim();
    const errors: Record<string, string> = {};
    if (!name) errors['name'] = 'Equipment name is required.';
    else if (name.length < 2) errors['name'] = 'Equipment name must be at least 2 characters.';
    else if (name.length > 80) errors['name'] = 'Equipment name must not exceed 80 characters.';
    if (Object.keys(errors).length > 0) {
      this.typeErrors.set(errors);
      this.typeFormError.set('Please check the form fields.');
      return;
    }

    const editing = this.editingType();
    this.savingType.set(true);
    this.typeErrors.set({});
    this.typeFormError.set('');
    this.successMessage.set('');
    this.errorMessage.set('');

    const request = editing
      ? this.equipmentService.updateType(editing.id, name)
      : this.equipmentService.createType(name);

    request.subscribe({
      next: (response) => {
        this.savingType.set(false);
        this.typeFormOpen.set(false);
        this.editingType.set(null);
        if (editing) {
          this.types.update((list) => list.map((type) => (type.id === response.type.id ? response.type : type)));
        } else {
          this.types.update((list) => [...list, response.type]);
          this.totals.update((current) => ({ ...current, types: current.types + 1 }));
        }
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.savingType.set(false);
        this.typeFormError.set(error.error?.message || 'Unable to save this equipment type.');
        if (error.error?.errors) this.typeErrors.set(error.error.errors);
      },
    });
  }

  protected openDeleteType(type: EquipmentTypeSummary): void {
    this.deleteError.set('');
    this.deletingType.set(type);
  }

  protected closeDeleteType(): void {
    if (this.deleting()) return;
    this.deletingType.set(null);
  }

  protected confirmDeleteType(): void {
    const type = this.deletingType();
    if (!type || this.deleting()) return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.successMessage.set('');
    this.errorMessage.set('');
    this.equipmentService.deleteType(type.id).subscribe({
      next: (response) => {
        this.deleting.set(false);
        this.deletingType.set(null);
        this.types.update((list) => list.filter((current) => current.id !== type.id));
        this.totals.update((current) => ({ ...current, types: Math.max(0, current.types - 1) }));
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.deleting.set(false);
        this.deleteError.set(error.error?.message || 'Unable to delete this equipment type.');
      },
    });
  }
}
