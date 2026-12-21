import { UserRole } from './user.model';

export type EquipmentStatus = 'available' | 'broken' | 'maintenance' | 'in_use';

export interface EquipmentCounts {
  total: number;
  available: number;
  broken: number;
  maintenance: number;
  inUse: number;
}

export interface EquipmentTypeSummary extends EquipmentCounts {
  id: string;
  name: string;
}

export interface EquipmentType {
  id: string;
  name: string;
}

export interface Assignee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roles?: UserRole[];
  photo?: string;
}

export interface EquipmentItem {
  id: string;
  type: string;
  name: string;
  photo: string;
  status: EquipmentStatus;
  assignedTo: Assignee | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface EquipmentTotals extends EquipmentCounts {
  types: number;
}

export interface EquipmentListResponse {
  types: EquipmentTypeSummary[];
  totals: EquipmentTotals;
}

export interface EquipmentDetailResponse {
  type: EquipmentType;
  items: EquipmentItem[];
}

export interface EquipmentTypeActionResponse {
  message: string;
  type: EquipmentTypeSummary;
}

export interface EquipmentActionResponse {
  message: string;
  item: EquipmentItem;
}

export interface AssignableUsersResponse {
  users: Assignee[];
}

export interface EquipmentStatusOption {
  value: EquipmentStatus;
  label: string;
}

export const EQUIPMENT_STATUS_OPTIONS: EquipmentStatusOption[] = [
  { value: 'available', label: 'Available' },
  { value: 'in_use', label: 'In use' },
  { value: 'maintenance', label: 'In maintenance' },
  { value: 'broken', label: 'Broken' },
];

export const EQUIPMENT_STATUS_LABELS: Record<EquipmentStatus, string> = {
  available: 'Available',
  in_use: 'In use',
  maintenance: 'In maintenance',
  broken: 'Broken',
};

export const DEFAULT_EQUIPMENT_PHOTO = '/uploads/default-equipment.svg';
