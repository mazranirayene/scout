import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import {
  ReportActionResponse,
  ReportDetailResponse,
  ReportListResponse,
  ReportPayload,
} from '../../models/report.model';
import { TroopReportsResponse } from '../../models/troop.model';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly reportsUrl = `${API_URL}/reports`;
  private readonly troopsUrl = `${API_URL}/troops`;

  listReports(): Observable<ReportListResponse> {
    return this.http.get<ReportListResponse>(this.reportsUrl);
  }

  getReport(reportId: string): Observable<ReportDetailResponse> {
    return this.http.get<ReportDetailResponse>(`${this.reportsUrl}/${reportId}`);
  }

  createReport(payload: ReportPayload): Observable<ReportActionResponse> {
    return this.http.post<ReportActionResponse>(this.reportsUrl, payload);
  }

  updateReport(reportId: string, payload: ReportPayload): Observable<ReportActionResponse> {
    return this.http.put<ReportActionResponse>(`${this.reportsUrl}/${reportId}`, payload);
  }

  deleteReport(reportId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.reportsUrl}/${reportId}`);
  }

  listTroopReports(troopId: string): Observable<TroopReportsResponse> {
    return this.http.get<TroopReportsResponse>(`${this.troopsUrl}/${troopId}/reports`);
  }

  createTroopReport(troopId: string, payload: ReportPayload): Observable<ReportActionResponse> {
    return this.http.post<ReportActionResponse>(`${this.troopsUrl}/${troopId}/reports`, payload);
  }

  updateTroopReport(
    troopId: string,
    reportId: string,
    payload: ReportPayload
  ): Observable<ReportActionResponse> {
    return this.http.put<ReportActionResponse>(
      `${this.troopsUrl}/${troopId}/reports/${reportId}`,
      payload
    );
  }

  deleteTroopReport(troopId: string, reportId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.troopsUrl}/${troopId}/reports/${reportId}`);
  }
}
