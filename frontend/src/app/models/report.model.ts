export type ReportCategory = 'Camp_Report' | 'Annual_Report' | 'Decision' | 'Rule' | 'Objective';

export type ReportStatus = 'draft' | 'published';

export interface ReportCategoryMeta {
  value: ReportCategory;
  label: string;
  plural: string;
  icon: string;
  hint: string;
}

export const REPORT_CATEGORIES: ReportCategoryMeta[] = [
  {
    value: 'Camp_Report',
    label: 'Camp report',
    plural: 'Camp reports',
    icon: 'bi-tree-fill',
    hint: 'What happened during a camp: activities, attendance and lessons learned.',
  },
  {
    value: 'Annual_Report',
    label: 'Annual activity report',
    plural: 'Annual activity reports',
    icon: 'bi-calendar3',
    hint: 'The review of everything the association did during one year of activity.',
  },
  {
    value: 'Decision',
    label: 'Great decision',
    plural: 'Great decisions',
    icon: 'bi-patch-check-fill',
    hint: 'An important decision taken by the group leadership.',
  },
  {
    value: 'Rule',
    label: 'New rule',
    plural: 'New rules',
    icon: 'bi-shield-check',
    hint: 'A new rule or internal regulation that members must follow.',
  },
  {
    value: 'Objective',
    label: 'Objective',
    plural: 'Objectives',
    icon: 'bi-flag-fill',
    hint: 'A goal the association commits to reach.',
  },
];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  draft: 'Draft',
  published: 'Published',
};

export const REPORT_MIN_YEAR = 2000;
export const REPORT_MAX_YEAR = 2100;

export function reportCategoryMeta(category: ReportCategory | string): ReportCategoryMeta {
  return REPORT_CATEGORIES.find((meta) => meta.value === category) ?? REPORT_CATEGORIES[0];
}

export interface ReportAuthor {
  id: string;
  firstName: string;
  lastName: string;
}

export interface AssociationReport {
  id: string;
  title: string;
  category: ReportCategory;
  year: number;
  summary: string;
  content: string;
  status: ReportStatus;
  createdBy: ReportAuthor | null;
  updatedBy: ReportAuthor | null;
  createdAt: string;
  updatedAt: string;
}

export type AssociationReportDetail = AssociationReport;

export interface ReportSummaryStats {
  total: number;
  published: number;
  drafts: number;
  byCategory: Record<ReportCategory, number>;
  years: number[];
}

export interface ReportListResponse {
  reports: AssociationReport[];
  summary: ReportSummaryStats;
}

export interface ReportDetailResponse {
  report: AssociationReportDetail;
}

export interface ReportActionResponse {
  message: string;
  report: AssociationReportDetail;
}

export interface ReportPayload {
  title: string;
  category: ReportCategory;
  year: number;
  summary: string;
  content: string;
  status: ReportStatus;
}
