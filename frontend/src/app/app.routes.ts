import { Routes } from '@angular/router';
import { authGuard, landingGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    title: 'Djerba Ajim - Tunisian Scout Association',
    canActivate: [landingGuard],
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  {
    path: 'login',
    title: 'Login | Djerba Ajim - Tunisian Scout Association',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    title: 'Join Us | Djerba Ajim - Tunisian Scout Association',
    loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./shared/components/dashboard-layout/dashboard-layout').then((m) => m.DashboardLayout),
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard | Djerba Ajim - Tunisian Scout Association',
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'profile',
        title: 'My Profile | Djerba Ajim - Tunisian Scout Association',
        loadComponent: () => import('./features/profile/profile').then((m) => m.Profile),
      },
      {
        path: 'songs',
        title: 'Songs | Djerba Ajim - Tunisian Scout Association',
        loadComponent: () => import('./features/songs/song-list/song-list').then((m) => m.SongList),
      },
      {
        path: 'songs/:songId',
        title: 'Song Details | Djerba Ajim - Tunisian Scout Association',
        loadComponent: () => import('./features/songs/song-detail/song-detail').then((m) => m.SongDetail),
      },
      {
        path: 'admin/users',
        title: 'Users Management | Djerba Ajim - Tunisian Scout Association',
        canActivate: [roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader')],
        loadComponent: () =>
          import('./features/admin/users-management/users-management').then((m) => m.UsersManagement),
      },
      {
        path: 'admin/users/requests',
        title: 'Activation Requests | Djerba Ajim - Tunisian Scout Association',
        canActivate: [roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader')],
        loadComponent: () =>
          import('./features/admin/activation-requests/activation-requests').then((m) => m.ActivationRequests),
      },
      {
        path: 'admin/users/:id',
        title: 'User Details | Djerba Ajim - Tunisian Scout Association',
        canActivate: [roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader')],
        loadComponent: () => import('./features/admin/user-detail/user-detail').then((m) => m.UserDetail),
      },
      {
        path: 'equipment',
        title: 'Equipment Management | Djerba Ajim - Tunisian Scout Association',
        canActivate: [
          roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Equipment_Manager'),
        ],
        loadComponent: () =>
          import('./features/admin/equipment-list/equipment-list').then((m) => m.EquipmentList),
      },
      {
        path: 'equipment/:typeId',
        title: 'Equipment Details | Djerba Ajim - Tunisian Scout Association',
        canActivate: [
          roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Equipment_Manager'),
        ],
        loadComponent: () =>
          import('./features/admin/equipment-detail/equipment-detail').then((m) => m.EquipmentDetail),
      },
      {
        path: 'finance',
        title: 'Finance Management | Djerba Ajim - Tunisian Scout Association',
        canActivate: [roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Treasurer')],
        loadComponent: () =>
          import('./features/finance/finance/finance').then((m) => m.FinancePage),
      },
      {
        path: 'finance/reports/:reportId',
        title: 'Financial Report | Djerba Ajim - Tunisian Scout Association',
        canActivate: [roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Treasurer')],
        loadComponent: () =>
          import('./features/finance/report/report').then((m) => m.FinancialReportPage),
      },
      {
        path: 'reports',
        title: 'Reports & Decisions | Djerba Ajim - Tunisian Scout Association',
        canActivate: [
          roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'General_Secretary'),
        ],
        loadComponent: () =>
          import('./features/reports/report-list/report-list').then((m) => m.ReportList),
      },
      {
        path: 'reports/:reportId',
        title: 'Report | Djerba Ajim - Tunisian Scout Association',
        canActivate: [
          roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'General_Secretary'),
        ],
        loadComponent: () =>
          import('./features/reports/report-detail/report-detail').then((m) => m.ReportDetailPage),
      },
      {
        path: 'troops',
        title: 'Troop Management | Djerba Ajim - Tunisian Scout Association',
        canActivate: [roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader')],
        loadComponent: () =>
          import('./features/troops/troop-list/troop-list').then((m) => m.TroopList),
      },
      {
        path: 'troops/:troopId/reports',
        title: 'Troop Reports | Djerba Ajim - Tunisian Scout Association',
        canActivate: [
          roleGuard(
            'Scout_Group_Leader',
            'Assistant_Scout_Group_Leader',
            'Troop_Leader',
            'Leader',
            'Troop_General_Secretary'
          ),
        ],
        loadComponent: () =>
          import('./features/troops/troop-reports/troop-reports').then((m) => m.TroopReportsPage),
      },
      {
        path: 'troops/:troopId',
        title: 'Troop | Djerba Ajim - Tunisian Scout Association',
        canActivate: [
          roleGuard('Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Troop_Leader'),
        ],
        loadComponent: () =>
          import('./features/troops/troop-detail/troop-detail').then((m) => m.TroopDetailPage),
      },
    ],
  },
  {
    path: '**',
    title: 'Page Not Found | Djerba Ajim - Tunisian Scout Association',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
