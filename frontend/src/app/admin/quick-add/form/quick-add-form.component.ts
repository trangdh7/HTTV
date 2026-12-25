import { online, upload } from '../../../remote';
import { CategoryService } from '../../categories/category.service';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { background } from '../../../home/tile';
import { I18nService } from '../../../i18n/i18n.service';
import { ACCESS, Access } from '../../../packages/plans';
import { PlayerService } from '../../../player/player.service';
import { deleteVideo, saveVideo } from '../../../player/video-store';
import { IconComponent } from '../../../shared/icon.component';
import { ContentService } from '../../content.service';
import { MediaLink, parseMediaLink } from '../media-link';
import { readPoster } from '../poster';
import { QuickAddDraft } from '../quick-add-draft';

/** Form thêm nhanh, dùng chung cho modal và trang. */
@Component({
  selector: 'app-quick-add-form',
  imports: [ReactiveFormsModule, IconComponent],
  templateUrl: './quick-add-form.component.html',
  styleUrl: './quick-add-form.component.scss',
})
export class QuickAddFormComponent {
  catalog = inject(CategoryService);
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  private content = inject(ContentService);
  private player = inject(PlayerService);
  categories = this.catalog.videos;

  private router = inject(Router);
  private draft = inject(QuickAddDraft);
  /** Đang nằm trên trang đầy đủ (không phải modal). */
  page = input(false);
  protected canOpenPage = this.router.url !== '/admin/quick-add';
  protected accessNames = ACCESS;
  protected groups = Object.keys(ACCESS) as Access[];

  /** Phát ra khi đã lưu xong hoặc bấm Hủy. */
  done = output<void>();

  form = inject(FormBuilder).nonNullable.group({
    url: '',
    title: '',
    category: this.categories()[0] ?? '',
    type: 'video' as 'video' | 'live',
    showOnHome: true,
    description: '',
    access: '' as '' | 'free' | Access,
  });
  value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  /** Video chọn từ máy. Đã chọn file thì bỏ qua ô liên kết. */
  file = signal<File | null>(null);
  fileError = signal(false);
  saving = signal(false);
  link = computed<MediaLink | null>(() =>
    this.file() ? { url: '', source: 'MP4' } : parseMediaLink(this.value().url ?? ''),
  );
  editingTitle = signal(false);
  more = signal(false);

  /** Tên tự đặt nếu người dùng chưa nhập. */
  title = computed(() => {
    const typed = this.value().title?.trim();
    if (typed) return typed;
    const chosen = this.file();
    if (chosen) return chosen.name.replace(/\.\w+$/, '');
    const link = this.link();
    if (!link) return '';
    if (link.youtubeId) return `YouTube ${link.youtubeId}`;
    const file = new URL(link.url).pathname.split('/').pop()!;
    return file.replace(/\.\w+$/, '');
  });

  /** Ảnh chờ người dùng tự chọn. */
  poster = signal('');
  posterError = signal(false);
  saveError = signal(false);

  thumbnail = computed(() => {
    if (this.poster()) return this.poster();
    const id = this.link()?.youtubeId;
    return id ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : undefined;
  });
  preview = computed(() => background({ title: '', color: '#3a3d46', image: this.thumbnail() }));

  constructor() {
    const kept = this.draft.take();
    if (!kept) return;
    this.form.patchValue(kept.values);
    this.file.set(kept.file);
    this.poster.set(kept.poster);
    this.more.set(true);
  }

  openPage() {
    this.draft.keep({ values: this.form.getRawValue(), file: this.file(), poster: this.poster() });
    this.done.emit();
    void this.router.navigateByUrl('/admin/quick-add');
  }

  async pickPoster(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ''; // để chọn lại đúng file đó vẫn nhận
    if (!file) return;
    this.posterError.set(false);
    try {
      this.poster.set(await readPoster(file));
    } catch {
      this.posterError.set(true);
    }
  }

  pickVideo(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    // Chỉ nhận file mà trình duyệt phát được.
    const playable = file.type.startsWith('video/') && !!document.createElement('video').canPlayType(file.type);
    this.fileError.set(!playable);
    if (playable) this.file.set(file);
  }

  size(bytes: number) {
    if (bytes < 1048576) return `${this.i18n.number(Math.ceil(bytes / 1024))} KB`;
    return `${this.i18n.number(Math.round(bytes / 104857.6) / 10)} MB`;
  }

  async save(watch: boolean) {
    const link = this.link();
    if (!link || !this.form.controls.category.value || this.saving()) return;
    this.saving.set(true);
    this.saveError.set(false);
    const chosen = this.file();
    let url = link.url;
    if (chosen) {
      try {
        url = online ? String(await upload(chosen)) : await saveVideo(chosen);
      } catch {
        this.saveError.set(true);
        this.saving.set(false);
        return;
      }
    }
    const { category, type, showOnHome, description, access } = this.form.getRawValue();
    const item = {
      title: this.title(),
      category,
      source: link.source,
      status: type === 'live' ? ('live' as const) : ('published' as const),
      updated: this.i18n.date(new Date().toISOString(), { hour: '2-digit', minute: '2-digit' }),
      color: '#3a3d46',
      image: this.thumbnail(),
      url,
      showOnHome,
      description: description.trim(),
      access: access || null,
    };
    // Trình duyệt hết chỗ thì giữ form lại để người dùng không mất nội dung đã nhập.
    this.saveError.set(!await this.content.add(item));
    this.saving.set(false);
    if (this.saveError()) {
      if (chosen && !online) void deleteVideo(url);
      return;
    }
    this.done.emit();
    if (watch) {
      this.player.open({ title: item.title, meta: `${this.catalog.label(category)} · ${link.source}`, color: item.color, image: item.image, url: item.url });
    }
  }
}
