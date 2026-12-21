export type UserRole =
  | 'Scout_Group_Leader'
  | 'Assistant_Scout_Group_Leader'
  | 'Troop_Leader'
  | 'Assistant_Troop_Leader'
  | 'Troop_General_Secretary'
  | 'Troop_Equipment_Manager'
  | 'Troop_Song_Leader'
  | 'Troop_Treasurer'
  | 'Leader'
  | 'General_Secretary'
  | 'Equipment_Manager'
  | 'Treasurer'
  | 'Song_Leader'
  | 'Scout_Photography_Leader'
  | 'Scout';

export type AccountStatus = 'pending' | 'active' | 'rejected' | 'disabled';

export type Gender = 'Male' | 'Female';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: UserRole[];
  status: AccountStatus;
  rejectionReason?: string;
  dateOfBirth?: string;
  gender?: Gender;
  phone?: string;
  parentPhone?: string;
  healthNotes?: string;
  photo: string;
  birthCertificate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

export interface ApiError {
  message: string;
  errors?: Record<string, string>;
}

export interface RoleOption {
  value: UserRole;
  label: string;
}

export const ROLE_OPTIONS: RoleOption[] = [
  { value: 'Scout_Group_Leader', label: 'Scout Group Leader' },
  { value: 'Assistant_Scout_Group_Leader', label: 'Assistant Scout Group Leader' },
  { value: 'Troop_Leader', label: 'Troop Leader' },
  { value: 'Assistant_Troop_Leader', label: 'Assistant Troop Leader' },
  { value: 'Troop_General_Secretary', label: 'Troop General Secretary' },
  { value: 'Troop_Equipment_Manager', label: 'Troop Equipment Manager' },
  { value: 'Troop_Song_Leader', label: 'Troop Song Leader' },
  { value: 'Troop_Treasurer', label: 'Troop Treasurer' },
  { value: 'Leader', label: 'Leader' },
  { value: 'General_Secretary', label: 'General Secretary' },
  { value: 'Equipment_Manager', label: 'Equipment Manager' },
  { value: 'Treasurer', label: 'Treasurer' },
  { value: 'Song_Leader', label: 'Song Leader' },
  { value: 'Scout_Photography_Leader', label: 'Scout Photography Leader' },
  { value: 'Scout', label: 'Scout' },
];

export const ROLE_LABELS: Record<UserRole, string> = ROLE_OPTIONS.reduce(
  (labels, option) => ({ ...labels, [option.value]: option.label }),
  {} as Record<UserRole, string>
);

export const STATUS_LABELS: Record<AccountStatus, string> = {
  pending: 'Pending',
  active: 'Active',
  rejected: 'Refused',
  disabled: 'Disabled',
};
