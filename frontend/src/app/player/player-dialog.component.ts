import { I18nService } from '../i18n/i18n.service';
import { IconComponent } from '../shared/icon.component';
import { Component, ElementRef, computed, effect, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { AccessService } from '../packages/access';
import { ACCESS } from '../packages/plans';
import { parseMediaLink } from '../admin/quick-add/media-link';
import { background } from '../home/tile';
import { PlayerService } from './player.service';
import { LOCAL_PREFIX, loadVideo } from './video-store';

@Component({
  selector: 'app-player-dialog',
  imports: [IconComponent, RouterLink],
  templateUrl: './player-dialog.component.html',
  styleUrl: './player-dialog.component.scss',
})
export class PlayerDialogComponent {
  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  player = inject(PlayerService);
  background = background;
  access = ACCESS;
  private router = inject(Router);
  private rights = inject(AccessService);
  // Trang admin xem thử được mọi nội dung.
  locked = computed(() => {
    const program = this.player.current();
    return program && !this.router.url.startsWith('/admin') ? this.rights.missing(program) : undefined;
  });
  private sanitizer = inject(DomSanitizer);
  // Chỉ nhúng YouTube với mã video đã kiểm tra định dạng.
  youtube = computed(() => {
    const id = parseMediaLink(this.player.current()?.url ?? '')?.youtubeId;
    return id ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`) : null;
  });
  // Có ảnh chờ tự chọn thì hiện ảnh trước, bấm mới phát. Đổi chương trình thì chờ lại.
  started = linkedSignal({ source: this.player.current, computation: () => false });
  waiting = computed(() => !this.started() && !!this.player.current()?.url && !!this.player.current()?.image?.startsWith('data:'));
  // undefined: đang đọc, null: không còn file.
  private stored = signal<string | null | undefined>(undefined);
  local = computed(() => !!this.player.current()?.url?.startsWith(LOCAL_PREFIX));
  source = computed(() => (this.local() ? this.stored() : this.player.current()?.url));
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  others = computed(() => this.player.suggestions.filter((p) => p.title !== this.player.current()?.title).slice(0, 4));
  // Đổi chương trình thì bỏ video đã chọn.
  videoUrl = linkedSignal({ source: this.player.current, computation: () => '' });

  constructor() {
    // Video tải từ máy: đọc file đã lưu rồi tạo địa chỉ tạm để phát.
    effect((onCleanup) => {
      const url = this.player.current()?.url;
      this.stored.set(undefined);
      if (!url?.startsWith(LOCAL_PREFIX)) return;
      let objectUrl = '';
      let stale = false;
      loadVideo(url)
        .catch(() => undefined)
        .then((blob) => {
          if (stale) return;
          if (blob) objectUrl = URL.createObjectURL(blob);
          this.stored.set(objectUrl || null);
        });
      onCleanup(() => {
        stale = true;
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      });
    });
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (!this.player.current()) dialog.close();
      else if (!dialog.open) dialog.showModal();
    });
    effect((onCleanup) => {
      const url = this.videoUrl();
      if (url) onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  // File chỉ phát trong trình duyệt, không tải lên đâu cả.
  pick(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (file) this.videoUrl.set(URL.createObjectURL(file));
  }
}
