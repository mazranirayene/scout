import { AssociationReport, ReportSummaryStats } from './report.model';

export type TroopSlotKey =
  | 'Assistant_Troop_Leader'
  | 'Troop_General_Secretary'
  | 'Troop_Equipment_Manager'
  | 'Troop_Song_Leader'
  | 'Troop_Treasurer';

export interface TroopSlotMeta {
  key: TroopSlotKey;
  label: string;
  icon: string;
}

export const TROOP_BRANCH_SLOTS: TroopSlotMeta[] = [
  { key: 'Troop_General_Secretary', label: 'General Secretary', icon: 'bi-journal-text' },
  { key: 'Troop_Equipment_Manager', label: 'Equipment Manager', icon: 'bi-box-seam' },
  { key: 'Troop_Song_Leader', label: 'Song Leader', icon: 'bi-music-note-beamed' },
  { key: 'Troop_Treasurer', label: 'Treasurer', icon: 'bi-cash-coin' },
];

export const TROOP_SLOT_LABELS: Record<TroopSlotKey, string> = {
  Assistant_Troop_Leader: 'Assistant Troop Leader',
  Troop_General_Secretary: 'General Secretary',
  Troop_Equipment_Manager: 'Equipment Manager',
  Troop_Song_Leader: 'Song Leader',
  Troop_Treasurer: 'Treasurer',
};

export const TROOP_SLOT_KEYS: TroopSlotKey[] = [
  'Assistant_Troop_Leader',
  'Troop_General_Secretary',
  'Troop_Equipment_Manager',
  'Troop_Song_Leader',
  'Troop_Treasurer',
];

export interface TroopMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  photo: string;
}

export interface TroopSummary {
  id: string;
  name: string;
  logo: string | null;
  foundedAt: string;
  maxMembers: number;
  troopLeader: TroopMember;
  leadersCount: number;
  assignedPlaces: number;
  totalPlaces: number;
  createdAt: string;
  updatedAt: string;
}

export interface TroopTotals {
  troops: number;
  leaders: number;
  assigned: number;
  slots: number;
}

export interface TroopListResponse {
  troops: TroopSummary[];
  totals: TroopTotals;
}

export interface TroopStructure {
  slots: Record<TroopSlotKey, TroopMember | null>;
  leaderSlots: (TroopMember | null)[];
}

export interface TroopDetail {
  id: string;
  name: string;
  logo: string | null;
  foundedAt: string;
  maxMembers: number;
  troopLeader: TroopMember;
  leaders: TroopMember[];
  structure: TroopStructure;
  assignedPlaces: number;
  totalPlaces: number;
  createdAt: string;
  updatedAt: string;
}

export interface TroopDetailResponse {
  troop: TroopDetail;
}

export interface TroopActionResponse {
  message: string;
  troop: TroopDetail;
}

export interface TroopOptionsResponse {
  troopLeaders: TroopMember[];
  leaders: TroopMember[];
}

export interface MyTroop {
  id: string;
  name: string;
  logo: string | null;
}

export interface MyTroopsResponse {
  troops: MyTroop[];
}

export interface TroopFormValue {
  id: string;
  name: string;
  logo: string | null;
  foundedAt: string;
  maxMembers: number;
  troopLeader: TroopMember;
}

export const TROOP_MAX_SIMPLE_PLACES = 15;

export interface TroopStructurePayload {
  slots: Record<TroopSlotKey, string | null>;
  leaderSlots: (string | null)[];
}

export interface TroopReportsHeader {
  id: string;
  name: string;
  logo: string | null;
  troopLeader: TroopMember | null;
}

export interface TroopReportsResponse {
  troop: TroopReportsHeader;
  reports: AssociationReport[];
  summary: ReportSummaryStats;
  access: { canManageTroop: boolean };
}

export type TroopNavSection = 'overview' | 'reports';
