import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { API_ORIGIN, API_URL } from '../api.config';
import { AuthResponse, LoginRequest, ROLE_LABELS, User, UserRole } from '../../models/user.model';

const TOKEN_KEY = 'scout_token';
const USER_KEY = 'scout_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly authUrl = `${API_URL}/auth`;
  private readonly currentUser = signal<User | null>(this.readStoredUser());

  readonly user = this.currentUser.asReadonly();
  readonly isLoggedIn = computed(() => this.currentUser() !== null);
  readonly isActive = computed(() => this.currentUser()?.status === 'active');
  readonly isAdmin = computed(() => {
    const user = this.currentUser();
    return user !== null && user.status === 'active' && user.roles.includes('Scout_Group_Leader');
  });
  readonly canManageUsers = computed(() =>
    this.hasAnyRole('Scout_Group_Leader', 'Assistant_Scout_Group_Leader')
  );
  readonly canManageEquipment = computed(() =>
    this.hasAnyRole('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Equipment_Manager')
  );
  readonly canManageSongs = computed(() =>
    this.hasAnyRole('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Song_Leader')
  );
  readonly canManageFinance = computed(() =>
    this.hasAnyRole('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Treasurer')
  );
  readonly canManageReports = computed(() =>
    this.hasAnyRole('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'General_Secretary')
  );
  readonly canManageTroops = computed(() =>
    this.hasAnyRole('Scout_Group_Leader', 'Assistant_Scout_Group_Leader')
  );
  readonly isTroopLeader = computed(() => this.hasAnyRole('Troop_Leader'));

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.authUrl}/login`, credentials)
      .pipe(tap((response) => this.saveSession(response)));
  }

  register(formData: FormData): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authUrl}/register`, formData);
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUser.set(null);
  }

  setUser(user: User): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.currentUser.set(user);
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  hasAnyRole(...roles: UserRole[]): boolean {
    const user = this.currentUser();
    return (
      user !== null &&
      user.status === 'active' &&
      user.roles.some((role) => roles.includes(role))
    );
  }

  photoUrl(photo: string | null | undefined): string {
    if (!photo) return 'images/default-avatar.svg';
    return photo.startsWith('http') ? photo : `${API_ORIGIN}${photo}`;
  }

  fileUrl(path: string | null | undefined): string {
    if (!path) return '';
    return path.startsWith('http') ? path : `${API_ORIGIN}${path}`;
  }

  roleLabel(role: string | undefined): string {
    return ROLE_LABELS[role as UserRole] ?? 'Scout';
  }

  rolesLabel(roles: UserRole[] | undefined): string {
    if (!roles || roles.length === 0) return 'Scout';
    return roles.map((role) => this.roleLabel(role)).join(', ');
  }

  private saveSession(response: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, response.token);
    localStorage.setItem(USER_KEY, JSON.stringify(response.user));
    this.currentUser.set(response.user);
  }

  private readStoredUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      const stored = JSON.parse(raw) as User & { role?: UserRole };
      if (!Array.isArray(stored.roles)) {
        stored.roles = stored.role ? [stored.role] : ['Scout'];
        delete stored.role;
      }
      return stored;
    } catch {
      localStorage.removeItem(USER_KEY);
      return null;
    }
  }
}
