import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { TroopService } from '../../../core/services/troop.service';
import { TroopFormModal } from '../troop-form-modal/troop-form-modal';
import { TroopNav } from '../troop-nav/troop-nav';
import {
  TROOP_BRANCH_SLOTS,
  TROOP_MAX_SIMPLE_PLACES,
  TROOP_SLOT_KEYS,
  TROOP_SLOT_LABELS,
  TroopActionResponse,
  TroopDetail,
  TroopFormValue,
  TroopMember,
  TroopOptionsResponse,
  TroopSlotKey,
  TroopStructure,
  TroopStructurePayload,
} from '../../../models/troop.model';

type SlotTarget = { kind: 'role'; key: TroopSlotKey } | { kind: 'simple'; index: number };

@Component({
  selector: 'app-troop-detail',
  imports: [DatePipe, RouterLink, TroopFormModal, TroopNav],
  templateUrl: './troop-detail.html',
  styleUrls: ['./troop-detail.css', '../troop-shared.css', '../../admin/admin-shared.css'],
})
export class TroopDetailPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly troopService = inject(TroopService);
  private readonly route = inject(ActivatedRoute);

  private troopId = '';

  protected readonly troop = signal<TroopDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly successMessage = signal('');
  protected readonly actionError = signal('');

  protected readonly options = signal<TroopOptionsResponse>({ troopLeaders: [], leaders: [] });

  protected readonly editOpen = signal(false);
  protected readonly addLeaderOpen = signal(false);
  protected readonly addingLeaderId = signal<string | null>(null);
  protected readonly addLeaderError = signal('');
  protected readonly addLeaderNotice = signal('');

  protected readonly removingLeader = signal<TroopMember | null>(null);
  protected readonly removeBusy = signal(false);
  protected readonly removeError = signal('');

  protected readonly draggingId = signal<string | null>(null);
  protected readonly selectedId = signal<string | null>(null);
  protected readonly dragOverKey = signal<string | null>(null);
  protected readonly savingStructure = signal(false);

  protected readonly branchSlots = TROOP_BRANCH_SLOTS;
  protected readonly slotLabels = TROOP_SLOT_LABELS;
  protected readonly maxSimplePlaces = TROOP_MAX_SIMPLE_PLACES;

  protected readonly backLink = computed(() => (this.auth.canManageTroops() ? '/troops' : '/dashboard'));

  protected readonly selectedLeaderName = computed(() => {
    const id = this.selectedId();
    const current = this.troop();
    if (!id || !current) return '';
    const leader = current.leaders.find((member) => member.id === id);
    return leader ? `${leader.firstName} ${leader.lastName}` : '';
  });

  protected readonly placeByLeader = computed<Record<string, string>>(() => {
    const current = this.troop();
    const map: Record<string, string> = {};
    if (!current) return map;
    TROOP_SLOT_KEYS.forEach((key) => {
      const member = current.structure.slots[key];
      if (member) map[member.id] = TROOP_SLOT_LABELS[key];
    });
    current.structure.leaderSlots.forEach((member) => {
      if (member) map[member.id] = 'Leader';
    });
    return map;
  });

  protected readonly availableLeaders = computed<TroopMember[]>(() => {
    const current = this.troop();
    if (!current) return [];
    const memberIds = new Set(current.leaders.map((member) => member.id));
    return this.options().leaders.filter((leader) => !memberIds.has(leader.id));
  });

  protected readonly editValue = computed<TroopFormValue | null>(() => {
    const current = this.troop();
    if (!current) return null;
    return {
      id: current.id,
      name: current.name,
      logo: current.logo,
      foundedAt: current.foundedAt,
      maxMembers: current.maxMembers,
      troopLeader: current.troopLeader,
    };
  });

  ngOnInit(): void {
    this.troopId = this.route.snapshot.paramMap.get('troopId') || '';
    this.loadTroop();
    this.loadOptions();
  }

  protected loadTroop(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.troopService.getById(this.troopId).subscribe({
      next: (response) => {
        this.troop.set(response.troop);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.troop.set(null);
        this.errorMessage.set(error.error?.message || 'Unable to load this troop. Please try again.');
      },
    });
  }

  private loadOptions(): void {
    this.troopService.options().subscribe({
      next: (response) => this.options.set(response),
      error: () => {},
    });
  }

  protected slotOf(key: TroopSlotKey): TroopMember | null {
    return this.troop()?.structure.slots[key] ?? null;
  }

  /* ---------- Edit troop ---------- */

  protected openEdit(): void {
    this.loadOptions();
    this.editOpen.set(true);
  }

  protected closeEdit(): void {
    this.editOpen.set(false);
  }

  protected onTroopSaved(response: TroopActionResponse): void {
    this.editOpen.set(false);
    this.troop.set(response.troop);
    this.actionError.set('');
    this.successMessage.set(response.message);
    this.troopService.refreshMine();
  }

  /* ---------- Leaders ---------- */

  protected openAddLeader(): void {
    this.addLeaderError.set('');
    this.addLeaderNotice.set('');
    this.addLeaderOpen.set(true);
    this.loadOptions();
  }

  protected closeAddLeader(): void {
    if (this.addingLeaderId()) return;
    this.addLeaderOpen.set(false);
  }

  protected addLeader(leader: TroopMember): void {
    if (this.addingLeaderId()) return;
    this.addingLeaderId.set(leader.id);
    this.addLeaderError.set('');
    this.addLeaderNotice.set('');
    this.troopService.addLeader(this.troopId, leader.id).subscribe({
      next: (response) => {
        this.addingLeaderId.set(null);
        this.troop.set(response.troop);
        this.addLeaderNotice.set(response.message);
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.addingLeaderId.set(null);
        this.addLeaderError.set(
          error.error?.errors?.userId || error.error?.message || 'Unable to add this leader. Please try again.'
        );
      },
    });
  }

  protected openRemoveLeader(leader: TroopMember): void {
    this.removeError.set('');
    this.removingLeader.set(leader);
  }

  protected closeRemoveLeader(): void {
    if (this.removeBusy()) return;
    this.removingLeader.set(null);
  }

  protected confirmRemoveLeader(): void {
    const leader = this.removingLeader();
    if (!leader || this.removeBusy()) return;
    this.removeBusy.set(true);
    this.removeError.set('');
    this.troopService.removeLeader(this.troopId, leader.id).subscribe({
      next: (response) => {
        this.removeBusy.set(false);
        this.removingLeader.set(null);
        this.troop.set(response.troop);
        if (this.selectedId() === leader.id) this.selectedId.set(null);
        this.actionError.set('');
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.removeBusy.set(false);
        this.removeError.set(error.error?.message || 'Unable to remove this leader. Please try again.');
      },
    });
  }

  /* ---------- Structure tree ---------- */

  private cloneStructure(structure: TroopStructure): TroopStructure {
    const slots = {} as Record<TroopSlotKey, TroopMember | null>;
    TROOP_SLOT_KEYS.forEach((key) => {
      slots[key] = structure.slots[key];
    });
    return { slots, leaderSlots: [...structure.leaderSlots] };
  }

  private countPlaces(structure: TroopStructure): { assignedPlaces: number; totalPlaces: number } {
    let assigned = 0;
    TROOP_SLOT_KEYS.forEach((key) => {
      if (structure.slots[key]) assigned += 1;
    });
    structure.leaderSlots.forEach((member) => {
      if (member) assigned += 1;
    });
    return {
      assignedPlaces: assigned,
      totalPlaces: TROOP_SLOT_KEYS.length + structure.leaderSlots.length,
    };
  }

  private toPayload(structure: TroopStructure): TroopStructurePayload {
    const slots = {} as Record<TroopSlotKey, string | null>;
    TROOP_SLOT_KEYS.forEach((key) => {
      slots[key] = structure.slots[key]?.id ?? null;
    });
    return {
      slots,
      leaderSlots: structure.leaderSlots.map((member) => (member ? member.id : null)),
    };
  }

  private persistStructure(next: TroopStructure): void {
    const current = this.troop();
    if (!current || this.savingStructure()) return;
    const previous = this.cloneStructure(current.structure);
    this.troop.set({ ...current, structure: next, ...this.countPlaces(next) });
    this.savingStructure.set(true);
    this.actionError.set('');
    this.troopService.updateStructure(this.troopId, this.toPayload(next)).subscribe({
      next: (response) => {
        this.savingStructure.set(false);
        this.troop.set(response.troop);
        this.successMessage.set(response.message);
      },
      error: (error: HttpErrorResponse) => {
        this.savingStructure.set(false);
        const latest = this.troop();
        if (latest) {
          this.troop.set({ ...latest, structure: previous, ...this.countPlaces(previous) });
        }
        this.actionError.set(
          error.error?.message || 'Unable to update the troop structure. Please try again.'
        );
      },
    });
  }

  protected onLeaderDragStart(event: DragEvent, leader: TroopMember): void {
    if (this.savingStructure()) {
      event.preventDefault();
      return;
    }
    this.draggingId.set(leader.id);
    this.selectedId.set(null);
    this.dragOverKey.set(null);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', leader.id);
    }
  }

  protected onLeaderDragEnd(): void {
    this.draggingId.set(null);
    this.dragOverKey.set(null);
  }

  protected onSlotDragOver(event: DragEvent, slotKey: string): void {
    if (this.savingStructure()) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    if (this.dragOverKey() !== slotKey) this.dragOverKey.set(slotKey);
  }

  protected onSlotDragLeave(slotKey: string): void {
    if (this.dragOverKey() === slotKey) this.dragOverKey.set(null);
  }

  protected onSlotDrop(event: DragEvent, target: SlotTarget): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOverKey.set(null);
    const fromTransfer = event.dataTransfer?.getData('text/plain') || '';
    const leaderId = fromTransfer || this.draggingId() || this.selectedId();
    this.draggingId.set(null);
    if (leaderId) this.assign(target, leaderId);
  }

  protected onSlotClick(target: SlotTarget): void {
    const selected = this.selectedId();
    if (!selected || this.savingStructure()) return;
    this.assign(target, selected);
  }

  private assign(target: SlotTarget, leaderId: string): void {
    const current = this.troop();
    if (!current || this.savingStructure()) return;
    const leader = current.leaders.find((member) => member.id === leaderId);
    if (!leader) return;
    const next = this.cloneStructure(current.structure);
    TROOP_SLOT_KEYS.forEach((key) => {
      if (next.slots[key]?.id === leaderId) next.slots[key] = null;
    });
    next.leaderSlots = next.leaderSlots.map((member) => (member?.id === leaderId ? null : member));
    if (target.kind === 'role') next.slots[target.key] = leader;
    else next.leaderSlots[target.index] = leader;
    this.selectedId.set(null);
    this.persistStructure(next);
  }

  protected unassignSlot(target: SlotTarget): void {
    const current = this.troop();
    if (!current || this.savingStructure()) return;
    const next = this.cloneStructure(current.structure);
    if (target.kind === 'role') next.slots[target.key] = null;
    else next.leaderSlots[target.index] = null;
    this.persistStructure(next);
  }

  protected toggleSelectLeader(leader: TroopMember): void {
    if (this.savingStructure()) return;
    this.selectedId.update((current) => (current === leader.id ? null : leader.id));
  }

  protected addSimplePlace(): void {
    const current = this.troop();
    if (!current || this.savingStructure()) return;
    if (current.structure.leaderSlots.length >= TROOP_MAX_SIMPLE_PLACES) return;
    const next = this.cloneStructure(current.structure);
    next.leaderSlots.push(null);
    this.persistStructure(next);
  }

  protected removeSimplePlace(index: number): void {
    const current = this.troop();
    if (!current || this.savingStructure()) return;
    if (current.structure.leaderSlots[index]) return;
    const next = this.cloneStructure(current.structure);
    next.leaderSlots.splice(index, 1);
    this.persistStructure(next);
  }
}
