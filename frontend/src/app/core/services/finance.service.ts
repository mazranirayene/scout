import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api.config';
import {
  ReportActionResponse,
  ReportDetailResponse,
  ReportListResponse,
  ReportPayload,
  TransactionActionResponse,
  TransactionListResponse,
} from '../../models/finance.model';

@Injectable({ providedIn: 'root' })
export class FinanceService {
  private readonly http = inject(HttpClient);
  private readonly financeUrl = `${API_URL}/finance`;

  listTransactions(): Observable<TransactionListResponse> {
    return this.http.get<TransactionListResponse>(`${this.financeUrl}/transactions`);
  }

  createTransaction(formData: FormData): Observable<TransactionActionResponse> {
    return this.http.post<TransactionActionResponse>(`${this.financeUrl}/transactions`, formData);
  }

  updateTransaction(transactionId: string, formData: FormData): Observable<TransactionActionResponse> {
    return this.http.put<TransactionActionResponse>(
      `${this.financeUrl}/transactions/${transactionId}`,
      formData
    );
  }

  deleteTransaction(transactionId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.financeUrl}/transactions/${transactionId}`);
  }

  listReports(): Observable<ReportListResponse> {
    return this.http.get<ReportListResponse>(`${this.financeUrl}/reports`);
  }

  getReport(reportId: string): Observable<ReportDetailResponse> {
    return this.http.get<ReportDetailResponse>(`${this.financeUrl}/reports/${reportId}`);
  }

  createReport(payload: ReportPayload): Observable<ReportActionResponse> {
    return this.http.post<ReportActionResponse>(`${this.financeUrl}/reports`, payload);
  }

  updateReport(reportId: string, payload: ReportPayload): Observable<ReportActionResponse> {
    return this.http.put<ReportActionResponse>(`${this.financeUrl}/reports/${reportId}`, payload);
  }

  deleteReport(reportId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.financeUrl}/reports/${reportId}`);
  }
}
