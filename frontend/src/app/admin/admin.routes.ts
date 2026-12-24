import { AdminHomeLayoutComponent } from './home-layout/admin-home-layout.component';
import { AdminCategoriesComponent } from './categories/admin-categories.component';
import { Routes } from '@angular/router';
import { AdminChannelsComponent } from './channels/admin-channels.component';
import { AdminDashboardComponent } from './dashboard/admin-dashboard.component';
import { AdminLayoutComponent } from './layout/admin-layout.component';
import { AdminLibraryComponent } from './library/admin-library.component';
import { AdminLoginComponent } from './login/admin-login.component';
import { QuickAddPageComponent } from './quick-add/page/quick-add-page.component';
import { AdminScheduleComponent } from './schedule/admin-schedule.component';
import { AdminSyncComponent } from './sync/admin-sync.component';
import { AdminPlansComponent } from './plans/admin-plans.component';
import { adminGuard, adminGuestGuard } from './admin.guard';

// Router riêng của admin, nằm dưới /admin và không đổi theo ngôn ngữ.
// Trang mới cần đăng nhập: thêm vào 'children' của layout.
export const ADMIN_ROUTES: Routes = [
  { path: 'login', component: AdminLoginComponent, canActivate: [adminGuestGuard] },
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [adminGuard],
    children: [
      { path: '', component: AdminDashboardComponent },
      { path: 'channels', component: AdminChannelsComponent },
      { path: 'library', component: AdminLibraryComponent },
      { path: 'sync', component: AdminSyncComponent },
      { path: 'home-layout', component: AdminHomeLayoutComponent },
      { path: 'categories', component: AdminCategoriesComponent },
      { path: 'schedule', component: AdminScheduleComponent },
      { path: 'plans', component: AdminPlansComponent },
      { path: 'promotions', loadComponent: () => import('./promotions/promotions.component').then(m => m.PromotionsComponent) },
      { path: 'quick-add', component: QuickAddPageComponent },
    ],
  },
  { path: '**', redirectTo: '' },
];
