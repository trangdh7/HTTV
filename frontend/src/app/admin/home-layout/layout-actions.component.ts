import { Component, ElementRef, inject, input, output, signal } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-layout-actions',
  imports: [IconComponent],
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'open.set(false)' },
  template: `
    <button [attr.aria-label]="t('admin.moreOptions') + ' ' + title()" [attr.aria-expanded]="open()"
      (click)="open.set(!open())"><app-icon name="more" [size]="20" /></button>
    @if (open()) {
      <div>
        <button [disabled]="index() === 0" (click)="open.set(false); move.emit(index()-1)"><app-icon name="chevron-up" />{{ t('admin.moveUp') }}</button>
        <button [disabled]="index() === size()-1" (click)="open.set(false); move.emit(index()+1)"><app-icon name="chevron-down" />{{ t('admin.moveDown') }}</button>
        <button class="danger" (click)="remove()"><app-icon name="trash" />{{ t('admin.delete') }}</button>
      </div>
    }
  `,
  styles: `
    :host { position: relative; }
    button { display:flex; align-items:center; gap:10px; border:0; background:none; color:#abb1c0; border-radius:5px; }
    button:hover { background:#ffffff12; }
    div { position:absolute; z-index:3; bottom:100%; right:0; display:grid; min-width:160px; padding:6px;
      background:#24262e; box-shadow:0 8px 24px #0008; border-radius:8px; font-size:14px; }
    .danger { color:#ff7080; }
    :disabled { opacity:.4; cursor:default; }
  `,
})
export class LayoutActionsComponent {
  t = inject(I18nService).t;
  index = input.required<number>();
  size = input.required<number>();
  title = input.required<string>();
  move = output<number>();
  deleted = output<void>();
  open = signal(false);

  private host = inject(ElementRef);
  outside(event: Event) {
    if (!this.host.nativeElement.contains(event.target)) this.open.set(false);
  }

  remove() {
    if (confirm(this.t('admin.layoutDelete', { name: this.title() }))) this.deleted.emit();
  }
}
