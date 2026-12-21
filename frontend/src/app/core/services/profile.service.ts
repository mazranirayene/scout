import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import { User } from '../../models/user.model';

export interface ProfileResponse {
  user: User;
}

export interface ProfileUpdateResponse {
  message: string;
  user: User;
}

export interface PasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);
  private readonly profileUrl = `${API_URL}/profile`;

  getProfile(): Observable<ProfileResponse> {
    return this.http.get<ProfileResponse>(this.profileUrl);
  }

  updateProfile(formData: FormData): Observable<ProfileUpdateResponse> {
    return this.http.put<ProfileUpdateResponse>(this.profileUrl, formData);
  }

  changePassword(payload: PasswordPayload): Observable<{ message: string }> {
    return this.http.patch<{ message: string }>(`${this.profileUrl}/password`, payload);
  }
}
