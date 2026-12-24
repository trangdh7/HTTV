import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminAuthService } from './admin-auth.service';

/** Chưa đăng nhập admin thì chuyển về trang đăng nhập admin. */
export const adminGuard: CanActivateFn = (_route, state) =>
  inject(AdminAuthService).loggedIn() ||
  inject(Router).createUrlTree(['/admin/login'], { queryParams: { returnUrl: state.url } });

/** Đã đăng nhập thì không vào lại trang đăng nhập. */
export const adminGuestGuard: CanActivateFn = () =>
  !inject(AdminAuthService).loggedIn() || inject(Router).createUrlTree(['/admin']);
