import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import { AuthService } from './auth.service';
import {
  MyTroop,
  MyTroopsResponse,
  TroopActionResponse,
  TroopDetailResponse,
  TroopListResponse,
  TroopOptionsResponse,
  TroopStructurePayload,
} from '../../models/troop.model';

@Injectable({ providedIn: 'root' })
export class TroopService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly troopsUrl = `${API_URL}/troops`;

  readonly myTroops = signal<MyTroop[]>([]);
  readonly secretaryTroops = signal<MyTroop[]>([]);

  list(): Observable<TroopListResponse> {
    return this.http.get<TroopListResponse>(this.troopsUrl);
  }

  options(): Observable<TroopOptionsResponse> {
    return this.http.get<TroopOptionsResponse>(`${this.troopsUrl}/options`);
  }

  getById(troopId: string): Observable<TroopDetailResponse> {
    return this.http.get<TroopDetailResponse>(`${this.troopsUrl}/${troopId}`);
  }

  create(formData: FormData): Observable<TroopActionResponse> {
    return this.http.post<TroopActionResponse>(this.troopsUrl, formData);
  }

  update(troopId: string, formData: FormData): Observable<TroopActionResponse> {
    return this.http.put<TroopActionResponse>(`${this.troopsUrl}/${troopId}`, formData);
  }

  delete(troopId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.troopsUrl}/${troopId}`);
  }

  addLeader(troopId: string, userId: string): Observable<TroopActionResponse> {
    return this.http.post<TroopActionResponse>(`${this.troopsUrl}/${troopId}/leaders`, { userId });
  }

  removeLeader(troopId: string, userId: string): Observable<TroopActionResponse> {
    return this.http.delete<TroopActionResponse>(`${this.troopsUrl}/${troopId}/leaders/${userId}`);
  }

  updateStructure(troopId: string, payload: TroopStructurePayload): Observable<TroopActionResponse> {
    return this.http.put<TroopActionResponse>(`${this.troopsUrl}/${troopId}/structure`, payload);
  }

  refreshMine(): void {
    if (!this.auth.isTroopLeader()) {
      this.myTroops.set([]);
      return;
    }
    this.http.get<MyTroopsResponse>(`${this.troopsUrl}/mine`).subscribe({
      next: (response) => this.myTroops.set(response.troops),
      error: () => this.myTroops.set([]),
    });
  }

  refreshSecretary(): void {
    if (!this.auth.hasAnyRole('Leader', 'Troop_General_Secretary')) {
      this.secretaryTroops.set([]);
      return;
    }
    this.http.get<MyTroopsResponse>(`${this.troopsUrl}/secretary`).subscribe({
      next: (response) => this.secretaryTroops.set(response.troops),
      error: () => this.secretaryTroops.set([]),
    });
  }
}
