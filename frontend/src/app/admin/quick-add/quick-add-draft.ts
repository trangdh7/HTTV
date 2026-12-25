import { Injectable } from '@angular/core';

/** Giữ nội dung đang nhập khi chuyển từ modal sang trang đầy đủ. */
@Injectable({ providedIn: 'root' })
export class QuickAddDraft {
  private data?: { values: object; file: File | null; poster: string };

  keep(data: NonNullable<QuickAddDraft['data']>) {
    this.data = data;
  }

  /** Lấy ra một lần rồi xoá. */
  take() {
    const data = this.data;
    this.data = undefined;
    return data;
  }
}
