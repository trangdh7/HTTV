import { Component, ElementRef, inject, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../i18n/i18n.service';
import { CategoryService } from '../categories/category.service';
import { SyncService, SyncSource } from './sync.service';

@Component({
  selector: 'app-source-editor',
  imports: [FormsModule],
  template: `
    <dialog #dialog aria-labelledby="source-heading">
      @if (draft; as item) {
        <form #form="ngForm" (ngSubmit)="form.valid && submit(item)" (input)="duplicate = false">
          <h2 id="source-heading">{{ t(item.id ? 'admin.configure' : 'admin.addSource') }}</h2>
          <label>{{ t('admin.sourceName') }}
            <input name="name" [(ngModel)]="item.name" required maxlength="80" autofocus />
          </label>
          <label>{{ t('admin.sourceType') }}
            <select name="type" [(ngModel)]="item.type" (ngModelChange)="item.address = ''">
              <option value="youtube">YouTube</option>
              <option value="api">{{ t('admin.sportsApi') }}</option>
            </select>
          </label>
          @if (item.type === 'youtube') {
            <label>{{ t('admin.youtubeHandle') }}
              <input name="handle" [(ngModel)]="item.address" placeholder="@Formula1" required pattern="@[^ /]+" />
            </label>
          } @else {
            <label>{{ t('admin.apiUrl') }}
              <input name="url" type="url" [(ngModel)]="item.address" required placeholder="https://example.com/api" pattern="https://[^ ?#@]+" />
            </label>
          }
          <label>{{ t('admin.category') }}
            <select name="category" [(ngModel)]="item.category" required>
              @for (id of catalog.videos(); track id) { <option [value]="id">{{ catalog.label(id) }}</option> }
            </select>
          </label>
          @if (duplicate || service.failed()) {
            <small class="error" role="alert">{{ t(duplicate ? 'admin.duplicateSource' : 'admin.saveFailed') }}</small>
          }
          <footer>
            <button type="button" (click)="dialog.close()">{{ t('admin.cancel') }}</button>
            <button type="submit" [disabled]="form.invalid || !item.name.trim() || !catalog.videos().includes(item.category)">{{ t('admin.save') }}</button>
          </footer>
        </form>
      }
    </dialog>
  `,
  styles: `
    dialog { padding:24px; width:min(400px,75vw); background:var(--admin-panel); border:1px solid #333640; border-radius:14px; }
    dialog::backdrop { background:#000a; }
    h2 { margin:0; }
    form,label { display:grid; gap:9px; min-width:0; }
    form { gap:18px; }
    input,select,button { min-width:0; padding:10px; background:#121318; border:1px solid #353743; border-radius:8px; }
    footer { display:flex; justify-content:end; gap:12px; }
    button { padding:10px 24px; }
    button[type=submit] { background:var(--admin-accent); color: var(--on-accent); }
    :disabled { opacity:.5; }
  `,
})
export class SourceEditorComponent {
  service = inject(SyncService);
  catalog = inject(CategoryService);
  private i18n = inject(I18nService);
  t = this.i18n.t;
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  draft?: SyncSource;
  duplicate = false;

  open(source?: SyncSource) {
    this.duplicate = false;
    this.draft = source ? { ...source, name: this.i18n.tr(source.name) } : {
      id: 0, name: '', address: '', category: this.catalog.videos()[0] ?? '', type: 'youtube', automatic: true,
    };
    if (!this.catalog.videos().includes(this.draft.category)) this.draft.category = '';
    this.dialog().nativeElement.showModal();
  }

  async submit(item: SyncSource) {
    this.duplicate = this.service.state().sources.some(s =>
      s.id !== item.id && s.address.toLowerCase() === item.address.toLowerCase());
    if (!this.duplicate && await this.service.upsert({ ...item, name: item.name.trim() })) {
      this.dialog().nativeElement.close();
    }
  }
}
