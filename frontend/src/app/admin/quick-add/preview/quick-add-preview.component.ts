import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { I18nService } from '../../../i18n/i18n.service';
import { CATEGORIES } from '../../../packages/access';
import { ACCESS } from '../../../packages/plans';
import { IconComponent } from '../../../shared/icon.component';
import type { QuickAddFormComponent } from '../form/quick-add-form.component';

/** Cho quản trị viên xem trước video và cách nó hiển thị trước khi lưu. */
@Component({
  selector: 'app-quick-add-preview',
  imports: [IconComponent],
  templateUrl: './quick-add-preview.component.html',
  styleUrl: './quick-add-preview.component.scss',
})
export class QuickAddPreviewComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  form = input.required<QuickAddFormComponent>();
  private sanitizer = inject(DomSanitizer);

  // Chỉ nhúng YouTube với mã video đã được parseMediaLink kiểm tra.
  private youtubeId = computed(() => this.form().link()?.youtubeId);
  youtube = computed(() => {
    const id = this.youtubeId();
    return id ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${id}`) : null;
  });

  private fileUrl = signal('');
  source = computed(() => (this.form().file() ? this.fileUrl() : this.form().link()?.url));

  /** Tên gói cần mua; rỗng là xem miễn phí. */
  paid = computed(() => {
    const { access, category } = this.form().value();
    const group = access === 'free' ? undefined : access || CATEGORIES[category ?? ''];
    return group ? this.t(ACCESS[group]) : '';
  });

  constructor() {
    effect((onCleanup) => {
      const file = this.form().file();
      const url = file ? URL.createObjectURL(file) : '';
      this.fileUrl.set(url);
      if (url) onCleanup(() => URL.revokeObjectURL(url));
    });
  }
}
