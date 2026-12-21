import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { UserRole } from '../../models/user.model';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/login']);
  }

  if (!auth.isActive()) {
    return router.createUrlTree(['/']);
  }

  return true;
};

export const roleGuard = (...allowedRoles: UserRole[]): CanActivateFn => () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn()) {
    return router.createUrlTree(['/login']);
  }

  if (!auth.isActive()) {
    return router.createUrlTree(['/']);
  }

  if (!auth.hasAnyRole(...allowedRoles)) {
    return router.createUrlTree(['/dashboard']);
  }

  return true;
};

export const landingGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isLoggedIn() && auth.isActive()) {
    return router.createUrlTree(['/dashboard']);
  }

  return true;
};
