import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import { AccountStatus, User, UserRole } from '../../models/user.model';

export interface UserCounts {
  total: number;
  active: number;
  pending: number;
  rejected: number;
  disabled: number;
}

export interface UserListResponse {
  users: User[];
  total: number;
  page: number;
  pages: number;
  limit: number;
  counts: UserCounts;
}

export interface UserListParams {
  search?: string;
  role?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface PendingRequestsResponse {
  users: User[];
  count: number;
}

export interface UserActionResponse {
  message: string;
  user: User;
}

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly usersUrl = `${API_URL}/users`;

  list(params: UserListParams): Observable<UserListResponse> {
    let httpParams = new HttpParams();
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.role) httpParams = httpParams.set('role', params.role);
    if (params.status) httpParams = httpParams.set('status', params.status);
    if (params.page) httpParams = httpParams.set('page', params.page);
    if (params.limit) httpParams = httpParams.set('limit', params.limit);
    return this.http.get<UserListResponse>(this.usersUrl, { params: httpParams });
  }

  pendingRequests(): Observable<PendingRequestsResponse> {
    return this.http.get<PendingRequestsResponse>(`${this.usersUrl}/pending-requests`);
  }

  getById(id: string): Observable<{ user: User }> {
    return this.http.get<{ user: User }>(`${this.usersUrl}/${id}`);
  }

  updateRoles(id: string, roles: UserRole[]): Observable<UserActionResponse> {
    return this.http.patch<UserActionResponse>(`${this.usersUrl}/${id}/roles`, { roles });
  }

  updateStatus(id: string, status: Extract<AccountStatus, 'active' | 'disabled'>): Observable<UserActionResponse> {
    return this.http.patch<UserActionResponse>(`${this.usersUrl}/${id}/status`, { status });
  }

  approve(id: string): Observable<UserActionResponse> {
    return this.http.patch<UserActionResponse>(`${this.usersUrl}/${id}/approve`, {});
  }

  reject(id: string, reason: string): Observable<UserActionResponse> {
    return this.http.patch<UserActionResponse>(`${this.usersUrl}/${id}/reject`, { reason });
  }
}
