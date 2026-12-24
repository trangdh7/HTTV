import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';

/** Nút phân trang dùng chung cho các trang danh sách của admin. */
@Component({
  selector: 'app-admin-pager',
  imports: [IconComponent],
  template: `
    <nav [attr.aria-label]="t('admin.pagination')">
      <button type="button" [attr.aria-label]="t('admin.prevPage')" [disabled]="page() === 1" (click)="go.emit(page() - 1)">
        <app-icon name="chevron-left" />
      </button>
      @for (n of numbers(); track n) {
        <button type="button" [attr.aria-current]="n === page() ? 'page' : null" (click)="go.emit(n)">{{ n }}</button>
      }
      <button type="button" [attr.aria-label]="t('admin.nextPage')" [disabled]="page() === pages()" (click)="go.emit(page() + 1)">
        <app-icon name="chevron-right" />
      </button>
    </nav>
  `,
  styles: `
    nav { display: flex; gap: 8px; }
    button {
      display: inline-flex; justify-content: center; align-items: center; min-width: 32px; height: 32px; padding: 0;
      background: none; border: 0; border-radius: 6px; color: var(--admin-muted); font-weight: 700;
    }
    button:disabled { opacity: .4; cursor: default; }
    button[aria-current] { background: color-mix(in srgb, var(--accent) 20%, transparent); color: var(--admin-accent); }
  `,
})
export class AdminPagerComponent {
  t = inject(I18nService).t;
  page = input.required<number>();
  pages = input.required<number>();
  go = output<number>();
  numbers = computed(() => Array.from({ length: this.pages() }, (_, i) => i + 1));
}
