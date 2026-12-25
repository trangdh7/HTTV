import { Component, DestroyRef, ElementRef, computed, effect, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { ChannelService } from '../admin/channels/channel.service';
import { ContentService } from '../admin/content.service';
import { parseMediaLink } from '../admin/quick-add/media-link';
import { eventUrl, onAir, startsAt, upNext } from '../admin/schedule/on-air';
import type { ScheduleEvent } from '../admin/schedule/schedule.data';
import { ScheduleService } from '../admin/schedule/schedule.service';
import { background } from '../home/tile';
import { I18nService } from '../i18n/i18n.service';
import { AccessService } from '../packages/access';
import { ACCESS } from '../packages/plans';
import { IconComponent } from '../shared/icon.component';
import { PlayerService, Program } from './player.service';
import { LOCAL_PREFIX, loadVideo } from './video-store';

const YOUTUBE = 'https://www.youtube-nocookie.com';

/** Màn hình phát, dùng chung cho popup và trang xem kênh. */
@Component({
  selector: 'app-player-screen',
  imports: [IconComponent, RouterLink],
  templateUrl: './player-screen.component.html',
  styleUrl: './player-screen.component.scss',
})
export class PlayerScreenComponent {
  program = input.required<Program>();
  /** Xem lại một sự kiện của kênh thay vì chương trình đang phát. */
  replay = input<ScheduleEvent>();
  /** Phát chương trình đang chiếu từ đầu, không kéo về đúng phút trực tiếp. */
  fromStart = input(false);

  protected i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  player = inject(PlayerService);
  background = background;
  access = ACCESS;
  private router = inject(Router);
  private rights = inject(AccessService);
  // Trang admin xem thử được mọi nội dung.
  locked = computed(() => (this.router.url.startsWith('/admin') ? undefined : this.rights.missing(this.program())));
  private sanitizer = inject(DomSanitizer);
  private schedule = inject(ScheduleService);
  private content = inject(ContentService);
  private channels = inject(ChannelService);

  // Xem kênh: nội dung tự đổi theo giờ.
  private now = signal(Date.now());
  channel = computed(() => this.program().channelId);
  airing = computed(() => {
    const id = this.channel();
    return id ? (this.replay() ?? onAir(this.schedule.items(), id, this.now())) : undefined;
    // Lịch tải lại mà chương trình này không đổi thì giữ nguyên, tránh phát lại từ đầu.
  }, { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  next = computed(() => {
    const id = this.channel();
    return id ? upNext(this.schedule.items(), id, this.now()) : undefined;
  });
  private eventSource = computed(() => {
    const event = this.airing();
    return event && eventUrl(event, this.content.items());
  });
  url = computed(() => {
    const id = this.channel();
    if (!id) return this.program().url;
    // Chương trình không có nguồn riêng thì phát luồng của kênh.
    return this.eventSource() ?? (this.replay() ? undefined : this.channels.items().find((c) => c.id === id)?.url);
  });
  /** Đổi sự kiện hoặc cách xem thì dựng lại trình phát. */
  slot = computed(() => `${this.channel() ?? ''}:${this.airing()?.id ?? ''}:${this.fromStart()}`);
  /** Video ngắn hơn khung giờ và đã phát hết. */
  finished = linkedSignal({ source: this.slot, computation: () => false });
  /** Sự kiện cần kéo theo giờ: chỉ khi đang xem trực tiếp nguồn riêng của nó. */
  private synced = computed(() => (this.replay() || this.fromStart() || !this.eventSource() ? undefined : this.airing()));
  /** Đang xem trực tiếp: không cho tua, tạm dừng. */
  live = computed(() => !!this.channel() && !this.replay() && !this.fromStart());
  playing = linkedSignal({ source: this.slot, computation: () => false });
  /** Trình duyệt chỉ cho tự phát có tiếng khi người xem đã bấm gì đó trên trang; chưa thì phát tắt tiếng. */
  startMuted = computed(() => {
    this.slot();
    return this.live() && !navigator.userActivation?.hasBeenActive;
  });
  muted = linkedSignal(() => this.startMuted());
  /** YouTube hiện tiêu đề vài giây đầu, nên che đến khi nó ẩn đi. */
  revealed = linkedSignal({ source: this.slot, computation: () => false });
  private frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
  private stream = viewChild<ElementRef<HTMLVideoElement>>('stream');
  private host: HTMLElement = inject(ElementRef).nativeElement;
  // Chỉ nhúng YouTube với mã video đã kiểm tra định dạng.
  youtube = computed(() => {
    const id = parseMediaLink(this.url() ?? '')?.youtubeId;
    if (!id) return null;
    const event = this.synced();
    // Vào giữa chừng thì phát từ đúng phút đang chiếu.
    const start = event ? `&start=${Math.max(0, Math.floor((Date.now() - startsAt(event)) / 1000))}` : '';
    // Trực tiếp thì bỏ thanh điều khiển và phím tắt của YouTube; enablejsapi để điều khiển bằng nút của mình.
    const live = this.live() ? `&controls=0&disablekb=1&fs=0&iv_load_policy=3&playsinline=1&enablejsapi=1&origin=${location.origin}${this.startMuted() ? '&mute=1' : ''}` : '';
    return this.sanitizer.bypassSecurityTrustResourceUrl(`${YOUTUBE}/embed/${id}?autoplay=1&rel=0${start}${live}`);
  });
  // Có ảnh chờ tự chọn thì hiện ảnh trước, bấm mới phát. Đổi chương trình thì chờ lại.
  started = linkedSignal({ source: this.program, computation: () => false });
  waiting = computed(() => !this.started() && !!this.url() && !!this.program().image?.startsWith('data:'));
  // undefined: đang đọc, null: không còn file.
  private stored = signal<string | null | undefined>(undefined);
  local = computed(() => !!this.url()?.startsWith(LOCAL_PREFIX));
  source = computed(() => (this.local() ? this.stored() : this.url()));
  // Đổi chương trình thì bỏ video đã chọn.
  videoUrl = linkedSignal({ source: this.program, computation: () => '' });

  constructor() {
    const receive = (message: MessageEvent) => this.receive(message);
    window.addEventListener('message', receive);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('message', receive));
    effect((onCleanup) => {
      if (!this.playing() || this.revealed()) return;
      const timer = setTimeout(() => this.revealed.set(true), 4000);
      onCleanup(() => clearTimeout(timer));
    });
    // Video tải từ máy: đọc file đã lưu rồi tạo địa chỉ tạm để phát.
    effect((onCleanup) => {
      const url = this.url();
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
    effect((onCleanup) => {
      if (!this.channel()) return;
      this.now.set(Date.now());
      const timer = setInterval(() => this.now.set(Date.now()), 1000);
      onCleanup(() => clearInterval(timer));
    });
    effect((onCleanup) => {
      const url = this.videoUrl();
      if (url) onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  private command(func: string) {
    this.frame()?.nativeElement.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), YOUTUBE);
  }

  /** Đề nghị YouTube báo trạng thái phát về trang. */
  listen() {
    this.frame()?.nativeElement.contentWindow?.postMessage(JSON.stringify({ event: 'listening' }), YOUTUBE);
  }

  private receive({ source, origin, data }: MessageEvent) {
    if (origin !== YOUTUBE || source !== this.frame()?.nativeElement.contentWindow) return;
    const message = JSON.parse(data);
    const state = message.event === 'onStateChange' ? message.info : message.info?.playerState;
    if (state === 1) {
      // YouTube nhớ lần tắt tiếng trước, nên báo lại cho khớp với nút của mình.
      if (!this.playing()) this.command(this.muted() ? 'mute' : 'unMute');
      this.playing.set(true);
    }
    else if (state === 2) this.playing.set(false);
    // Hết video thì che luôn, khỏi hiện gợi ý của YouTube.
    else if (state === 0 && this.live()) this.finished.set(true);
  }

  play() {
    this.command('playVideo');
    void this.stream()?.nativeElement.play();
  }

  toggleSound() {
    this.muted.update((muted) => !muted);
    this.command(this.muted() ? 'mute' : 'unMute');
    const video = this.stream()?.nativeElement;
    if (video) video.muted = this.muted();
  }

  fullscreen() {
    void (document.fullscreenElement ? document.exitFullscreen() : this.host.requestFullscreen());
  }

  /** Kéo video về đúng phút đang phát, để mọi người xem cùng một thời điểm. */
  sync(video: HTMLVideoElement) {
    const event = this.synced();
    // Luồng HLS trực tiếp tự đúng giờ, không tua.
    if (!event || parseMediaLink(this.url() ?? '')?.source === 'HLS' || !Number.isFinite(video.duration)) return;
    const offset = (Date.now() - startsAt(event)) / 1000;
    if (offset >= video.duration) this.finished.set(true);
    else if (Math.abs(video.currentTime - offset) > 3) video.currentTime = Math.max(0, offset);
  }

  // File chỉ phát trong trình duyệt, không tải lên đâu cả.
  pick(input: HTMLInputElement) {
    const file = input.files?.[0];
    if (file) this.videoUrl.set(URL.createObjectURL(file));
  }
}
