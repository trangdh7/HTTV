import { Component, ElementRef, inject, output, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Banner, HomeLayoutService, Section } from '../../home/home-layout.service';
import { I18nService } from '../../i18n/i18n.service';
import { readPoster } from '../quick-add/poster';

@Component({
  selector: 'app-layout-editor',
  imports: [FormsModule],
  template: `
    <dialog #editor aria-labelledby="layout-title">
      <form #form="ngForm" (ngSubmit)="submit()">
        <h2 id="layout-title">{{ t(index >= 0 ? 'admin.layoutEdit' : row ? 'admin.addRow' : 'admin.addBanner') }}</h2>
        <label>{{ t('admin.name') }}<input name="title" autofocus required maxlength="90" [(ngModel)]="title" /></label>
        @if (row) {
          <label>{{ t('admin.contentType') }}
            <select name="source" [(ngModel)]="row.source">
              @for (s of sources; track s.id) { <option [value]="s.id">{{ t(s.label) }}</option> }
            </select>
          </label>
          @if (row.source === 'category') {
            <label>{{ t('admin.category') }}
              <select required name="category" [(ngModel)]="row.category">
                @for (id of service.catalog.videos(); track id) { <option [value]="id">{{ service.catalog.label(id) }}</option> }
              </select>
            </label>
          }
          <label>{{ t('admin.layoutLimit') }}<input type="number" name="limit" required min="1" max="30" [(ngModel)]="row.limit" /></label>
        }
        @if (banner) {
          <label>{{ t('admin.bannerLink') }}
            <select name="video" [(ngModel)]="banner.video">
              <option [ngValue]="undefined">{{ t('admin.sampleVideo') }}</option>
              @for (v of service.content.items(); track v.id) {
                @if (v.status !== 'draft') { <option [ngValue]="v.id">{{ tr(v.title) }}</option> }
              }
            </select>
          </label>
          @if (banner.image) { <img [src]="banner.image" alt="" /> }
          <label>{{ t('admin.posterPick') }}<input type="file" accept="image/*" (change)="upload($event)" /></label>
          @if (failed) { <small class="error">{{ t('admin.badImage') }}</small> }
        }
        <footer>
          <button type="button" (click)="editor.close()">{{ t('admin.cancel') }}</button>
          <button type="submit" [disabled]="form.invalid || (row && !isValid(row)) || !title.trim() || loading">{{ t('admin.save') }}</button>
        </footer>
      </form>
    </dialog>
  `,
  styles: `
    dialog { background:var(--admin-panel); border:1px solid #353844; border-radius:15px; padding:24px; width:min(400px,75vw); }
    dialog::backdrop { background:#000a; }
    form,label { display:grid; gap:10px; min-width:0; }
    form { gap:18px; }
    h2 { margin:0; }
    img { width:100%; max-height:180px; object-fit:contain; }
    input,select,button { min-width:0; border-radius:7px; border:1px solid #343740; background:#14161b; padding:10px; }
    footer { display:flex; justify-content:flex-end; gap:10px; }
    button { padding:10px 22px; font-weight:600; }
    [type=submit] { background:var(--admin-accent); color: var(--on-accent); }
    :disabled { opacity:.5; }
  `,
})
export class LayoutEditorComponent {
  service = inject(HomeLayoutService);
  private i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('editor');
  applied = output<{ item: Section | Banner; index: number }>();
  row?: Section;
  banner?: Banner;
  index = -1;
  title = '';
  failed = false;
  loading = false;
  sources = [
    { id: 'categories', label: 'admin.sections' },
    { id: 'live', label: 'admin.liveNow' },
    { id: 'category', label: 'admin.category' },
    { id: 'channels', label: 'admin.channels' },
    { id: 'history', label: 'admin.resume' },
  ] as const;

  open(type: 'banner' | 'row', index = -1, item?: Banner | Section) {
    this.index = index;
    this.title = this.tr(item?.title ?? '');
    this.failed = this.loading = false;
    this.row = type === 'row' ? { title: '', visible: true, source: 'category', limit: 5,
      category: this.service.catalog.videos()[0], ...item } : undefined;
    this.banner = type === 'banner' ? { title: '', visible: true, ...item } : undefined;
    this.dialog().nativeElement.showModal();
  }

  async upload(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    const banner = this.banner;
    if (!file || !banner) return;
    this.loading = true;
    this.failed = false;
    try {
      banner.image = await readPoster(file);
    } catch {
      this.failed = true;
    } finally {
      this.loading = false;
    }
  }

  isValid(row: Section) {
    return Number.isInteger(row.limit) && row.limit > 0 && row.limit <= 30 &&
      (row.source !== 'category' || this.service.catalog.videos().includes(row.category ?? ''));
  }

  submit() {
    if (this.row && !this.isValid(this.row)) return;
    const item = this.row ?? this.banner;
    if (!item || !this.title.trim() || this.loading) return;
    if (this.title.trim() !== this.tr(item.title)) item.title = this.title.trim();
    if (this.row && this.row.source !== 'category') delete this.row.category;
    this.applied.emit({ item, index: this.index });
    this.dialog().nativeElement.close();
  }
}
