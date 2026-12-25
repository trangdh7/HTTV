import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { I18nService } from '../../../i18n/i18n.service';
import type { Key } from '../../../i18n/types';
import { IconComponent, IconName } from '../../../shared/icon.component';
import { AdminAuthService } from '../../admin-auth.service';

interface MenuItem {
  label: Key;
  icon: IconName;
  /** Chưa có trang thì bỏ trống: mục hiện mờ, không bấm được. */
  path?: string;
}

@Component({
  selector: 'app-admin-sidebar',
  imports: [RouterLink, RouterLinkActive, IconComponent],
  templateUrl: './admin-sidebar.component.html',
  styleUrl: './admin-sidebar.component.scss',
})
export class AdminSidebarComponent {
  t = inject(I18nService).t;
  private auth = inject(AdminAuthService);
  private router = inject(Router);

  groups: { title: Key; items: MenuItem[] }[] = [
    {
      title: 'admin.manage',
      items: [
        { label: 'admin.dashboard', icon: 'dashboard', path: '/admin' },
        { label: 'admin.channels', icon: 'tv', path: '/admin/channels' },
        { label: 'admin.library', icon: 'video', path: '/admin/library' },
        { label: 'admin.quickAdd', icon: 'plus', path: '/admin/quick-add' },
        { label: 'admin.schedule', icon: 'calendar', path: '/admin/schedule' },
        { label: 'admin.categories', icon: 'layers', path: '/admin/categories' },
      ],
    },
    {
      title: 'plan.section',
      items: [
        { label: 'plan.title', icon: 'box', path: '/admin/plans' },
        { label: 'plan.promo', icon: 'ticket', path: '/admin/promotions' },
      ],
    },
    {
      title: 'admin.system',
      items: [
        { label: 'admin.homeLayout', icon: 'layout', path: '/admin/home-layout' },
        { label: 'admin.sync', icon: 'sync', path: '/admin/sync' },
        { label: 'admin.settings', icon: 'settings' },
      ],
    },
  ];

  email = computed(() => this.auth.user() ?? '');
  name = computed(() => this.email().split('@')[0]);
  open = signal(false);

  logout() {
    this.auth.logout();
    this.router.navigateByUrl('/admin/login');
  }
}
