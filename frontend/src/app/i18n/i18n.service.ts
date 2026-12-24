import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { LANGUAGES } from './languages';
import { Page } from './pages';
import type { Key } from './types';

const STORAGE_KEY = 'lang';

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly languages = LANGUAGES;
  lang = signal(localStorage.getItem(STORAGE_KEY) ?? LANGUAGES[0].code);
  private current = computed(() => LANGUAGES.find((l) => l.code === this.lang()) ?? LANGUAGES[0]);

  private router = inject(Router);

  constructor() {
    // Mở đường dẫn của ngôn ngữ nào thì giao diện theo ngôn ngữ đó.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const lang = this.leaf().data['lang'];
      if (lang) this.lang.set(lang);
    });

    effect(() => {
      localStorage.setItem(STORAGE_KEY, this.lang());
      document.documentElement.lang = this.current().code;
    });
  }

  /** Đổi ngôn ngữ và đổi luôn đường dẫn của trang đang mở. */
  use(code: string) {
    this.lang.set(code);
    const { data, params, queryParams } = this.leaf();
    const page: Page | undefined = data['page'];
    if (page) this.router.navigate([this.link(page, params['id'])], { queryParams, replaceUrl: true });
  }

  /** Đường dẫn của một trang theo ngôn ngữ đang chọn. */
  link = (page: Page, id: string | number = ''): string =>
    '/' + this.current().messages.route[page].replace(':id', String(id));

  private find(key: string): string | undefined {
    const [file, name] = key.split('.');
    const messages: Record<string, Record<string, string>> = this.current().messages;
    return messages[file]?.[name];
  }

  private leaf(): ActivatedRouteSnapshot {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return route;
  }

  /** Chữ trên giao diện. Chỗ {ten} được thay bằng params.ten. */
  t = (key: Key, params: Record<string, string | number> = {}): string =>
    (this.find(key) ?? key).replace(/\{(\w+)\}/g, (match, name) => String(params[name] ?? match));

  /** Chữ nằm trong dữ liệu: dịch từng đoạn (ngăn bởi ' · ') là khoá, còn lại giữ nguyên. */
  tr = (text: string): string =>
    text
      .split(' · ')
      .map((part) => (this.find(part) === undefined ? part : this.t(part as Key)))
      .join(' · ');

  number = (value: number) => new Intl.NumberFormat(this.current().locale).format(value);

  months = (value: number) =>
    new Intl.NumberFormat(this.current().locale, { style: 'unit', unit: 'month', unitDisplay: 'long' }).format(value);

  date = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(this.current().locale, options).format(new Date(value));
}
