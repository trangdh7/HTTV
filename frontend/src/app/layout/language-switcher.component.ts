import { Component, ElementRef, inject, signal } from '@angular/core';
import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-language-switcher',
  imports: [IconComponent],
  host: {
    '(document:click)': 'closeOnOutside($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
  template: `
    <button type="button" class="toggle" [class.open]="open()" [attr.aria-label]="t('header.language')"
      [attr.aria-expanded]="open()" (click)="open.set(!open())">
      <app-icon name="globe" [size]="18" />
      {{ i18n.lang().toUpperCase() }}
      <app-icon name="chevron-down" [size]="14" />
    </button>
    @if (open()) {
      <div class="menu">
        @for (l of i18n.languages; track l.code) {
          <button type="button" [class.selected]="l.code === i18n.lang()" [attr.aria-pressed]="l.code === i18n.lang()"
            [attr.lang]="l.code" (click)="choose(l.code)">
            {{ l.name }}
            @if (l.code === i18n.lang()) { <app-icon name="check" /> }
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; position: relative; flex: none; }
    button { color: #fff; border: 0; background: none; }
    .toggle {
      display: flex; align-items: center; gap: 6px; height: 40px; padding: 0 12px;
      border: 1px solid #333; border-radius: 20px; font-size: .9rem; font-weight: 700;
      transition: background .15s, border-color .15s;
    }
    .toggle:hover, .toggle.open { background: #1c1c1c; border-color: #666; }
    .menu {
      position: absolute; right: 0; top: calc(100% + 8px); z-index: 20; min-width: 170px; padding: 6px;
      background: #1c1c1c; border: 1px solid #333; border-radius: 10px; box-shadow: 0 8px 24px #000a;
    }
    .menu button {
      display: flex; justify-content: space-between; align-items: center; gap: 16px; width: 100%;
      padding: .6rem .75rem; border-radius: 6px; text-align: left; white-space: nowrap;
    }
    .menu button:hover { background: #2a2a2a; }
    .menu button.selected { color: var(--accent-text); font-weight: 700; }
    @media (max-width: 800px) {
      .toggle { height: 34px; padding: 0 7px; gap: 3px; font-size: .8rem; }
      .toggle app-icon:first-child { display: none; }
    }
  `,
})
export class LanguageSwitcherComponent {
  protected i18n = inject(I18nService);
  private host = inject(ElementRef<HTMLElement>);
  t = this.i18n.t;
  open = signal(false);

  choose(code: string) {
    this.i18n.use(code);
    this.open.set(false);
  }

  closeOnOutside(event: Event) {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
