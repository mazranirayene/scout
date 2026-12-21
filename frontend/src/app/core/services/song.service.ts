import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import {
  SongActionResponse,
  SongDetailResponse,
  SongListResponse,
} from '../../models/song.model';

@Injectable({ providedIn: 'root' })
export class SongService {
  private readonly http = inject(HttpClient);
  private readonly songsUrl = `${API_URL}/songs`;

  list(): Observable<SongListResponse> {
    return this.http.get<SongListResponse>(this.songsUrl);
  }

  getById(songId: string): Observable<SongDetailResponse> {
    return this.http.get<SongDetailResponse>(`${this.songsUrl}/${songId}`);
  }

  create(formData: FormData): Observable<SongActionResponse> {
    return this.http.post<SongActionResponse>(this.songsUrl, formData);
  }

  update(songId: string, formData: FormData): Observable<SongActionResponse> {
    return this.http.put<SongActionResponse>(`${this.songsUrl}/${songId}`, formData);
  }

  delete(songId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.songsUrl}/${songId}`);
  }
}
