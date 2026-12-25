import { Component, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { online, upload } from '../../../remote';
import type { Key } from '../../../i18n/types';
import { I18nService } from '../../../i18n/i18n.service';
import { IconComponent } from '../../../shared/icon.component';
import { ChannelService } from '../../channels/channel.service';
import { LOCAL_PREFIX, saveVideo } from '../../../player/video-store';
import { ContentService } from '../../content.service';
import { parseMediaLink } from '../../quick-add/media-link';
import { readPoster } from '../../quick-add/poster';
import { ScheduleEvent, nextDay } from '../schedule.data';
import { ScheduleService } from '../schedule.service';

type SourceKind = 'library' | 'upload' | 'link' | 'later';

// File đã tải lên: trên trình duyệt ('local:…') hoặc trên máy chủ.
const isUpload = (url: string) => url.startsWith(LOCAL_PREFIX) || url.startsWith('/api/uploads/');

/** Khung trượt bên phải để thêm sự kiện, hoặc sửa sự kiện khi truyền `event`. */
@Component({
  selector: 'app-event-form-modal',
  imports: [ReactiveFormsModule, IconComponent],
  templateUrl: './event-form-modal.component.html',
  // Dùng chung giao diện khung trượt với form kênh.
  styleUrls: ['../../channels/form-modal/channel-form-modal.component.scss', './event-form-modal.component.scss'],
})
export class EventFormModalComponent {
  private i18n = inject(I18nService);
  t = this.i18n.t;
  tr = this.i18n.tr;
  event = input<ScheduleEvent>();
  /** Ngày điền sẵn khi thêm mới. */
  date = input.required<string>();
  /** Trả về ngày của sự kiện nếu đã lưu. */
  closed = output<string | undefined>();
  channels = inject(ChannelService);
  private schedule = inject(ScheduleService);
  content = inject(ContentService);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  form = inject(FormBuilder).nonNullable.group({
    title: '',
    note: '',
    channelId: 0,
    date: '',
    start: '',
    end: '',
    kind: 'later' as SourceKind,
    videoId: 0,
    link: '',
  });
  kinds: { value: SourceKind; label: Key }[] = [
    { value: 'library', label: 'admin.fromLibrary' },
    { value: 'upload', label: 'admin.fromDevice' },
    { value: 'link', label: 'admin.fromLink' },
    { value: 'later', label: 'admin.fromLater' },
  ];
  // Máy chủ chỉ nhận MP4; bản demo nhận mọi định dạng trình duyệt phát được.
  videoTypes = online ? 'video/mp4' : 'video/mp4,video/webm,video/ogg';
  file = signal<File | null>(null);
  fileError = signal(false);
  saving = signal(false);
  private value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  image = signal<string | undefined>(undefined);
  imageError = signal(false);
  saveError = signal(false);

  overnight = computed(() => {
    const { start, end } = this.value();
    return !!start && !!end && nextDay({ start, end });
  });
  badLink = computed(() => !!this.value().link?.trim() && !parseMediaLink(this.value().link!));
  uploaded = computed(() => {
    const url = this.event()?.url;
    return !!url && isUpload(url);
  });
  private sourceReady = computed(() => {
    switch (this.value().kind) {
      case 'library': return !!Number(this.value().videoId);
      case 'upload': return !!this.file() || this.uploaded();
      case 'link': return !!parseMediaLink(this.value().link ?? '');
      default: return true;
    }
  });
  valid = computed(() => {
    const { title, channelId, date, start, end } = this.value();
    return !!title?.trim() && !!channelId && !!date && !!start && !!end && start !== end && this.sourceReady();
  });

  constructor() {
    afterNextRender(() => {
      const event = this.event();
      if (event) {
        // Ô nhập hiện chữ đã dịch thay vì khoá.
        this.form.patchValue({ ...event, note: this.tr(event.note), videoId: event.videoId ?? 0 });
        const url = event.url ?? '';
        this.form.patchValue({
          kind: event.videoId ? 'library' : !url ? 'later' : isUpload(url) ? 'upload' : 'link',
          link: url && !isUpload(url) ? url : '',
        });
        this.image.set(event.image);
      } else {
        this.form.patchValue({ date: this.date(), channelId: this.channels.items()[0]?.id ?? 0 });
      }
      this.dialog().nativeElement.showModal();
    });
  }

  async pickImage(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ''; // để chọn lại đúng file đó vẫn nhận
    if (!file) return;
    this.imageError.set(false);
    try {
      this.image.set(await readPoster(file));
    } catch {
      this.imageError.set(true);
    }
  }

  pickVideo(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const playable = this.videoTypes.split(',').includes(file.type) && !!document.createElement('video').canPlayType(file.type);
    this.fileError.set(!playable);
    if (playable) this.file.set(file);
  }

  async save() {
    if (!this.valid() || this.saving()) return;
    this.saving.set(true);
    this.saveError.set(false);
    const { kind, videoId, link, ...value } = this.form.getRawValue();
    let url: string | null = null;
    try {
      if (kind === 'link') url = parseMediaLink(link)!.url;
      if (kind === 'upload') {
        const file = this.file();
        url = !file ? this.event()!.url! : online ? String(await upload(file)) : await saveVideo(file);
      }
    } catch {
      this.saveError.set(true);
      this.saving.set(false);
      return;
    }
    const old = this.event();
    const note = value.note.trim();
    const saved = await this.schedule.save({
      ...value,
      id: old?.id,
      title: value.title.trim(),
      // Không sửa ghi chú thì giữ khoá để còn dịch được.
      note: old && note === this.tr(old.note) ? old.note : note,
      channelId: Number(value.channelId),
      color: old?.color ?? '#1d4e7a',
      image: this.image(),
      videoId: kind === 'library' ? Number(videoId) : null,
      url,
      status: old?.status,
    });
    this.saving.set(false);
    this.saveError.set(!saved);
    if (saved) this.close(value.date);
  }

  close(date?: string) {
    this.dialog().nativeElement.close();
    this.closed.emit(date);
  }
}
