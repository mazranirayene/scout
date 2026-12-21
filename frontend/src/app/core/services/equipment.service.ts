import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import {
  AssignableUsersResponse,
  EquipmentActionResponse,
  EquipmentDetailResponse,
  EquipmentListResponse,
  EquipmentTypeActionResponse,
} from '../../models/equipment.model';

@Injectable({ providedIn: 'root' })
export class EquipmentService {
  private readonly http = inject(HttpClient);
  private readonly equipmentUrl = `${API_URL}/equipment`;

  list(): Observable<EquipmentListResponse> {
    return this.http.get<EquipmentListResponse>(this.equipmentUrl);
  }

  createType(name: string): Observable<EquipmentTypeActionResponse> {
    return this.http.post<EquipmentTypeActionResponse>(this.equipmentUrl, { name });
  }

  updateType(typeId: string, name: string): Observable<EquipmentTypeActionResponse> {
    return this.http.put<EquipmentTypeActionResponse>(`${this.equipmentUrl}/${typeId}`, { name });
  }

  deleteType(typeId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.equipmentUrl}/${typeId}`);
  }

  assignableUsers(): Observable<AssignableUsersResponse> {
    return this.http.get<AssignableUsersResponse>(`${this.equipmentUrl}/assignable-users`);
  }

  getById(typeId: string): Observable<EquipmentDetailResponse> {
    return this.http.get<EquipmentDetailResponse>(`${this.equipmentUrl}/${typeId}`);
  }

  createItem(typeId: string, formData: FormData): Observable<EquipmentActionResponse> {
    return this.http.post<EquipmentActionResponse>(`${this.equipmentUrl}/${typeId}/items`, formData);
  }

  updateItem(itemId: string, formData: FormData): Observable<EquipmentActionResponse> {
    return this.http.put<EquipmentActionResponse>(`${this.equipmentUrl}/items/${itemId}`, formData);
  }

  deleteItem(itemId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.equipmentUrl}/items/${itemId}`);
  }
}
