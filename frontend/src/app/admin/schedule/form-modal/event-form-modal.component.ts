import { Component, ElementRef, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { I18nService } from '../../../i18n/i18n.service';
import { IconComponent } from '../../../shared/icon.component';
import { ChannelService } from '../../channels/channel.service';
import { readPoster } from '../../quick-add/poster';
import { ScheduleEvent, nextDay } from '../schedule.data';
import { ScheduleService } from '../schedule.service';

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
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  form = inject(FormBuilder).nonNullable.group({
    title: '',
    note: '',
    channelId: 0,
    date: '',
    start: '',
    end: '',
  });
  private value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  image = signal<string | undefined>(undefined);
  imageError = signal(false);
  saveError = signal(false);

  overnight = computed(() => {
    const { start, end } = this.value();
    return !!start && !!end && nextDay({ start, end });
  });
  valid = computed(() => {
    const { title, channelId, date, start, end } = this.value();
    return !!title?.trim() && !!channelId && !!date && !!start && !!end && start !== end;
  });

  constructor() {
    afterNextRender(() => {
      const event = this.event();
      if (event) {
        // Ô nhập hiện chữ đã dịch thay vì khoá.
        this.form.patchValue({ ...event, note: this.tr(event.note) });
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

  async save() {
    if (!this.valid()) return;
    const value = this.form.getRawValue();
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
    });
    this.saveError.set(!saved);
    if (saved) this.close(value.date);
  }

  close(date?: string) {
    this.dialog().nativeElement.close();
    this.closed.emit(date);
  }
}
