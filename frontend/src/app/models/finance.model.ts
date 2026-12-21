export type TransactionType = 'income' | 'expense';

export interface FinanceUserRef {
  id: string;
  firstName: string;
  lastName: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  date: string;
  source: string;
  description: string;
  receipt: string | null;
  hasReceipt: boolean;
  recordedBy: FinanceUserRef | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface FinanceSummary {
  income: number;
  expenses: number;
  balance: number;
  incomeCount: number;
  expenseCount: number;
  transactionCount: number;
}

export interface TransactionListResponse {
  transactions: Transaction[];
  summary: FinanceSummary;
}

export interface TransactionActionResponse {
  message: string;
  transaction: Transaction;
}

export interface ReportTotals {
  income: number;
  expenses: number;
  balance: number;
  incomeCount: number;
  expenseCount: number;
  transactionCount: number;
}

export interface ReportSourceRow {
  source: string;
  amount: number;
  count: number;
}

export interface ReportMonthRow {
  key: string;
  label: string;
  income: number;
  expenses: number;
}

export interface ReportIncomeRow {
  id: string;
  date: string;
  source: string;
  amount: number;
}

export interface ReportExpenseRow {
  id: string;
  date: string;
  description: string;
  amount: number;
  receipt: string | null;
  hasReceipt: boolean;
}

export interface ReportSnapshot {
  generatedAt: string;
  currency: string;
  totals: ReportTotals;
  monthly: ReportMonthRow[];
  incomeBySource: ReportSourceRow[];
  income: ReportIncomeRow[];
  expenses: ReportExpenseRow[];
}

export interface FinancialReportSummary {
  id: string;
  name: string;
  periodStart: string;
  periodEnd: string;
  totals: ReportTotals;
  createdBy: FinanceUserRef | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface FinancialReportDetail extends FinancialReportSummary {
  snapshot: ReportSnapshot;
}

export interface ReportListResponse {
  reports: FinancialReportSummary[];
}

export interface ReportDetailResponse {
  report: FinancialReportDetail;
}

export interface ReportActionResponse {
  message: string;
  report: FinancialReportDetail;
}

export interface ReportPayload {
  name: string;
  periodStart: string;
  periodEnd: string;
}

export const FINANCE_CURRENCY = 'TND';
export const RECEIPT_ACCEPT = '.jpg,.jpeg,.png,.webp,.gif,.pdf';
export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;
export const RECEIPT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const round3 = (value: number): number => Math.round(value * 1000) / 1000;

export const toDateOnly = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const todayDateOnly = (): string => toDateOnly(new Date());

export const formatDateOnly = (dateStr: string): string => {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  return `${String(day).padStart(2, '0')} ${MONTH_SHORT[month - 1]} ${year}`;
};

export const formatAmount = (value: number): string =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(value);

export const compactAmount = (value: number): string => {
  const abs = Math.abs(value);
  if (abs >= 1000000) return `${Number((value / 1000000).toFixed(1))}M`;
  if (abs >= 1000) return `${Number((value / 1000).toFixed(1))}k`;
  return `${Number(value.toFixed(abs < 10 ? 2 : 0))}`;
};

export const isPdfPath = (path: string | null | undefined): boolean =>
  Boolean(path && /\.pdf(\?|$)/i.test(path));
