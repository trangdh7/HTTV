import { CategoryService } from '../../categories/category.service';
import { Component, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { I18nService } from '../../../i18n/i18n.service';
import type { Key } from '../../../i18n/types';
import { IconComponent, IconName } from '../../../shared/icon.component';
import { ChannelLogoComponent } from '../channel-logo.component';
import { ChannelService } from '../channel.service';
import { AdminChannel } from '../channels.data';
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
  logoTypes = LOGO_TYPES.join(',');
  private channels = inject(ChannelService);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  form = inject(FormBuilder).nonNullable.group({
    name: '',
    category: this.catalog.channelOptions()[0] ?? '',
    visible: true,
  });
  protected value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  logo = signal<string | undefined>(undefined);
  logoError = signal(false);
  saveError = signal(false);
  color = computed(() => this.channel()?.color ?? '#d01028');
  categoryIcon = computed(() => this.icons[this.value().category!] ?? 'layers');
  valid = computed(() => !!this.value().category && !!this.value().name?.trim());

  constructor() {
    afterNextRender(() => {
      const channel = this.channel();
      if (channel) {
        this.form.patchValue(channel);
        this.logo.set(channel.logo);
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

  async save() {
    if (!this.valid()) return;
    const { name, category, visible } = this.form.getRawValue();
    const saved = await this.channels.save({
      id: this.channel()?.id,
      name: name.trim(),
      color: this.color(),
      logo: this.logo(),
      category,
      // Kênh không còn nguồn phát riêng (nội dung lấy từ lịch phát sóng); giữ nguyên dữ liệu cũ.
      source: this.channel()?.source ?? 'HLS',
      url: this.channel()?.url,
      health: this.channel()?.health ?? 'unknown',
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
