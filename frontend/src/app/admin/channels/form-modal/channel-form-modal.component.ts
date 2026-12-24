import { CategoryService } from '../../categories/category.service';
import { Component, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { I18nService } from '../../../i18n/i18n.service';
import type { Key } from '../../../i18n/types';
import { IconComponent, IconName } from '../../../shared/icon.component';
import { MediaLink, parseMediaLink } from '../../quick-add/media-link';
import { ChannelLogoComponent } from '../channel-logo.component';
import { ChannelService } from '../channel.service';
import { AdminChannel, Health } from '../channels.data';
import { checkSource } from '../check-source';
import { LOGO_TYPES, readLogo } from '../logo';

const CATEGORY_ICONS: Record<string, IconName> = {
  'admin.sports': 'trophy',
  'admin.movies': 'video',
  'admin.kids': 'smile',
};

/** Khung trượt bên phải để thêm kênh, hoặc sửa kênh khi truyền `channel`. */
@Component({
  selector: 'app-channel-form-modal',
  imports: [ReactiveFormsModule, IconComponent, ChannelLogoComponent],
  templateUrl: './channel-form-modal.component.html',
  styleUrl: './channel-form-modal.component.scss',
})
export class ChannelFormModalComponent {
  catalog = inject(CategoryService);
  t = inject(I18nService).t;
  channel = input<AdminChannel>();
  closed = output<void>();
  categories = computed(() => this.catalog.channelOptions(this.channel()?.category));
  icons = CATEGORY_ICONS;
  formats: { value: MediaLink['source']; label: string }[] = [
    { value: 'HLS', label: 'HLS (.m3u8)' },
    { value: 'YouTube', label: 'YouTube' },
    { value: 'MP4', label: 'MP4 / WebM' },
  ];
  logoTypes = LOGO_TYPES.join(',');
  private channels = inject(ChannelService);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  form = inject(FormBuilder).nonNullable.group({
    name: '',
    category: this.catalog.channelOptions()[0] ?? '',
    source: 'HLS' as MediaLink['source'],
    url: '',
    visible: true,
  });
  protected value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  logo = signal<string | undefined>(undefined);
  logoError = signal(false);
  saveError = signal(false);
  checking = signal(false);
  /** Kết quả kiểm tra, gắn với đúng liên kết đã kiểm tra. */
  private checked = signal<{ url: string; health: Health } | undefined>(undefined);

  color = computed(() => this.channel()?.color ?? '#d01028');
  categoryIcon = computed(() => this.icons[this.value().category!] ?? 'layers');
  link = computed(() => parseMediaLink(this.value().url ?? ''));
  badLink = computed(() => !!this.value().url?.trim() && !this.link());
  wrongFormat = computed(() => !!this.link() && this.link()!.source !== this.value().source);
  health = computed<Health>(() => {
    const result = this.checked();
    return result && result.url === this.link()?.url ? result.health : 'unknown';
  });
  // Kênh mới bắt buộc có liên kết; kênh chưa có liên kết được để trống.
  valid = computed(
    () =>
      !!this.value().category && !!this.value().name?.trim() &&
      !this.badLink() &&
      !this.wrongFormat() &&
      (!!this.link() || (!!this.channel() && !this.channel()!.url)),
  );

  constructor() {
    // Dán liên kết thì tự chọn đúng định dạng.
    this.form.controls.url.valueChanges.pipe(takeUntilDestroyed()).subscribe((url) => {
      const link = parseMediaLink(url);
      if (link) this.form.controls.source.setValue(link.source);
    });
    afterNextRender(() => {
      const channel = this.channel();
      if (channel) {
        this.form.patchValue({ ...channel, url: channel.url ?? '' });
        this.logo.set(channel.logo);
        if (channel.url) this.checked.set({ url: channel.url, health: channel.health });
      }
      this.dialog().nativeElement.showModal();
    });
  }

  async pickLogo(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ''; // để chọn lại đúng file đó vẫn nhận
    if (!file) return;
    this.logoError.set(false);
    try {
      this.logo.set(await readLogo(file));
    } catch {
      this.logoError.set(true);
    }
  }

  async check() {
    const link = this.link();
    if (!link || this.checking()) return;
    this.checking.set(true);
    const ok = await checkSource(link);
    this.checked.set({ url: link.url, health: ok ? 'ok' : 'warn' });
    this.checking.set(false);
  }

  async save() {
    if (!this.valid()) return;
    const { name, category, source, visible } = this.form.getRawValue();
    const saved = await this.channels.save({
      id: this.channel()?.id,
      name: name.trim(),
      color: this.color(),
      logo: this.logo(),
      category,
      source,
      url: this.link()?.url,
      // Chưa có liên kết thì giữ tình trạng cũ; đổi liên kết mà chưa kiểm tra thì thành "chưa kiểm tra".
      health: this.link() ? this.health() : this.channel()!.health,
      visible,
    });
    this.saveError.set(!saved);
    if (saved) this.close();
  }

  close() {
    this.dialog().nativeElement.close();
    this.closed.emit();
  }
}
